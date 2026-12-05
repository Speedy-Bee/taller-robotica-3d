# Club de Verano Tech SpeedyBee

Sitio del taller **Diseño e impresión 3D, Robótica y MicroApps con Claude**.

Web del curso con plan completo, login de estudiantes, panel de administración, módulos con video tutorial, repositorio de archivos y tareas con entregas y devoluciones.

- **Hosting:** GitHub Pages (gratis).
- **Login y datos:** Firebase Authentication + Cloud Firestore (plan gratuito Spark).
- **Sin instalación ni compilación:** HTML, CSS y JavaScript puros.

Mientras no configures Firebase, el sitio funciona en **modo demo** con datos de prueba guardados en tu navegador: podés entrar como estudiante o como admin y probar todo. También podés forzar el modo demo agregando `?demo` a la dirección.

---

## Qué tiene

| Sección | Quién la ve | Qué hace |
|---|---|---|
| Inicio | Todos | Presentación, recorrido del taller; con sesión iniciada, avisos y tareas pendientes |
| Plan del curso | Todos | Plan completo: datos, objetivos, cronograma, planes de clase, rúbrica, protocolo BLE, seguridad. Se puede imprimir o guardar en PDF |
| Módulos | Estudiantes aprobados | Un módulo por clase con video(s), objetivos, agenda, archivos y tarea. Se habilitan cuando el admin los publica |
| Archivos | Estudiantes aprobados | Repositorio de archivos del curso y links, por módulo |
| Tareas | Estudiantes aprobados | Consignas con fecha; se entrega con texto y/o link; se ve la nota y la devolución |
| Admin | Solo vos | Entregas (corregir, poner nota, pedir que rehagan), tareas, aprobación de estudiantes, módulos y videos, recursos, avisos |

**Roles:** quien se registra queda *pendiente* hasta que lo aprobás en *Admin › Estudiantes*. El admin se define por email en `js/config.js` y en `firestore.rules`.

---

## Puesta en marcha (unos 20 minutos)

### 1. Publicar en GitHub Pages
1. Subí estos archivos a un repositorio (por ejemplo `taller-robotica-3d`).
2. En el repositorio: *Settings › Pages › Build and deployment › Source: Deploy from a branch*, rama `main`, carpeta `/ (root)`. Guardar.
3. En uno o dos minutos el sitio queda en `https://TU-USUARIO.github.io/taller-robotica-3d/` (en modo demo).

### 2. Crear el proyecto de Firebase
1. Entrá a https://console.firebase.google.com y creá un proyecto (Google Analytics no hace falta). El plan gratuito **Spark** alcanza.
2. En *Configuración del proyecto › Tus apps*, agregá una app **Web** (`</>`). No hace falta Firebase Hosting.
3. Copiá el objeto `firebaseConfig` y pegalo en **`js/config.js`**, en `FIREBASE_CONFIG`.

### 3. Activar el login
1. *Authentication › Comenzar › Método de acceso*: habilitá **Correo electrónico/contraseña** y **Google**.
2. *Authentication › Configuración › Dominios autorizados*: agregá `TU-USUARIO.github.io` (sin `https://` ni la carpeta).

### 4. Crear la base de datos y las reglas
1. *Firestore Database › Crear base de datos*, en **modo de producción**. Ubicación sugerida: `southamerica-east1 (São Paulo)`.
2. Abrí la pestaña **Reglas**, borrá todo, pegá el contenido de **`firestore.rules`** y reemplazá `tu_email@gmail.com` por tu email **en minúsculas**. *Publicar*.

### 5. Definir el admin
En **`js/config.js`**, poné tu email en `ADMIN_EMAILS` (el mismo que en las reglas). Subí los cambios a GitHub.

> Entrá como admin con **Continuar con Google**: las reglas exigen un email verificado, y Google siempre lo verifica.

### 6. Primeros pasos como admin
1. *Admin › Tareas › Crear las 6 tareas del plan* (después las ajustás).
2. *Admin › Módulos y videos*: marcá *Visible para estudiantes* en los módulos que quieras habilitar y pegá los links de los videos.
3. *Admin › Avisos*: publicá la bienvenida.
4. Pasales el link a los estudiantes. Cuando se registren, aprobalos en *Admin › Estudiantes*.

---

## Tareas de mantenimiento

**Agregar un video:** subilo a YouTube como *No listado* (o a Google Drive con acceso «cualquiera con el link») y pegá el link en *Admin › Módulos y videos*.

**Agregar un archivo al repositorio:** copialo en `archivos/clase-N/` y agregá su ruta en la lista `archivos` del módulo, en `js/curso.js`. Para links externos (Drive, Tinkercad, documentación) usá *Admin › Recursos*, sin tocar código.

**Cambiar textos, fechas o la agenda:** todo el contenido del plan está en `js/curso.js`.

**Después de cambiar un archivo `.js` o `.css`:** subí en 1 el número `?v=` de todos los `import` de `js/` y de `index.html` (por ejemplo de `?v=2` a `?v=3`). Así los navegadores no usan la versión vieja guardada en caché.

**Ver el sitio en modo demo** (por ejemplo, para mostrarlo): agregá `?demo` a la dirección.

---

## Seguridad y privacidad

- Los datos de `firebaseConfig` son públicos por diseño; lo que protege la información son las reglas de `firestore.rules`.
- Cada estudiante solo puede leer y escribir **sus** entregas, no puede cambiarse el rol y no puede tocar notas ni devoluciones.
- Las tareas en borrador no se pueden leer desde una cuenta de estudiante.
- Los archivos de la carpeta `archivos/` y el texto del plan están en un repositorio público: no pongas ahí nada privado. Lo privado (avisos, links de recursos y videos, tareas y entregas) vive en Firestore, protegido por las reglas.

---

## Opcional: subir archivos en las entregas

Firebase Storage exige el plan **Blaze** (pago por uso, con una franja sin costo). Si lo activás:
1. Creá el bucket en *Storage* y pegá el contenido de `storage.rules` (con tu email).
2. En `js/config.js` poné `USAR_STORAGE = true`.

Aparece un campo «Archivo» en cada entrega (hasta 20 MB).

---

## Estructura

```
index.html            Página única
css/estilos.css       Estilos
js/config.js          ← configuración (Firebase, admin)
js/curso.js           ← contenido del curso (plan, módulos, archivos)
js/app.js             Vistas y navegación
js/api-firebase.js    Datos con Firebase
js/api-demo.js        Datos de prueba (modo demo)
firestore.rules       Reglas de seguridad de Firestore
storage.rules         Reglas de Storage (opcional)
archivos/             Repositorio de archivos del curso
```
