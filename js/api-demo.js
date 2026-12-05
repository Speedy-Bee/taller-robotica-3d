// MODO DEMO: misma interfaz que api-firebase.js, con datos de prueba guardados en este navegador.
// Sirve para ver el sitio completo antes de configurar Firebase.

const CLAVE = "taller-demo-v1";
const ahora = () => new Date().toISOString();
const nuevoId = () => Math.random().toString(36).slice(2, 10);

function semilla() {
  return {
    usuarios: [
      { id: "admin", uid: "admin", nombre: "Marcelo (admin demo)", email: "admin@demo", rol: "admin", creado: ahora() },
      { id: "u1", uid: "u1", nombre: "Ana López", email: "ana@demo", rol: "estudiante", creado: ahora() },
      { id: "u2", uid: "u2", nombre: "Bruno Díaz", email: "bruno@demo", rol: "estudiante", creado: ahora() },
      { id: "u3", uid: "u3", nombre: "Carla Pérez", email: "carla@demo", rol: "pendiente", creado: ahora() },
    ],
    modulos: {
      m0: { publicado: true, videos: [] },
      m1: { publicado: true, videos: [] },
      m2: { publicado: false, videos: [] },
      m3: { publicado: false, videos: [] },
      m4: { publicado: false, videos: [] },
      m5: { publicado: false, videos: [] },
    },
    avisos: [
      { id: "a1", titulo: "¡Bienvenidos al taller!", texto: "Antes del lunes 4, completá la guía de instalación del módulo 0 y entregá la captura del puerto USB en Tareas.", creado: ahora() },
    ],
    recursos: [
      { id: "r1", titulo: "Tinkercad", url: "https://www.tinkercad.com", moduloId: "m3", tipo: "link", creado: ahora() },
      { id: "r2", titulo: "OpenSCAD (descarga)", url: "https://openscad.org/downloads.html", moduloId: "m3", tipo: "link", creado: ahora() },
    ],
    tareas: [
      { id: "t0", titulo: "Instalación lista", descripcion: "Seguí la guía de instalación y pegá el link a una captura donde se vea el puerto de la placa reconocido.", moduloId: "m0", vence: "2027-01-03", entrega: "ambos", publicada: true, creado: ahora() },
      { id: "t1", titulo: "App BLE instalada", descripcion: "Instalá nRF Connect en tu celular y contá en una línea qué es BLE con tus palabras.", moduloId: "m1", vence: "2027-01-10", entrega: "texto", publicada: true, creado: ahora() },
      { id: "t2", titulo: "Medidas del chasis", descripcion: "Medí con calibre el chasis y los puntos de fijación. Subí una foto o un croquis con las medidas y la pieza que elegiste.", moduloId: "m2", vence: "2027-01-17", entrega: "ambos", publicada: false, creado: ahora() },
    ],
    entregas: [
      { id: "t0_u1", tareaId: "t0", uid: "u1", nombre: "Ana López", email: "ana@demo", texto: "Me aparece COM4.", link: "https://drive.google.com/ejemplo", enviado: ahora(), estado: "revisada", nota: "4", devolucion: "¡Perfecto!", revisado: ahora() },
      { id: "t0_u2", tareaId: "t0", uid: "u2", nombre: "Bruno Díaz", email: "bruno@demo", texto: "No me reconoce la placa.", link: "", enviado: ahora(), estado: "enviada" },
    ],
    sesion: null,
  };
}

let datos;
try { datos = JSON.parse(localStorage.getItem(CLAVE)) || semilla(); } catch { datos = semilla(); }
const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(datos)); } catch {} };
const copia = (x) => JSON.parse(JSON.stringify(x));
let oyente = null;
const avisarSesion = () => oyente && oyente(sesionActual());
const sesionActual = () => {
  const u = datos.usuarios.find((x) => x.uid === datos.sesion);
  return u ? { uid: u.uid, email: u.email, nombre: u.nombre, rol: u.rol } : null;
};
const demora = (v) => new Promise((r) => setTimeout(() => r(v), 60));
const noDisponible = () => Promise.reject(new Error("En modo demo usá los botones de acceso de prueba."));

export const api = {
  modo: "demo",
  usaStorage: false,

  onAuth(cb) { oyente = cb; setTimeout(avisarSesion, 0); },
  entrarDemo(rol) {
    datos.sesion = rol === "admin" ? "admin" : rol === "pendiente" ? "u3" : "u1";
    guardar(); avisarSesion(); return demora();
  },
  entrarEmail: noDisponible,
  registrarEmail: noDisponible,
  entrarGoogle: noDisponible,
  recuperar: noDisponible,
  perfilActual: () => sesionActual(),
  salir() { datos.sesion = null; guardar(); avisarSesion(); return demora(); },
  reiniciarDemo() { localStorage.removeItem(CLAVE); location.reload(); },

  usuarios: {
    listar: () => demora(copia(datos.usuarios)),
    setRol(uid, rol) { const u = datos.usuarios.find((x) => x.uid === uid); if (u) u.rol = rol; guardar(); return demora(); },
  },

  modulos: {
    obtener: () => demora(copia(datos.modulos)),
    guardar(id, d) { datos.modulos[id] = { ...(datos.modulos[id] || {}), ...d }; guardar(); return demora(); },
  },

  recursos: {
    listar: () => demora(copia(datos.recursos)),
    crear(r) { datos.recursos.unshift({ id: nuevoId(), ...r, creado: ahora() }); guardar(); return demora(); },
    borrar(id) { datos.recursos = datos.recursos.filter((x) => x.id !== id); guardar(); return demora(); },
  },

  avisos: {
    listar: () => demora(copia(datos.avisos)),
    crear(a) { datos.avisos.unshift({ id: nuevoId(), ...a, creado: ahora() }); guardar(); return demora(); },
    borrar(id) { datos.avisos = datos.avisos.filter((x) => x.id !== id); guardar(); return demora(); },
  },

  tareas: {
    listar: () => demora(copia(datos.tareas).sort((a, b) => String(a.vence).localeCompare(String(b.vence)))),
    guardar(t) {
      if (t.id) { const i = datos.tareas.findIndex((x) => x.id === t.id); datos.tareas[i] = { ...datos.tareas[i], ...t }; }
      else datos.tareas.push({ ...t, id: nuevoId(), creado: ahora() });
      guardar(); return demora();
    },
    borrar(id) { datos.tareas = datos.tareas.filter((x) => x.id !== id); guardar(); return demora(); },
  },

  entregas: {
    mias(uid) {
      const out = {};
      for (const e of datos.entregas) if (e.uid === uid) out[e.tareaId] = copia(e);
      return demora(out);
    },
    guardar(usuario, tareaId, d) {
      const id = `${tareaId}_${usuario.uid}`;
      const previa = datos.entregas.find((x) => x.id === id);
      const base = { id, tareaId, uid: usuario.uid, nombre: usuario.nombre, email: usuario.email, texto: d.texto || "", link: d.link || "", archivoUrl: "", archivoNombre: "", enviado: ahora(), estado: "enviada" };
      if (previa) Object.assign(previa, base); else datos.entregas.push(base);
      guardar(); return demora();
    },
    todas: () => demora(copia(datos.entregas).sort((a, b) => String(b.enviado).localeCompare(String(a.enviado)))),
    calificar(id, c) { const e = datos.entregas.find((x) => x.id === id); Object.assign(e, c, { revisado: ahora() }); guardar(); return demora(); },
  },

  subirArchivo: () => Promise.reject(new Error("No disponible en modo demo.")),
};
