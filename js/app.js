import { api } from "./api.js?v=7";
import { CURSO, MODULOS } from "./curso.js?v=7";
import { CARPETA_ARCHIVOS } from "./config.js?v=7";
import { animar } from "./animaciones.js?v=7";

// ---------- utilidades ----------
const $ = (sel, raiz = document) => raiz.querySelector(sel);
const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];
const h = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const urlSegura = (u) => (/^https?:\/\//i.test(String(u || "").trim()) ? String(u).trim() : "");
const fechaCorta = (iso) => {
  if (!iso) return "";
  const d = new Date(iso.length === 10 ? iso + "T12:00:00" : iso);
  return isNaN(d) ? "" : d.toLocaleDateString("es-AR", { day: "numeric", month: "short", year: "numeric" });
};
const modulo = (id) => MODULOS.find((m) => m.id === id);
const nombreModulo = (id) => { const m = modulo(id); return m ? `Módulo ${m.numero} · ${m.titulo}` : "General"; };
const vista = $("#vista");

function aviso(msg, tipo = "ok") {
  const t = document.createElement("div");
  t.className = `toast ${tipo}`;
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3500);
}
const errorTexto = (e) => {
  const c = e?.code || "";
  const mapa = {
    "auth/invalid-credential": "Email o contraseña incorrectos.",
    "auth/wrong-password": "Email o contraseña incorrectos.",
    "auth/user-not-found": "No hay una cuenta con ese email.",
    "auth/email-already-in-use": "Ya existe una cuenta con ese email. Probá entrar.",
    "auth/weak-password": "La contraseña tiene que tener al menos 6 caracteres.",
    "auth/invalid-email": "El email no es válido.",
    "auth/popup-closed-by-user": "Se cerró la ventana de Google antes de terminar.",
    "auth/unauthorized-domain": "Este dominio no está autorizado en Firebase (ver README).",
    "permission-denied": "No tenés permiso para esta acción.",
  };
  return mapa[c] || e?.message || "Algo salió mal.";
};

// Convierte links de YouTube, Vimeo o Google Drive en un reproductor embebido.
function embedVideo(url) {
  const u = urlSegura(url);
  if (!u) return "";
  let m;
  if ((m = u.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/)))
    return `https://www.youtube-nocookie.com/embed/${m[1]}`;
  if ((m = u.match(/vimeo\.com\/(?:video\/)?(\d+)/))) return `https://player.vimeo.com/video/${m[1]}`;
  if ((m = u.match(/drive\.google\.com\/file\/d\/([\w-]+)/))) return `https://drive.google.com/file/d/${m[1]}/preview`;
  return "";
}

// ---------- estado ----------
const estado = { usuario: null, listo: false, cfgModulos: null };
const esAdmin = () => estado.usuario?.rol === "admin";
const esEstudiante = () => ["estudiante", "admin"].includes(estado.usuario?.rol);

async function cfgModulos(forzar = false) {
  if (!estado.cfgModulos || forzar) estado.cfgModulos = await api.modulos.obtener();
  return estado.cfgModulos;
}
const moduloVisible = (id) => esAdmin() || !!estado.cfgModulos?.[id]?.publicado;
const videosDe = (m) => [...(m.videos || []), ...((estado.cfgModulos?.[m.id]?.videos) || [])];

// ---------- navegación ----------
function pintarNav() {
  const u = estado.usuario;
  const links = [
    ["#/", "Inicio"], ["#/plan", "Plan del curso"],
    ...(esEstudiante() ? [["#/modulos", "Módulos"], ["#/archivos", "Archivos"], ["#/tareas", "Tareas"]] : []),
    ...(esAdmin() ? [["#/admin", "Admin"]] : []),
  ];
  const actual = "#/" + (location.hash.replace(/^#\/?/, "").split("/")[0] || "");
  $("#nav-links").innerHTML = links
    .map(([href, txt]) => `<a href="${href}" class="${(href === actual || (href === "#/" && actual === "#/")) ? "activo" : ""}">${txt}</a>`)
    .join("");
  $("#nav-usuario").innerHTML = u
    ? `<span class="quien" title="${h(u.email)}">${h(u.nombre)}</span>${esAdmin() ? '<b class="chip">admin</b>' : ""}<button class="btn chico fantasma" id="btn-salir">Salir</button>`
    : `<a class="btn amarillo" href="#/entrar">Entrar</a>`;
  $("#btn-salir")?.addEventListener("click", async () => { await api.salir(); location.hash = "#/"; });
  $("#demo-banner").hidden = api.modo !== "demo";
}

const rutas = {
  "": vistaInicio, plan: vistaPlan, entrar: vistaEntrar,
  modulos: protegida(vistaModulos), archivos: protegida(vistaArchivos),
  tareas: protegida(vistaTareas), admin: soloAdmin(vistaAdmin),
};

function protegida(fn) {
  return (...args) => {
    if (!estado.usuario) return vistaEntrar("Entrá con tu cuenta para ver esta sección.");
    if (!esEstudiante()) return vistaPendiente();
    return fn(...args);
  };
}
function soloAdmin(fn) {
  return (...args) => (esAdmin() ? fn(...args) : vistaInicio());
}

async function router() {
  if (!estado.listo) return;
  const [ruta, ...resto] = location.hash.replace(/^#\/?/, "").split("/");
  pintarNav();
  const fn = rutas[ruta] || vistaInicio;
  const y = window.scrollY, misma = router.ultima === location.hash;
  router.ultima = location.hash;
  vista.classList.add("contenedor");
  vista.innerHTML = `<div class="cargando">Cargando…</div>`;
  try { await fn(...resto); } catch (e) {
    console.error(e);
    vista.innerHTML = `<section class="caja error"><h2>No se pudo cargar</h2><p>${h(errorTexto(e))}</p></section>`;
  }
  // La portada ocupa todo el ancho; el resto de las páginas, el contenedor.
  vista.classList.toggle("contenedor", !vista.querySelector(".portada"));
  document.body.classList.remove("oscuro", "menu-abierto");
  window.scrollTo(0, misma ? y : 0);
  animar();
}

// ---------- vistas públicas ----------
async function vistaInicio() {
  const u = estado.usuario;
  let panel = "";
  if (u && esEstudiante()) {
    await cfgModulos();
    const [avisos, tareas, mias] = await Promise.all([api.avisos.listar(), api.tareas.listar(), api.entregas.mias(u.uid)]);
    const pendientes = tareas.filter((t) => t.publicada && !mias[t.id]);
    const devueltas = tareas.filter((t) => mias[t.id]?.estado === "rehacer");
    panel = `
      <section class="grid-2">
        <div class="caja">
          <h2>Avisos</h2>
          ${avisos.length ? avisos.slice(0, 4).map((a) => `
            <article class="aviso"><h3>${h(a.titulo)}</h3><p>${h(a.texto)}</p><small>${fechaCorta(a.creado)}</small></article>`).join("")
            : `<p class="tenue">No hay avisos por ahora.</p>`}
        </div>
        <div class="caja">
          <h2>Tus tareas</h2>
          ${[...devueltas.map((t) => [t, "rehacer"]), ...pendientes.map((t) => [t, "pendiente"])].slice(0, 5).map(([t, est]) => `
            <a class="fila-link" href="#/tareas">
              <span>${h(t.titulo)}<small>${h(nombreModulo(t.moduloId))}</small></span>
              <span class="estado ${est}">${est === "rehacer" ? "Para rehacer" : "Vence " + fechaCorta(t.vence)}</span>
            </a>`).join("") || `<p class="tenue">Estás al día. 🎉</p>`}
          <a class="btn chico fantasma" href="#/tareas">Ver todas</a>
        </div>
      </section>`;
  } else if (u) {
    panel = pendienteHTML();
  }

  const fechaCorta2 = (m) => m.numero === 0 ? "Antes del 4 ene" : m.fecha.replace(/^Lunes (\d+) de (\w+) de \d+$/, (_, d, mes) => `Lun ${d} ${mes.slice(0, 3)}`);
  const destino = (m) => (esEstudiante() ? `#/modulos/${m.id}` : "#/plan");
  const circulo = (id, texto) => `
    <svg class="circulo" viewBox="0 0 330 330" aria-hidden="true">
      <defs><path id="${id}" d="M165,165 m-128,0 a128,128 0 1,1 256,0 a128,128 0 1,1 -256,0"/></defs>
      <text><textPath href="#${id}" textLength="800" lengthAdjust="spacing">${texto}</textPath></text>
    </svg>`;

  vista.innerHTML = `
    <div class="portada">
      <section class="seccion clara hero-portada">
        <div class="contenedor">
          <img class="hero-abeja" src="img/abeja-192.png" alt="" width="92" height="92" data-flotar>
          <p class="eyebrow" data-reveal>${h(CURSO.subtitulo)} · Cupo 10</p>
          <h1 class="titulo-grande" data-split>${h(CURSO.nombreSitio)}</h1>
          <p class="lead" data-reveal>${h(CURSO.titulo)}. Armás, soldás y programás un robot real, le diseñás e imprimís una pieza propia y construís con Claude una app que muestra en vivo qué hace.</p>
          <div class="acciones" data-reveal>
            ${u ? (esEstudiante() ? `<a class="btn amarillo" href="#/modulos">Ir a los módulos</a>` : "") : `<a class="btn amarillo" href="#/entrar">Inscribirme</a>`}
            <a class="btn" href="#/plan">Ver el plan</a>
          </div>
        </div>
        <div class="marquesina" aria-label="Módulos del taller">
          <div class="marquesina-pista">
            ${MODULOS.map((m) => `
              <a class="tarjeta-modulo" href="${destino(m)}">
                <span class="pastilla">${m.numero === 0 ? "Previa" : `Clase ${m.numero}`} · ${h(fechaCorta2(m))}</span>
                <span class="numero">${String(m.numero).padStart(2, "0")}</span>
                <div><h3>${h(m.titulo)}</h3><span class="pie-mono">${h(m.producto)}</span></div>
              </a>`).join("")}
          </div>
        </div>
      </section>

      ${panel ? `<section class="seccion clara panel-estudiante"><div class="contenedor">${panel}</div></section>` : ""}

      <section class="seccion oscura centro">
        <div class="contenedor">
          <h2 class="titulo-medio" data-split>Un robot propio, de la soldadura a la app</h2>
          <p class="texto-scrub">Cada semana se apoya en la anterior. Primero lo armás y lo programás, después le diseñás e imprimís una pieza, y al final le pedís a Claude una app que muestra en tiempo real qué está haciendo.</p>
          <div class="tarjetas-color" data-cascada>
            <article class="tarjeta-color">
              ${circulo("c1", "Armá · Soldá · Conectá · Armá · Soldá · Conectá ·")}
              <p class="gran-num">1</p>
              <p>Abrís el kit, aprendés a soldar con seguridad y dejás el robot armado, con sus sensores y motores conectados.</p>
            </article>
            <article class="tarjeta-color">
              ${circulo("c2", "Diseñá · Imprimí · Montá · Diseñá · Imprimí · Montá ·")}
              <p class="gran-num">2</p>
              <p>Medís con calibre, diseñás una pieza en Tinkercad y en OpenSCAD con Claude, y la imprimís en 3D para tu robot.</p>
            </article>
            <article class="tarjeta-color">
              ${circulo("c3", "Programá · Conectá · Mostrá · Programá · Conectá · Mostrá ·")}
              <p class="gran-num">3</p>
              <p>El robot manda sus datos por Bluetooth y vos construís con Claude la app que los muestra en vivo. Después lo presentás.</p>
            </article>
          </div>
          <div class="cifras">
            <div class="cifra"><b data-count="5">5</b><span>Encuentros</span></div>
            <div class="cifra"><b data-count="10">10</b><span>Cupos</span></div>
            <div class="cifra"><b data-count="12,5">12,5</b><span>Horas de práctica</span></div>
            <div class="cifra"><b data-count="1">1</b><span>Robot que te llevás</span></div>
          </div>
        </div>
      </section>

      <section class="seccion clara centro">
        <div class="contenedor">
          <p class="eyebrow" data-reveal>Recorrido</p>
          <h2 class="titulo-medio" data-split>Clase por clase</h2>
          <p class="lead" data-reveal>Cada módulo tiene su video tutorial, sus archivos y una tarea corta para la semana.</p>
          <div class="recorrido-grid">
            ${MODULOS.map((m) => `
              <a class="paso" href="${destino(m)}">
                <span class="pastilla">${m.numero === 0 ? "Previa" : `Clase ${m.numero}`} · ${h(fechaCorta2(m))}</span>
                <h3>${h(m.titulo)}</h3>
                <p>${h(m.resumen)}</p>
              </a>`).join("")}
          </div>
        </div>
      </section>

      <section class="seccion oscura centro">
        <div class="contenedor">
          <h2 class="titulo-medio" data-split>Un taller. Todo incluido.</h2>
          <p class="mono" data-reveal>Cupos limitados · Enero 2027</p>
          <div class="plan-card" data-reveal>
            <span class="mono">Encuentros presenciales</span>
            <p class="gran" data-count="5">5</p>
            <span class="mono">Lunes de enero · 2 h 30 min cada uno</span>
            <ul>
              <li>Robot propio con placa ESP32, sensores y motores (kit SPDB, se abona aparte)</li>
              <li>Soldadura guiada, con estación propia en cada turno</li>
              <li>Diseño 3D y una pieza impresa para tu robot</li>
              <li>App de telemetría construida con Claude</li>
              <li>Módulos con video, archivos y tareas en esta web</li>
              <li>Certificado con asistencia a 4 de 5 encuentros</li>
            </ul>
            ${u ? `<a class="btn" href="#/plan">Ver el plan completo</a>` : `<a class="btn amarillo" href="#/entrar">Quiero inscribirme</a>`}
          </div>
        </div>
      </section>
    </div>`;
}

function vistaPlan() {
  const tabla = (filas, cab) => `<div class="tabla-scroll"><table>${cab ? `<thead><tr>${cab.map((c) => `<th>${h(c)}</th>`).join("")}</tr></thead>` : ""}<tbody>${filas.map((f) => `<tr>${f.map((c, i) => (i === 0 && !cab ? `<th>${h(c)}</th>` : `<td>${h(c)}</td>`)).join("")}</tr>`).join("")}</tbody></table></div>`;
  vista.innerHTML = `
    <section class="titulo-pagina">
      <p class="eyebrow">${h(CURSO.nombreSitio)} · Plan del curso</p>
      <h1 data-split>${h(CURSO.titulo)}</h1>
      <p class="lead">${h(CURSO.proposito)}</p>
      <button class="btn chico fantasma" onclick="window.print()">Imprimir o guardar en PDF</button>
    </section>
    <nav class="indice">
      <a href="#plan-datos">Datos generales</a><a href="#plan-objetivos">Objetivos</a><a href="#plan-cronograma">Cronograma</a>
      <a href="#plan-clases">Planes de clase</a><a href="#plan-metodologia">Metodología y evaluación</a>
      <a href="#plan-ble">Protocolo Bluetooth</a><a href="#plan-seguridad">Seguridad</a>
    </nav>
    <section class="caja" id="plan-datos"><h2>Datos generales</h2>${tabla(CURSO.datos)}</section>
    <section class="caja" id="plan-objetivos"><h2>Al finalizar, cada participante podrá</h2>
      <ol class="lista">${CURSO.objetivos.map((o) => `<li>${h(o)}</li>`).join("")}</ol></section>
    <section class="caja" id="plan-cronograma"><h2>Cronograma</h2>
      ${tabla(MODULOS.map((m) => [m.numero === 0 ? "Previa" : `Clase ${m.numero}`, m.fecha, m.titulo, m.producto, m.tarea]), ["Semana", "Fecha", "Tema", "Producto", "Trabajo entre clases"])}</section>
    <section id="plan-clases">
      ${MODULOS.filter((m) => m.agenda.length).map((m) => `
        <details class="caja clase">
          <summary><span class="num">${m.numero}</span><span><b>Clase ${m.numero} · ${h(m.titulo)}</b><small>${h(m.fecha)}</small></span></summary>
          <h3>Objetivos</h3><ul class="lista">${m.objetivos.map((o) => `<li>${h(o)}</li>`).join("")}</ul>
          <h3>Materiales</h3><p>${m.materiales.map(h).join(" · ")}</p>
          <h3>Agenda</h3>${tabla(m.agenda, ["Tiempo", "Actividad", "Rol de Claude"])}
          <p><b>Producto:</b> ${h(m.producto)}</p><p><b>Tarea:</b> ${h(m.tarea)}</p>
        </details>`).join("")}
    </section>
    <section class="caja" id="plan-metodologia"><h2>Metodología</h2>
      <dl class="defs">${CURSO.metodologia.map(([t, d]) => `<dt>${h(t)}</dt><dd>${h(d)}</dd>`).join("")}</dl>
      <h2>Rúbrica del proyecto integrador</h2>
      ${tabla(CURSO.rubrica.criterios, ["Criterio", ...CURSO.rubrica.niveles])}
      <p class="tenue">${h(CURSO.rubrica.nota)}</p></section>
    <section class="caja" id="plan-ble"><h2>Protocolo Bluetooth común</h2>${tabla(CURSO.protocolo)}
      <p class="tenue">Cada notificación BLE lleva hasta 20 bytes: el robot manda la línea en partes y la app la vuelve a armar hasta el salto de línea. La conexión desde una página web funciona en Chrome y Edge de computadora y en Chrome de Android.</p></section>
    <section class="caja" id="plan-seguridad"><h2>Seguridad</h2>
      <div class="grid-3">${CURSO.seguridad.map(([t, items]) => `<div><h3>${h(t)}</h3><ul class="lista">${items.map((i) => `<li>${h(i)}</li>`).join("")}</ul></div>`).join("")}</div></section>`;
}

function vistaEntrar(mensaje = "") {
  if (estado.usuario) { location.hash = "#/"; return; }
  const demo = api.modo === "demo";
  vista.innerHTML = `
    <section class="auth">
      <div class="caja">
        <h1 data-split>Entrar al Club</h1>
        ${mensaje ? `<p class="nota">${h(mensaje)}</p>` : ""}
        ${demo ? `
          <p class="nota">Estás en <b>modo demo</b>: probá el sitio con cuentas de prueba. Cuando configures Firebase, acá aparece el acceso real.</p>
          <div class="pila">
            <button class="btn" data-demo="estudiante">Entrar como estudiante (demo)</button>
            <button class="btn fantasma" data-demo="admin">Entrar como admin (demo)</button>
            <button class="btn fantasma" data-demo="pendiente">Ver cuenta pendiente (demo)</button>
          </div>` : `
          <button class="btn google" id="btn-google"><span>G</span> Continuar con Google</button>
          <div class="separador">o con email</div>
          <div class="pestanas"><button class="activa" data-p="entrar">Entrar</button><button data-p="registro">Crear cuenta</button></div>
          <form id="f-entrar" class="form">
            <label>Email<input type="email" name="email" required autocomplete="email"></label>
            <label>Contraseña<input type="password" name="pass" required autocomplete="current-password"></label>
            <button class="btn" type="submit">Entrar</button>
            <button class="link" type="button" id="btn-olvide">Olvidé mi contraseña</button>
          </form>
          <form id="f-registro" class="form" hidden>
            <label>Nombre y apellido<input name="nombre" required autocomplete="name"></label>
            <label>Email<input type="email" name="email" required autocomplete="email"></label>
            <label>Contraseña (mínimo 6 caracteres)<input type="password" name="pass" required minlength="6" autocomplete="new-password"></label>
            <button class="btn" type="submit">Crear cuenta</button>
            <p class="tenue">Tu cuenta queda pendiente hasta que el docente la apruebe.</p>
          </form>`}
      </div>
    </section>`;

  $$("[data-demo]").forEach((b) => b.addEventListener("click", () => api.entrarDemo(b.dataset.demo)));
  if (demo) return;
  $("#btn-google").addEventListener("click", () => api.entrarGoogle().catch((e) => aviso(errorTexto(e), "error")));
  $$(".pestanas button").forEach((b) => b.addEventListener("click", () => {
    $$(".pestanas button").forEach((x) => x.classList.toggle("activa", x === b));
    $("#f-entrar").hidden = b.dataset.p !== "entrar";
    $("#f-registro").hidden = b.dataset.p !== "registro";
  }));
  $("#f-entrar").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    try { await api.entrarEmail(f.get("email"), f.get("pass")); } catch (e) { aviso(errorTexto(e), "error"); }
  });
  $("#f-registro").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    try {
      await api.registrarEmail(f.get("nombre").trim(), f.get("email"), f.get("pass"));
      estado.usuario = await api.perfilActual();
      router();
    } catch (e) { aviso(errorTexto(e), "error"); }
  });
  $("#btn-olvide").addEventListener("click", async () => {
    const email = $("#f-entrar [name=email]").value;
    if (!email) return aviso("Escribí tu email arriba y volvé a tocar.", "error");
    try { await api.recuperar(email); aviso("Te mandamos un email para cambiar la contraseña."); } catch (e) { aviso(errorTexto(e), "error"); }
  });
}

const pendienteHTML = () => `
  <section class="caja nota-grande">
    <h2>Tu cuenta está esperando aprobación</h2>
    <p>Ya estás registrado/a como <b>${h(estado.usuario.email)}</b>. Cuando el docente apruebe tu cuenta vas a ver los módulos, los archivos y las tareas. Mientras tanto podés leer el plan del curso.</p>
  </section>`;
function vistaPendiente() { vista.innerHTML = pendienteHTML(); }

// ---------- módulos ----------
async function vistaModulos(id) {
  await cfgModulos();
  if (id) return vistaModulo(id);
  const [tareas, mias] = await Promise.all([api.tareas.listar(), api.entregas.mias(estado.usuario.uid)]);
  vista.innerHTML = `
    <section class="titulo-pagina"><p class="eyebrow">Módulos</p><h1 data-split>Clase por clase</h1>
      <p class="lead">Cada módulo tiene sus videos, sus archivos y la tarea de la semana. Se habilitan a medida que avanza el taller.</p></section>
    <section class="tarjetas">
      ${MODULOS.map((m) => {
        const vis = moduloVisible(m.id);
        const ts = tareas.filter((t) => t.moduloId === m.id && t.publicada);
        const hechas = ts.filter((t) => mias[t.id]).length;
        return `
        <a class="tarjeta ${vis ? "" : "bloqueada"}" ${vis ? `href="#/modulos/${m.id}"` : ""}>
          <span class="num grande">${m.numero}</span>
          <h3>${h(m.titulo)}</h3>
          <small>${h(m.fecha)}</small>
          <p>${h(m.resumen)}</p>
          <div class="pie">
            ${vis ? `<span>▶ ${videosDe(m).length} video${videosDe(m).length === 1 ? "" : "s"}</span><span>📎 ${m.archivos.length}</span>${ts.length ? `<span class="${hechas === ts.length ? "ok" : ""}">✓ ${hechas}/${ts.length} tareas</span>` : ""}`
              : `<span>🔒 Se habilita más adelante</span>`}
            ${esAdmin() && !estado.cfgModulos?.[m.id]?.publicado ? `<span class="chip">oculto para estudiantes</span>` : ""}
          </div>
        </a>`;
      }).join("")}
    </section>`;
}

async function vistaModulo(id) {
  const m = modulo(id);
  if (!m || !moduloVisible(id)) { location.hash = "#/modulos"; return; }
  const [recursos, tareas, mias] = await Promise.all([api.recursos.listar(), api.tareas.listar(), api.entregas.mias(estado.usuario.uid)]);
  const vids = videosDe(m);
  const rec = recursos.filter((r) => r.moduloId === id);
  const ts = tareas.filter((t) => t.moduloId === id && (t.publicada || esAdmin()));
  const anterior = MODULOS[MODULOS.indexOf(m) - 1], siguiente = MODULOS[MODULOS.indexOf(m) + 1];
  vista.innerHTML = `
    <a class="volver" href="#/modulos">← Todos los módulos</a>
    <section class="titulo-pagina"><p class="eyebrow">Módulo ${m.numero} · ${h(m.fecha)}</p><h1 data-split>${h(m.titulo)}</h1><p class="lead">${h(m.resumen)}</p></section>
    <section class="caja">
      <h2>Video tutorial${vids.length > 1 ? "es" : ""}</h2>
      ${vids.length ? vids.map((v) => {
        const src = embedVideo(v.url);
        return `<figure class="video">${src ? `<iframe src="${h(src)}" title="${h(v.titulo)}" loading="lazy" allowfullscreen allow="accelerometer; encrypted-media; picture-in-picture"></iframe>` : `<a class="btn fantasma" href="${h(urlSegura(v.url))}" target="_blank" rel="noopener">Abrir video</a>`}<figcaption>${h(v.titulo)}</figcaption></figure>`;
      }).join("") : `<p class="tenue">El video de este módulo todavía no está cargado.${esAdmin() ? ' Cargalo desde <a href="#/admin/modulos">Admin › Módulos</a>.' : ""}</p>`}
    </section>
    <section class="grid-2">
      <div class="caja"><h2>Objetivos</h2><ul class="lista">${m.objetivos.map((o) => `<li>${h(o)}</li>`).join("")}</ul>
        <h3>Materiales</h3><p>${m.materiales.map(h).join(" · ")}</p>
        <p><b>Producto de la clase:</b> ${h(m.producto)}</p></div>
      <div class="caja"><h2>Archivos y recursos</h2>
        ${listaArchivos(m.archivos, rec) || `<p class="tenue">Sin archivos para este módulo.</p>`}</div>
    </section>
    ${m.agenda.length ? `<section class="caja"><h2>Agenda de la clase</h2><div class="tabla-scroll"><table><thead><tr><th>Tiempo</th><th>Actividad</th><th>Rol de Claude</th></tr></thead><tbody>
      ${m.agenda.map((f) => `<tr>${f.map((c) => `<td>${h(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div></section>` : ""}
    <section class="caja"><h2>Tarea</h2>
      ${ts.length ? ts.map((t) => `<a class="fila-link" href="#/tareas"><span>${h(t.titulo)}<small>Vence ${fechaCorta(t.vence)}</small></span>${esAdmin() ? "" : estadoChip(mias[t.id])}</a>`).join("") : `<p>${h(m.tarea)}</p>`}
    </section>
    ${esAdmin() ? `<section class="caja nota"><h2>Nota para el docente</h2><p>${h(m.nota)}</p></section>` : ""}
    <nav class="paginado">
      ${anterior && moduloVisible(anterior.id) ? `<a href="#/modulos/${anterior.id}">← ${h(anterior.titulo)}</a>` : "<span></span>"}
      ${siguiente && moduloVisible(siguiente.id) ? `<a href="#/modulos/${siguiente.id}">${h(siguiente.titulo)} →</a>` : ""}
    </nav>`;
}

function listaArchivos(rutas, recursos) {
  const icono = (n) => (/\.(ino|scad|js|py)$/i.test(n) ? "⌨" : /\.(stl|3mf)$/i.test(n) ? "◆" : /\.(md|txt|pdf|docx?)$/i.test(n) ? "📄" : "📎");
  const items = [
    ...rutas.map((r) => `<li><a href="${h(CARPETA_ARCHIVOS + r)}" target="_blank" rel="noopener" download><span class="ico">${icono(r)}</span>${h(r.split("/").pop())}</a></li>`),
    ...recursos.map((r) => `<li><a href="${h(urlSegura(r.url))}" target="_blank" rel="noopener"><span class="ico">${r.tipo === "video" ? "▶" : "🔗"}</span>${h(r.titulo)}</a></li>`),
  ];
  return items.length ? `<ul class="archivos">${items.join("")}</ul>` : "";
}

// ---------- archivos ----------
async function vistaArchivos() {
  await cfgModulos();
  const recursos = await api.recursos.listar();
  const generales = recursos.filter((r) => !r.moduloId);
  vista.innerHTML = `
    <section class="titulo-pagina"><p class="eyebrow">Repositorio</p><h1 data-split>Archivos del curso</h1>
      <p class="lead">Plantillas de código, guías, checklists y links útiles, ordenados por módulo.</p></section>
    ${generales.length ? `<section class="caja"><h2>Generales</h2>${listaArchivos([], generales)}</section>` : ""}
    ${MODULOS.filter((m) => moduloVisible(m.id)).map((m) => {
      const html = listaArchivos(m.archivos, recursos.filter((r) => r.moduloId === m.id));
      return html ? `<section class="caja"><h2><span class="num">${m.numero}</span> ${h(m.titulo)}</h2>${html}</section>` : "";
    }).join("")}`;
}

// ---------- tareas (vista estudiante) ----------
function estadoChip(e) {
  if (!e) return `<span class="estado pendiente">Sin entregar</span>`;
  const txt = { enviada: "Entregada", revisada: "Revisada", rehacer: "Para rehacer" }[e.estado] || e.estado;
  return `<span class="estado ${h(e.estado)}">${txt}${e.estado === "revisada" && e.nota ? ` · ${h(e.nota)}` : ""}</span>`;
}

async function vistaTareas() {
  if (esAdmin()) return vistaAdmin("entregas");
  await cfgModulos();
  const u = estado.usuario;
  const [tareas, mias] = await Promise.all([api.tareas.listar(), api.entregas.mias(u.uid)]);
  const visibles = tareas.filter((t) => t.publicada);
  vista.innerHTML = `
    <section class="titulo-pagina"><p class="eyebrow">Tareas</p><h1 data-split>Trabajo entre clases</h1>
      <p class="lead">Cada tarea lleva 30 a 45 minutos y prepara la clase siguiente. Podés corregir tu entrega hasta que el docente la revise.</p></section>
    ${visibles.length ? visibles.map((t) => tarjetaTarea(t, mias[t.id])).join("") : `<section class="caja"><p class="tenue">Todavía no hay tareas publicadas.</p></section>`}`;

  $$("form.entrega").forEach((f) => f.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const datos = Object.fromEntries(new FormData(f));
    const tareaId = f.dataset.tarea;
    if (datos.link && !urlSegura(datos.link)) return aviso("El link tiene que empezar con http:// o https://", "error");
    if (!datos.texto?.trim() && !datos.link?.trim() && !f.archivo?.files?.length) return aviso("Escribí algo o pegá un link antes de entregar.", "error");
    const boton = f.querySelector("button[type=submit]");
    boton.disabled = true; boton.textContent = "Enviando…";
    try {
      if (f.archivo?.files?.length) Object.assign(datos, await api.subirArchivo(u, tareaId, f.archivo.files[0]));
      delete datos.archivo;
      await api.entregas.guardar(u, tareaId, datos);
      aviso("¡Entrega enviada!");
      vistaTareas();
    } catch (e) { aviso(errorTexto(e), "error"); boton.disabled = false; boton.textContent = "Entregar"; }
  }));
}

function tarjetaTarea(t, e) {
  const bloqueada = e?.estado === "revisada";
  const vencida = t.vence && new Date(t.vence + "T23:59:59") < new Date();
  const pideTexto = t.entrega !== "link", pideLink = t.entrega !== "texto";
  return `
    <section class="caja tarea" id="tarea-${h(t.id)}">
      <header><div><small>${h(nombreModulo(t.moduloId))}</small><h2>${h(t.titulo)}</h2></div>${estadoChip(e)}</header>
      <p class="descripcion">${h(t.descripcion)}</p>
      <p class="tenue">Vence: <b class="${vencida && !e ? "rojo" : ""}">${fechaCorta(t.vence) || "sin fecha"}</b>${e?.enviado ? ` · Entregada el ${fechaCorta(e.enviado)}` : ""}</p>
      ${e?.devolucion || e?.estado === "rehacer" ? `<div class="devolucion"><b>Devolución del docente${e.nota ? ` · Nota ${h(e.nota)}` : ""}</b><p>${h(e.devolucion || "Revisala y volvé a entregar.")}</p></div>` : ""}
      ${bloqueada ? `
        <div class="mi-entrega">${e.texto ? `<p>${h(e.texto)}</p>` : ""}${urlSegura(e.link) ? `<p><a href="${h(e.link)}" target="_blank" rel="noopener">${h(e.link)}</a></p>` : ""}</div>` : `
        <form class="form entrega" data-tarea="${h(t.id)}">
          ${pideTexto ? `<label>Tu respuesta<textarea name="texto" rows="4" placeholder="Escribí acá…">${h(e?.texto || "")}</textarea></label>` : ""}
          ${pideLink ? `<label>Link (Google Drive, Tinkercad, foto, video…)<input name="link" type="url" placeholder="https://" value="${h(e?.link || "")}"></label>` : ""}
          ${api.usaStorage ? `<label>Archivo (opcional)<input type="file" name="archivo"></label>` : ""}
          ${e?.archivoUrl ? `<p class="tenue">Archivo entregado: <a href="${h(urlSegura(e.archivoUrl))}" target="_blank" rel="noopener">${h(e.archivoNombre || "ver")}</a></p>` : ""}
          <button class="btn" type="submit">${e ? "Actualizar entrega" : "Entregar"}</button>
        </form>`}
    </section>`;
}

// ---------- panel de administración ----------
const PESTANAS_ADMIN = [
  ["entregas", "Entregas"], ["tareas", "Tareas"], ["estudiantes", "Estudiantes"],
  ["modulos", "Módulos y videos"], ["recursos", "Recursos"], ["avisos", "Avisos"],
];

async function vistaAdmin(pestana = "entregas") {
  if (!PESTANAS_ADMIN.some(([k]) => k === pestana)) pestana = "entregas";
  vista.innerHTML = `
    <section class="titulo-pagina"><p class="eyebrow">Administración</p><h1 data-split>Panel del docente</h1></section>
    <nav class="pestanas grandes">${PESTANAS_ADMIN.map(([k, t]) => `<a href="#/admin/${k}" class="${k === pestana ? "activa" : ""}">${t}</a>`).join("")}</nav>
    <div id="admin-cuerpo"><div class="cargando">Cargando…</div></div>`;
  const cuerpo = $("#admin-cuerpo");
  await { entregas: adminEntregas, tareas: adminTareas, estudiantes: adminEstudiantes, modulos: adminModulos, recursos: adminRecursos, avisos: adminAvisos }[pestana](cuerpo);
}
const recargar = () => router();
const opcionesModulo = (sel = "", conGeneral = false) =>
  (conGeneral ? `<option value="">General</option>` : "") +
  MODULOS.map((m) => `<option value="${m.id}" ${m.id === sel ? "selected" : ""}>Módulo ${m.numero} · ${h(m.titulo)}</option>`).join("");

async function adminEntregas(cuerpo) {
  const [tareas, entregas, usuarios] = await Promise.all([api.tareas.listar(), api.entregas.todas(), api.usuarios.listar()]);
  const estudiantes = usuarios.filter((u) => u.rol === "estudiante");
  const filtro = sessionStorage.getItem("filtroTarea") || "";
  const lista = entregas.filter((e) => !filtro || e.tareaId === filtro);
  const tituloTarea = (id) => tareas.find((t) => t.id === id)?.titulo || "(tarea borrada)";
  const resumen = tareas.filter((t) => t.publicada).map((t) => {
    const es = entregas.filter((e) => e.tareaId === t.id);
    return `<tr><td>${h(t.titulo)}</td><td>${es.length} / ${estudiantes.length}</td><td>${es.filter((e) => e.estado === "enviada").length}</td><td>${fechaCorta(t.vence)}</td></tr>`;
  }).join("");
  cuerpo.innerHTML = `
    <section class="caja"><h2>Resumen</h2>
      ${resumen ? `<div class="tabla-scroll"><table><thead><tr><th>Tarea</th><th>Entregaron</th><th>Por revisar</th><th>Vence</th></tr></thead><tbody>${resumen}</tbody></table></div>` : `<p class="tenue">No hay tareas publicadas.</p>`}
    </section>
    <section class="caja">
      <div class="barra"><h2>Entregas</h2>
        <select id="filtro-tarea"><option value="">Todas las tareas</option>${tareas.map((t) => `<option value="${h(t.id)}" ${t.id === filtro ? "selected" : ""}>${h(t.titulo)}</option>`).join("")}</select></div>
      ${lista.length ? lista.map((e) => `
        <details class="entrega-admin" ${e.estado === "enviada" ? "open" : ""}>
          <summary><span><b>${h(e.nombre)}</b> · ${h(tituloTarea(e.tareaId))}<small>${fechaCorta(e.enviado)}</small></span>${estadoChip(e)}</summary>
          ${e.texto ? `<p class="mi-entrega">${h(e.texto)}</p>` : ""}
          ${urlSegura(e.link) ? `<p><a href="${h(e.link)}" target="_blank" rel="noopener">Abrir link entregado ↗</a></p>` : ""}
          ${urlSegura(e.archivoUrl) ? `<p><a href="${h(e.archivoUrl)}" target="_blank" rel="noopener">Descargar ${h(e.archivoNombre)}</a></p>` : ""}
          <form class="form fila calificar" data-id="${h(e.id)}">
            <label>Nota<select name="nota">${["", "1", "2", "3", "4"].map((n) => `<option ${String(e.nota || "") === n ? "selected" : ""}>${n}</option>`).join("")}</select></label>
            <label class="ancho">Devolución<textarea name="devolucion" rows="2">${h(e.devolucion || "")}</textarea></label>
            <div class="pila">
              <button class="btn chico" name="estado" value="revisada">Marcar revisada</button>
              <button class="btn chico fantasma" name="estado" value="rehacer">Pedir que la rehaga</button>
            </div>
          </form>
        </details>`).join("") : `<p class="tenue">No hay entregas${filtro ? " para esta tarea" : ""}.</p>`}
    </section>`;
  $("#filtro-tarea").addEventListener("change", (ev) => { sessionStorage.setItem("filtroTarea", ev.target.value); recargar(); });
  $$("form.calificar").forEach((f) => f.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const d = Object.fromEntries(new FormData(f));
    try {
      await api.entregas.calificar(f.dataset.id, { nota: d.nota, devolucion: d.devolucion, estado: ev.submitter?.value || "revisada" });
      aviso("Devolución guardada."); recargar();
    } catch (e) { aviso(errorTexto(e), "error"); }
  }));
}

async function adminTareas(cuerpo) {
  const tareas = await api.tareas.listar();
  const editando = tareas.find((t) => t.id === sessionStorage.getItem("editarTarea"));
  const t = editando || { titulo: "", descripcion: "", moduloId: "m1", vence: "", entrega: "ambos", publicada: true };
  cuerpo.innerHTML = `
    <section class="caja">
      <h2>${editando ? "Editar tarea" : "Nueva tarea"}</h2>
      <form id="f-tarea" class="form">
        <label>Título<input name="titulo" required value="${h(t.titulo)}"></label>
        <div class="fila">
          <label>Módulo<select name="moduloId">${opcionesModulo(t.moduloId)}</select></label>
          <label>Vence<input type="date" name="vence" value="${h(t.vence)}"></label>
          <label>Qué entregan<select name="entrega">
            ${[["ambos", "Texto y link"], ["texto", "Solo texto"], ["link", "Solo link"]].map(([v, n]) => `<option value="${v}" ${t.entrega === v ? "selected" : ""}>${n}</option>`).join("")}</select></label>
        </div>
        <label>Consigna<textarea name="descripcion" rows="4" required>${h(t.descripcion)}</textarea></label>
        <label class="check"><input type="checkbox" name="publicada" ${t.publicada ? "checked" : ""}> Publicada (visible para estudiantes)</label>
        <div class="pila horizontal">
          <button class="btn" type="submit">${editando ? "Guardar cambios" : "Crear tarea"}</button>
          ${editando ? `<button class="btn fantasma" type="button" id="cancelar-edicion">Cancelar</button>` : ""}
        </div>
      </form>
    </section>
    <section class="caja">
      <div class="barra"><h2>Tareas (${tareas.length})</h2>${tareas.length ? "" : `<button class="btn chico" id="sugeridas">Crear las 6 tareas del plan</button>`}</div>
      ${tareas.map((x) => `
        <div class="fila-admin">
          <span><b>${h(x.titulo)}</b><small>${h(nombreModulo(x.moduloId))} · vence ${fechaCorta(x.vence) || "sin fecha"}</small></span>
          <span class="estado ${x.publicada ? "revisada" : "pendiente"}">${x.publicada ? "Publicada" : "Borrador"}</span>
          <button class="btn chico fantasma" data-editar="${h(x.id)}">Editar</button>
          <button class="btn chico peligro" data-borrar="${h(x.id)}">Borrar</button>
        </div>`).join("") || `<p class="tenue">Todavía no hay tareas. Podés crear de una vez las tareas que figuran en el plan y después ajustarlas.</p>`}
    </section>`;

  $("#f-tarea").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const d = Object.fromEntries(new FormData(ev.target));
    d.publicada = !!d.publicada;
    if (editando) d.id = editando.id;
    try { await api.tareas.guardar(d); sessionStorage.removeItem("editarTarea"); aviso("Tarea guardada."); recargar(); }
    catch (e) { aviso(errorTexto(e), "error"); }
  });
  $("#cancelar-edicion")?.addEventListener("click", () => { sessionStorage.removeItem("editarTarea"); recargar(); });
  $$("[data-editar]").forEach((b) => b.addEventListener("click", () => { sessionStorage.setItem("editarTarea", b.dataset.editar); recargar(); }));
  $$("[data-borrar]").forEach((b) => b.addEventListener("click", async () => {
    if (!confirm("¿Borrar esta tarea? Las entregas ya hechas quedan guardadas.")) return;
    await api.tareas.borrar(b.dataset.borrar); recargar();
  }));
  $("#sugeridas")?.addEventListener("click", async () => {
    const vence = { m0: "2027-01-03", m1: "2027-01-10", m2: "2027-01-17", m3: "2027-01-20", m4: "2027-01-31", m5: "2027-02-05" };
    for (const m of MODULOS) await api.tareas.guardar({ titulo: `Tarea del módulo ${m.numero}`, descripcion: m.tarea, moduloId: m.id, vence: vence[m.id], entrega: "ambos", publicada: m.numero <= 1 });
    aviso("Tareas creadas. Las de los módulos 2 a 5 quedaron como borrador."); recargar();
  });
}

async function adminEstudiantes(cuerpo) {
  const usuarios = await api.usuarios.listar();
  const pendientes = usuarios.filter((u) => u.rol === "pendiente");
  const fila = (u) => `
    <div class="fila-admin">
      <span><b>${h(u.nombre)}</b><small>${h(u.email)}</small></span>
      <span class="estado ${u.rol === "estudiante" ? "revisada" : u.rol === "admin" ? "enviada" : "pendiente"}">${h(u.rol)}</span>
      ${u.rol === "pendiente" ? `<button class="btn chico" data-rol="estudiante" data-uid="${h(u.uid || u.id)}">Aprobar</button><button class="btn chico fantasma" data-rol="rechazado" data-uid="${h(u.uid || u.id)}">Rechazar</button>` : ""}
      ${u.rol === "estudiante" ? `<button class="btn chico fantasma" data-rol="pendiente" data-uid="${h(u.uid || u.id)}">Quitar acceso</button>` : ""}
      ${u.rol === "rechazado" ? `<button class="btn chico fantasma" data-rol="estudiante" data-uid="${h(u.uid || u.id)}">Aprobar</button>` : ""}
    </div>`;
  cuerpo.innerHTML = `
    <section class="caja ${pendientes.length ? "nota" : ""}"><h2>Esperando aprobación (${pendientes.length})</h2>
      ${pendientes.map(fila).join("") || `<p class="tenue">No hay cuentas pendientes.</p>`}</section>
    <section class="caja"><h2>Todas las cuentas (${usuarios.length})</h2>${usuarios.filter((u) => u.rol !== "pendiente").map(fila).join("")}</section>`;
  $$("[data-rol]").forEach((b) => b.addEventListener("click", async () => {
    try { await api.usuarios.setRol(b.dataset.uid, b.dataset.rol); aviso("Cuenta actualizada."); recargar(); }
    catch (e) { aviso(errorTexto(e), "error"); }
  }));
}

async function adminModulos(cuerpo) {
  const cfg = await cfgModulos(true);
  cuerpo.innerHTML = MODULOS.map((m) => {
    const c = cfg[m.id] || {};
    const vids = c.videos || [];
    return `
      <section class="caja">
        <form class="form f-modulo" data-id="${m.id}">
          <div class="barra"><h2><span class="num">${m.numero}</span> ${h(m.titulo)}</h2>
            <label class="check interruptor"><input type="checkbox" name="publicado" ${c.publicado ? "checked" : ""}> Visible para estudiantes</label></div>
          <div class="videos">
            ${[...vids, { titulo: "", url: "" }].map((v) => `
              <div class="fila">
                <label>Título del video<input name="vt" value="${h(v.titulo)}" placeholder="Ej.: Cómo soldar un sensor"></label>
                <label class="ancho">Link (YouTube, Vimeo o Google Drive)<input name="vu" type="url" value="${h(v.url)}" placeholder="https://youtu.be/…"></label>
              </div>`).join("")}
          </div>
          <p class="tenue">Para quitar un video, borrá su link. Para agregar otro, guardá y aparece una fila nueva. Sugerencia: subilos a YouTube como «No listado».</p>
          <button class="btn chico" type="submit">Guardar módulo ${m.numero}</button>
        </form>
      </section>`;
  }).join("");
  $$("form.f-modulo").forEach((f) => f.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const titulos = $$("[name=vt]", f).map((i) => i.value.trim());
    const videos = $$("[name=vu]", f).map((i, k) => ({ titulo: titulos[k] || "Video", url: i.value.trim() })).filter((v) => urlSegura(v.url));
    try { await api.modulos.guardar(f.dataset.id, { publicado: f.publicado.checked, videos }); estado.cfgModulos = null; aviso("Módulo guardado."); recargar(); }
    catch (e) { aviso(errorTexto(e), "error"); }
  }));
}

async function adminRecursos(cuerpo) {
  const recursos = await api.recursos.listar();
  cuerpo.innerHTML = `
    <section class="caja"><h2>Agregar recurso</h2>
      <p class="tenue">Links a Google Drive, Tinkercad, documentación, videos extra. Los archivos fijos del curso van en la carpeta <code>archivos/</code> del repositorio (ver README).</p>
      <form id="f-recurso" class="form">
        <div class="fila">
          <label class="ancho">Título<input name="titulo" required></label>
          <label>Módulo<select name="moduloId">${opcionesModulo("", true)}</select></label>
          <label>Tipo<select name="tipo"><option value="link">Link</option><option value="video">Video</option><option value="documento">Documento</option></select></label>
        </div>
        <label>URL<input name="url" type="url" required placeholder="https://"></label>
        <button class="btn" type="submit">Agregar</button>
      </form></section>
    <section class="caja"><h2>Recursos (${recursos.length})</h2>
      ${recursos.map((r) => `<div class="fila-admin"><span><b>${h(r.titulo)}</b><small>${h(nombreModulo(r.moduloId))} · <a href="${h(urlSegura(r.url))}" target="_blank" rel="noopener">${h(r.url)}</a></small></span><button class="btn chico peligro" data-borrar="${h(r.id)}">Borrar</button></div>`).join("") || `<p class="tenue">Sin recursos.</p>`}</section>`;
  $("#f-recurso").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const d = Object.fromEntries(new FormData(ev.target));
    if (!urlSegura(d.url)) return aviso("La URL tiene que empezar con https://", "error");
    try { await api.recursos.crear(d); aviso("Recurso agregado."); recargar(); } catch (e) { aviso(errorTexto(e), "error"); }
  });
  $$("[data-borrar]").forEach((b) => b.addEventListener("click", async () => { if (confirm("¿Borrar este recurso?")) { await api.recursos.borrar(b.dataset.borrar); recargar(); } }));
}

async function adminAvisos(cuerpo) {
  const avisos = await api.avisos.listar();
  cuerpo.innerHTML = `
    <section class="caja"><h2>Nuevo aviso</h2>
      <form id="f-aviso" class="form">
        <label>Título<input name="titulo" required></label>
        <label>Texto<textarea name="texto" rows="3" required></textarea></label>
        <button class="btn" type="submit">Publicar aviso</button>
      </form></section>
    <section class="caja"><h2>Avisos publicados</h2>
      ${avisos.map((a) => `<div class="fila-admin"><span><b>${h(a.titulo)}</b><small>${fechaCorta(a.creado)} · ${h(a.texto)}</small></span><button class="btn chico peligro" data-borrar="${h(a.id)}">Borrar</button></div>`).join("") || `<p class="tenue">Sin avisos.</p>`}</section>`;
  $("#f-aviso").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    try { await api.avisos.crear(Object.fromEntries(new FormData(ev.target))); aviso("Aviso publicado."); recargar(); } catch (e) { aviso(errorTexto(e), "error"); }
  });
  $$("[data-borrar]").forEach((b) => b.addEventListener("click", async () => { if (confirm("¿Borrar este aviso?")) { await api.avisos.borrar(b.dataset.borrar); recargar(); } }));
}

// ---------- arranque ----------
$("#btn-reiniciar-demo")?.addEventListener("click", () => api.reiniciarDemo?.());
window.addEventListener("beforeprint", () => $$("details").forEach((d) => (d.open = true)));
window.addEventListener("hashchange", router);
api.onAuth(async (u) => {
  estado.usuario = u;
  estado.cfgModulos = null;
  estado.listo = true;
  if (u && location.hash.startsWith("#/entrar")) location.hash = "#/";
  else router();
});
