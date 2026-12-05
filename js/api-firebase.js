// Capa de datos con Firebase (Auth + Firestore, y Storage opcional).
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  updateProfile, GoogleAuthProvider, signInWithPopup, signOut, sendPasswordResetEmail,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, updateDoc, addDoc, deleteDoc, collection,
  getDocs, query, where, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { FIREBASE_CONFIG, ADMIN_EMAILS, USAR_STORAGE } from "./config.js?v=7";

const app = initializeApp(FIREBASE_CONFIG);
const auth = getAuth(app);
const db = getFirestore(app);

const esAdminEmail = (email) =>
  !!email && ADMIN_EMAILS.map((e) => e.toLowerCase()).includes(email.toLowerCase());
// Admin solo con email verificado (Google lo verifica siempre), igual que en firestore.rules.
const esAdminUsuario = (u) => esAdminEmail(u?.email) && !!u?.emailVerified;
let rolActual = null;

const fecha = (v) => (v && v.toDate ? v.toDate().toISOString() : v || null);
const conId = (d) => {
  const x = { id: d.id, ...d.data() };
  for (const k of ["creado", "enviado", "revisado"]) if (k in x) x[k] = fecha(x[k]);
  return x;
};
const listar = async (col) => (await getDocs(collection(db, col))).docs.map(conId);
const ordenarPorFecha = (arr, campo = "creado") =>
  arr.sort((a, b) => String(b[campo] || "").localeCompare(String(a[campo] || "")));

async function perfil(u) {
  const ref = doc(db, "usuarios", u.uid);
  let snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, {
      nombre: u.displayName || u.email.split("@")[0],
      email: u.email,
      rol: esAdminUsuario(u) ? "admin" : "pendiente",
      creado: serverTimestamp(),
    });
    snap = await getDoc(ref);
  }
  const d = snap.data();
  rolActual = esAdminUsuario(u) ? "admin" : d.rol;
  return { uid: u.uid, email: u.email, nombre: d.nombre, rol: rolActual };
}

export const api = {
  modo: "firebase",
  usaStorage: USAR_STORAGE,

  onAuth(cb) {
    onAuthStateChanged(auth, async (u) => {
      if (!u) return cb(null);
      try { cb(await perfil(u)); } catch (e) { console.error(e); cb(null, e); }
    });
  },
  entrarEmail: (email, pass) => signInWithEmailAndPassword(auth, email, pass),
  async registrarEmail(nombre, email, pass) {
    const cred = await createUserWithEmailAndPassword(auth, email, pass);
    await updateProfile(cred.user, { displayName: nombre });
    await setDoc(doc(db, "usuarios", cred.user.uid), {
      nombre, email: cred.user.email, rol: esAdminUsuario(cred.user) ? "admin" : "pendiente", creado: serverTimestamp(),
    }, { merge: true });
  },
  perfilActual: () => (auth.currentUser ? perfil(auth.currentUser) : null),
  entrarGoogle: () => signInWithPopup(auth, new GoogleAuthProvider()),
  salir: () => { rolActual = null; return signOut(auth); },
  recuperar: (email) => sendPasswordResetEmail(auth, email),

  usuarios: {
    listar: async () => ordenarPorFecha(await listar("usuarios")),
    setRol: (uid, rol) => updateDoc(doc(db, "usuarios", uid), { rol }),
  },

  modulos: {
    async obtener() {
      const out = {};
      for (const m of await listar("modulos")) out[m.id] = m;
      return out;
    },
    guardar: (id, data) => setDoc(doc(db, "modulos", id), data, { merge: true }),
  },

  recursos: {
    listar: async () => ordenarPorFecha(await listar("recursos")),
    crear: (r) => addDoc(collection(db, "recursos"), { ...r, creado: serverTimestamp() }),
    borrar: (id) => deleteDoc(doc(db, "recursos", id)),
  },

  avisos: {
    listar: async () => ordenarPorFecha(await listar("avisos")),
    crear: (a) => addDoc(collection(db, "avisos"), { ...a, creado: serverTimestamp() }),
    borrar: (id) => deleteDoc(doc(db, "avisos", id)),
  },

  tareas: {
    // Los estudiantes solo pueden leer tareas publicadas (lo exigen las reglas), así que la consulta filtra.
    listar: async () => (rolActual === "admin"
      ? await listar("tareas")
      : (await getDocs(query(collection(db, "tareas"), where("publicada", "==", true)))).docs.map(conId)
    ).sort((a, b) => String(a.vence || "").localeCompare(String(b.vence || ""))),
    async guardar(t) {
      const { id, ...data } = t;
      if (id) return setDoc(doc(db, "tareas", id), data, { merge: true });
      return addDoc(collection(db, "tareas"), { ...data, creado: serverTimestamp() });
    },
    borrar: (id) => deleteDoc(doc(db, "tareas", id)),
  },

  entregas: {
    async mias(uid) {
      const q = query(collection(db, "entregas"), where("uid", "==", uid));
      const out = {};
      for (const d of (await getDocs(q)).docs) { const e = conId(d); out[e.tareaId] = e; }
      return out;
    },
    async guardar(usuario, tareaId, datos) {
      const id = `${tareaId}_${usuario.uid}`;
      const ref = doc(db, "entregas", id);
      const previa = await getDoc(ref);
      const base = {
        tareaId, uid: usuario.uid, nombre: usuario.nombre, email: usuario.email,
        texto: datos.texto || "", link: datos.link || "",
        archivoUrl: datos.archivoUrl || "", archivoNombre: datos.archivoNombre || "",
        enviado: serverTimestamp(), estado: "enviada",
      };
      if (previa.exists()) return updateDoc(ref, base);
      return setDoc(ref, base);
    },
    todas: async () => ordenarPorFecha(await listar("entregas"), "enviado"),
    calificar: (id, { nota, devolucion, estado }) =>
      updateDoc(doc(db, "entregas", id), { nota, devolucion, estado, revisado: serverTimestamp() }),
  },

  async subirArchivo(usuario, tareaId, file) {
    if (!USAR_STORAGE) throw new Error("La subida de archivos no está activada.");
    const { getStorage, ref, uploadBytes, getDownloadURL } =
      await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js");
    const r = ref(getStorage(app), `entregas/${usuario.uid}/${tareaId}/${Date.now()}_${file.name}`);
    await uploadBytes(r, file);
    return { archivoUrl: await getDownloadURL(r), archivoNombre: file.name };
  },
};
