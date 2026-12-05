// Elige la capa de datos: Firebase si está configurado, o el modo demo.
import { FIREBASE_CONFIG } from "./config.js?v=2";

const forzarDemo = new URLSearchParams(location.search).has("demo");
const configurado = !!FIREBASE_CONFIG.apiKey && !!FIREBASE_CONFIG.projectId;

export const api = (configurado && !forzarDemo)
  ? (await import("./api-firebase.js?v=2")).api
  : (await import("./api-demo.js?v=2")).api;
