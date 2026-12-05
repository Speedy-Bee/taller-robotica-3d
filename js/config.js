// ============================================================
//  CONFIGURACIÓN DEL SITIO — es el único archivo que hay que editar
// ============================================================

// 1) Pegá acá la configuración de tu app web de Firebase
//    (Consola de Firebase > Configuración del proyecto > Tus apps > SDK setup and configuration).
//    Estos datos son públicos por diseño: la seguridad la dan las reglas de Firestore.
//    Mientras apiKey esté vacío, el sitio funciona en MODO DEMO (datos de prueba guardados en tu navegador).
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBKFmSKg_CSlQIf7N1CHeFQhpuxkkAlIXk",
  authDomain: "taller-robotica-3d.firebaseapp.com",
  projectId: "taller-robotica-3d",
  storageBucket: "taller-robotica-3d.firebasestorage.app",
  messagingSenderId: "981885755340",
  appId: "1:981885755340:web:d9f1f96a01839f40634769",
};

// 2) Email(s) de administración. Tienen que coincidir con los de firestore.rules.
export const ADMIN_EMAILS = ["marceloinformatica12@gmail.com", "marceloinformatica@gmail.com", "paolacabral.8292@gmail.com"];

// 3) Subida de archivos en las entregas. Requiere Firebase Storage, que exige el plan Blaze.
//    Dejalo en false si usás el plan gratuito: las entregas se hacen con link y texto.
export const USAR_STORAGE = false;

// 4) Repositorio de GitHub donde están los archivos del curso (para los links de descarga).
//    Si el sitio se publica en el mismo repositorio, no hace falta tocarlo.
export const CARPETA_ARCHIVOS = "archivos/";
