// Animaciones con GSAP (ScrollTrigger, SplitText, ScrambleText).
// Si GSAP no carga o la persona prefiere menos movimiento, el sitio se ve completo y sin animar.

const g = window.gsap;
const reducido = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const activo = !!g && !reducido;
let ctx = null;

if (activo) {
  const plugins = [window.ScrollTrigger, window.SplitText, window.ScrambleTextPlugin].filter(Boolean);
  g.registerPlugin(...plugins);
}

// La barra superior toma fondo al bajar, y se vuelve oscura sobre las secciones negras.
const barra = document.getElementById("barra-top");
const alScroll = () => barra?.classList.toggle("con-fondo", window.scrollY > 10);
window.addEventListener("scroll", alScroll, { passive: true });

function separarPalabras(el) {
  if (el.dataset.separado) return [...el.querySelectorAll(".palabra")];
  el.innerHTML = el.textContent.trim().split(/\s+/).map((w) => `<span class="palabra">${w}</span>`).join(" ");
  el.dataset.separado = "1";
  return [...el.querySelectorAll(".palabra")];
}

function formatear(n, decimales) {
  return n.toLocaleString("es-AR", { minimumFractionDigits: decimales, maximumFractionDigits: decimales });
}

function marquesina(pista) {
  const original = [...pista.children];
  original.forEach((n) => { const c = n.cloneNode(true); c.setAttribute("aria-hidden", "true"); c.tabIndex = -1; pista.appendChild(c); });
  const tl = g.to(pista, { xPercent: -50, duration: original.length * 7, ease: "none", repeat: -1 });
  pista.addEventListener("mouseenter", () => g.to(tl, { timeScale: 0.15, duration: 0.6 }));
  pista.addEventListener("mouseleave", () => g.to(tl, { timeScale: 1, duration: 0.6 }));
  // El scroll acelera la marquesina, como un empujón.
  if (window.ScrollTrigger) {
    window.ScrollTrigger.create({
      trigger: pista, start: "top bottom", end: "bottom top",
      onUpdate: (self) => {
        const v = Math.min(Math.abs(self.getVelocity()) / 300, 6);
        g.to(tl, { timeScale: 1 + v, duration: 0.2, overwrite: true, onComplete: () => g.to(tl, { timeScale: 1, duration: 1 }) });
      },
    });
  }
}

function scrambleBotones(raiz) {
  if (!window.ScrambleTextPlugin) return;
  raiz.querySelectorAll(".btn:not(.google):not([data-sin-scramble])").forEach((b) => {
    if (b.children.length || b.dataset.scr) return;
    b.dataset.scr = "1";
    const texto = b.textContent;
    b.addEventListener("mouseenter", () => g.to(b, { duration: 0.5, scrambleText: { text: texto, chars: "upperCase", speed: 0.6 } }));
  });
}

export function animar() {
  ctx?.revert();
  alScroll();
  if (!activo) return;
  const ST = window.ScrollTrigger;
  const ST_on = (trigger, start = "top 88%") => (ST ? { scrollTrigger: { trigger, start } } : {});

  ctx = g.context(() => {
    // Entrada suave de la vista
    g.from("#vista", { opacity: 0, duration: 0.5, ease: "power2.out" });

    // Títulos: las palabras suben desde una máscara
    document.querySelectorAll("[data-split]").forEach((el) => {
      if (!window.SplitText) return;
      const split = window.SplitText.create(el, { type: "lines,words", mask: "lines" });
      g.from(split.words, { yPercent: 115, duration: 1.1, ease: "expo.out", stagger: 0.045, ...ST_on(el, "top 92%") });
    });

    // Aparición al entrar en pantalla
    document.querySelectorAll("[data-reveal]").forEach((el) => {
      g.from(el, { y: 34, opacity: 0, duration: 1, ease: "power3.out", ...ST_on(el, "top 92%") });
    });

    // Grupos que aparecen en cascada
    document.querySelectorAll("[data-cascada]").forEach((grupo) => {
      g.from(grupo.children, { y: 70, opacity: 0, rotation: (i) => (i % 2 ? 2 : -2), duration: 1.1, ease: "expo.out", stagger: 0.1, ...ST_on(grupo, "top 85%") });
    });

    // Párrafo que se ilumina palabra por palabra al hacer scroll
    document.querySelectorAll(".texto-scrub").forEach((el) => {
      const palabras = separarPalabras(el);
      if (ST) g.to(palabras, { opacity: 1, stagger: 0.1, ease: "none", scrollTrigger: { trigger: el, start: "top 82%", end: "bottom 50%", scrub: true } });
      else g.set(palabras, { opacity: 1 });
    });

    // Cifras que cuentan hacia arriba
    document.querySelectorAll("[data-count]").forEach((el) => {
      const fin = parseFloat(el.dataset.count.replace(",", "."));
      const dec = (el.dataset.count.split(/[.,]/)[1] || "").length;
      const obj = { v: 0 };
      el.textContent = formatear(0, dec);
      g.to(obj, { v: fin, duration: 1.8, ease: "power3.out", onUpdate: () => (el.textContent = formatear(obj.v, dec)), ...ST_on(el, "top 92%") });
    });

    // Texto circular que gira
    document.querySelectorAll(".circulo").forEach((svg, i) => {
      g.to(svg, { rotation: i % 2 ? -360 : 360, duration: 28, ease: "none", repeat: -1, transformOrigin: "50% 50%" });
    });

    // Abeja flotando
    document.querySelectorAll("[data-flotar]").forEach((el) => {
      g.to(el, { y: -10, rotation: 4, duration: 1.8, ease: "sine.inOut", yoyo: true, repeat: -1 });
    });

    // Marquesina infinita
    document.querySelectorAll(".marquesina-pista").forEach(marquesina);

    // Cajas y tarjetas de las páginas internas
    if (ST) {
      const items = document.querySelectorAll("#vista .caja, #vista .tarjeta, #vista .paso");
      if (items.length) {
        g.set(items, { y: 30, opacity: 0 });
        ST.batch(items, { start: "top 94%", onEnter: (b) => g.to(b, { y: 0, opacity: 1, duration: 0.8, ease: "power3.out", stagger: 0.07, overwrite: true }) });
      }
    }

    // Botones: el texto se "mezcla" al pasar el mouse
    scrambleBotones(document);

    // Barra oscura sobre secciones negras
    if (ST) {
      document.querySelectorAll(".oscura").forEach((sec) => {
        ST.create({ trigger: sec, start: "top 40px", end: "bottom 40px", toggleClass: { targets: document.body, className: "oscuro" } });
      });
      ST.create({ trigger: ".pie-pagina", start: "top 40px", end: "bottom top", toggleClass: { targets: document.body, className: "oscuro" } });
    }
  });

  if (ST) requestAnimationFrame(() => ST.refresh());
}
