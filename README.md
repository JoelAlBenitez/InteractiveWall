# InteractiveWall

InteractiveWall es una plataforma web para compartir publicaciones y videos cortos con la comunidad del campus. Permite explorar el contenido público sin iniciar sesión y ofrece herramientas de participación para usuarios registrados.

Este proyecto se desarrolló como **proyecto final de la asignatura Programación Web** del Instituto Tecnológico de las Américas (ITLA). La propuesta inicial incluía autenticación, consulta pública de publicaciones, creación de usuarios y publicación de contenido. Para ampliar esa base, se añadieron perfiles, imágenes y Reels, comentarios y respuestas, reacciones, notificaciones y opciones de configuración de cuenta.

## Datos académicos

- **Asignatura:** Programación Web
- **Institución:** Instituto Tecnológico de las Américas (ITLA)
- **Profesor:** Raydelto Hernández Perera
- **Autor:** Joel Alberto Benítez

## Funcionalidades

- Consultar publicaciones públicas sin iniciar sesión.
- Buscar publicaciones y perfiles, y explorar el contenido por tipo: posts o Reels.
- Crear una cuenta con correo electrónico, contraseña, nombre, apellido y username.
- Iniciar sesión y solicitar el restablecimiento de la contraseña.
- Publicar texto e imágenes. Se aceptan JPG/JPEG, PNG, WEBP, AVIF y GIF, con un máximo de 10 imágenes y 5 MB por imagen.
- Publicar Reels con un video MP4, WEBM o MOV.
- Comentar, responder comentarios y reaccionar a publicaciones y comentarios.
- Recibir notificaciones sobre reacciones, comentarios y respuestas.
- Consultar perfiles públicos y administrar el nombre, apellido, foto de perfil y contraseña desde la configuración.

Las imágenes y los videos se cargan en Cloudinary. Firestore conserva las URL de los archivos y los datos de las publicaciones, perfiles e interacciones. Las reglas de Firestore restringen las operaciones según la autenticación, la propiedad del contenido y el formato esperado.

## Tecnologías

- React 19
- Vite 8
- Firebase Authentication
- Cloud Firestore
- Cloudinary
- CSS

## Requisitos

- Node.js **20.19 o superior**, o **22.12 o superior**.
- npm.
- Un proyecto de Firebase con Authentication (correo y contraseña) y Cloud Firestore habilitados.
- Una cuenta de Cloudinary con un preset unsigned para imágenes y otro preset unsigned para videos.
- Firebase CLI para desplegar reglas, índices o el sitio.

## Configuración local

1. Clona el repositorio y entra en la carpeta del proyecto.

   ```bash
   git clone <URL_DEL_REPOSITORIO>
   cd InteractiveWall
   ```

2. Instala las dependencias.

   ```bash
   npm install
   ```

3. Crea un archivo `.env` en la raíz del proyecto y completa la configuración de Firebase y Cloudinary:

   ```dotenv
   VITE_FIREBASE_API_KEY=tu-api-key
   VITE_FIREBASE_AUTH_DOMAIN=tu-proyecto.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=tu-project-id
   VITE_FIREBASE_MESSAGING_SENDER_ID=tu-sender-id
   VITE_FIREBASE_APP_ID=tu-app-id

   VITE_CLOUDINARY_CLOUD_NAME=tu-cloud-name
   VITE_CLOUDINARY_UPLOAD_PRESET=tu-preset-unsigned-de-imagenes
   VITE_CLOUDINARY_VIDEO_PRESET=tu-preset-unsigned-de-videos

   ```

   Los nombres de las variables deben coincidir exactamente. El preset de imágenes se usa con el endpoint de Cloudinary `/image/upload`; el preset de videos se usa con `/video/upload`. Configura los presets como **unsigned** para aceptar cargas desde el navegador y limita en Cloudinary los formatos permitidos según el tipo de preset.

   Las variables `VITE_*` se incorporan al código del cliente. No incluyas en ellas contraseñas, claves privadas ni el API Secret de Cloudinary. El archivo `.env` está excluido del control de versiones.

4. En Firebase, habilita el proveedor **Correo electrónico/contraseña** en Authentication y crea la base de datos de Cloud Firestore. Las reglas y los índices del proyecto están en `src/config/firebase/`.

5. Inicia el servidor de desarrollo:

   ```bash
   npm run dev
   ```

   Vite mostrará la dirección local para abrir la aplicación en el navegador.

## Uso del sistema

### Explorar el muro

La página principal muestra contenido público. No hace falta registrarse para consultar publicaciones, buscar contenido o abrir perfiles. Usa los filtros **Posts** y **Reels** para cambiar el tipo de contenido y los controles del muro para avanzar entre publicaciones.

### Crear una cuenta e iniciar sesión

Abre **Crear cuenta** y completa correo, contraseña, username, nombre y apellido. El username debe tener entre 3 y 24 caracteres y admite letras minúsculas, números, puntos y guiones bajos. Después de registrarte, inicia sesión para publicar o participar.

La aplicación también ofrece recuperación de contraseña por correo electrónico.

### Publicar

Con la sesión iniciada, usa el botón **＋** para abrir el formulario. Selecciona **Post** para publicar texto y hasta 10 imágenes, o **Reel** para publicar un video. Las imágenes deben pesar como máximo 5 MB cada una. Las cargas multimedia se almacenan en Cloudinary; en Firestore se guarda la URL correspondiente junto con los datos del autor y la publicación.

### Interactuar y administrar el perfil

Desde una publicación puedes reaccionar con “Me gusta” o “No me gusta”, abrir la conversación, comentar y responder comentarios. Las interacciones pueden generar notificaciones para el autor.

Los perfiles públicos muestran los datos y publicaciones de cada usuario. En **Configuración** puedes actualizar tu nombre, apellido, foto de perfil y contraseña.

## Rutas principales

- `/` — muro público.
- `/login` — inicio de sesión.
- `/register` — registro.
- `/forgot-password` — recuperación de contraseña.
- `/profile/:username` — perfil público.
- `/settings` — configuración de la cuenta (requiere iniciar sesión).

## Comandos disponibles

```bash
npm run dev                       # Servidor de desarrollo
npm run build                     # Compilación de producción
npm run preview                   # Vista previa de la compilación
npm run lint                      # Revisión estática con Oxlint
npm run firebase:deploy:firestore # Despliega reglas e índices de Firestore
npm run firebase:deploy:hosting   # Compila y despliega el sitio
npm run firebase:deploy:spark     # Compila y despliega Firestore y Hosting
```

Para desplegar, autentícate primero con Firebase CLI y verifica que el proyecto activo sea el correcto. El comando `firebase:deploy:spark` no configura Cloudinary: los presets y el Cloud Name deben existir previamente en `.env` y en la cuenta de Cloudinary.

## Estructura del proyecto

```text
src/
├── app/          # Navegación y selección de páginas
├── components/   # Interfaz del muro, publicaciones y diálogos
├── config/       # Inicialización de Firebase, reglas e índices
├── contexts/     # Estado de autenticación
├── hooks/        # Suscripciones y paginación de contenido
├── pages/        # Muro, perfil y configuración
├── services/     # Autenticación, publicaciones, multimedia e interacciones
└── style/        # Estilos de la aplicación
functions/        # Funciones de Firebase del proyecto
```

## Evidencias de funcionamiento

Las siguientes capturas, guardadas en `photos/`, muestran las principales pantallas y flujos de la aplicación.

| Pantalla o flujo | Evidencia |
|---|---|
| Muro principal | ![Panel principal de InteractiveWall](photos/Dashboard.png) |
| Inicio de sesión | ![Formulario de inicio de sesión](photos/Login.png) |
| Acceso completado | ![Evidencia de inicio de sesión exitoso](photos/LoginSuccess.png) |
| Registro de usuario | ![Formulario de registro](photos/SingUp.png) |
| Publicaciones | ![Publicación en el muro](photos/PostPublication.png) |
| Publicaciones adicionales | ![Otra vista de publicación](photos/PostPublication2.png) |
| Creación de Reel | ![Formulario o flujo de publicación de Reel](photos/PostReel.png) |
| Reel publicado | ![Vista de Reel publicado](photos/PostReel2.png) |
| Notificaciones | ![Panel de notificaciones](photos/notifications.png) |
| Configuración de cuenta | ![Configuración del perfil](photos/setting2.png) |

## Alcance académico

InteractiveWall demuestra la integración de una interfaz React con servicios gestionados, autenticación, persistencia de datos, reglas de acceso, carga de archivos y actualizaciones en tiempo real. El proyecto parte de los requisitos de Programación Web y los amplía con funciones sociales para representar una experiencia más completa de comunidad universitaria.
