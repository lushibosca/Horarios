# Horarios

## ✨ Características

* **Registro de jornadas:** Carga de jornadas laborales y días especiales (feriados, vacaciones, licencias).
* **Configuración de objetivos:** Definición de horas diarias objetivo (global o individual) y días laborales por semana.
* **Control en tiempo real:** Visualización del tiempo transcurrido, tiempo restante y saldo semanal.
* **Métricas y estadísticas:** Análisis detallado semanal, mensual y anual en base a los registros.
* **Informes detallados:** Generación de reportes mensuales y anuales.
* **Historial y vistas:** Consulta de registros históricos mediante lista o vista de calendario.
* **Múltiples perfiles:** Gestión de distintos perfiles (personales o laborales).
* **Copias de seguridad:** Creación de backups locales y sincronización en la nube mediante GitHub Gist, con cifrado opcional mediante una frase (AES-GCM, PBKDF2) que se puede generar al azar.

## 🚀 Servidor local

Para iniciar el servidor local de desarrollo:

* **Linux / macOS:**
  ```bash
  ./iniciar.sh [puerto] [interfaz]
  ```
* **Windows:**
  Doble clic en `iniciar.bat`, o desde la terminal (CMD / PowerShell):
  ```cmd
  iniciar.bat [puerto] [interfaz]
  ```
  También puedes usar el script de PowerShell:
  ```powershell
  .\iniciar.ps1 [-Port puerto] [-Bind interfaz]
  ```
  *(Por defecto utiliza el puerto 8001 y la interfaz 127.0.0.1. Para escuchar en todas las interfaces usa `0.0.0.0`)*

## 🧪 Desarrollo

```bash
npm ci               # instala TypeScript (solo para chequear tipos, no hay build)
npm test             # tests nativos de Node (dominio, arquitectura, html seguro)
npm run typecheck    # tsc --checkJs sobre src/ (JSDoc, sin transpilar nada)
```

El código se sirve tal cual: `tsc` solo valida los tipos escritos como JSDoc (`/** @type {...} */`).

### Publicar una versión

```bash
npm run release   # sube APP_VERSION y CACHE_NAME (sw.js) a la fecha/hora actual
npm test          # valida que coincidan y que sw.js liste todos los módulos
```

`release` edita `APP_VERSION` (`src/core/constantes.js`, visible en el título de Ajustes) y `CACHE_NAME` (`sw.js`).
Luego hacé commit y push. Sin cambiar `CACHE_NAME`, los usuarios con la PWA instalada siguen viendo la versión cacheada.
Detalle en [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md#versionado-y-releases).

## 🔌 Licencia y servicios propios

El código es libre bajo [licencia MIT](LICENSE). Los **servicios** que usa esta instalación no lo son: el Worker `horarios-push` (en Cloudflare)
y el proyecto de Google Cloud son de uso exclusivo de esta app, y solo aceptan pedidos desde sus dominios. Si hacés un fork y lo publicás en
otro lado, desplegá los tuyos.

**Qué cambiar:**

| Dónde | Qué |
| :--- | :--- |
| [`src/core/servicios.js`](src/core/servicios.js) | La URL de tu Worker (producción y pruebas), su clave compartida (`APP_SECRET`), la clave pública VAPID de los avisos y el ID de tu cliente de Google. Es el único lugar del código con datos de la cuenta (un test lo verifica). |
| `index.html` | El `connect-src` del CSP: los dominios de tus Workers (un test verifica que coincidan con `servicios.js`). |
| `privacidad.html` | El correo de contacto y lo que corresponda a tu instalación. |

**Tu Worker** tiene que atender, por `POST` y con la cabecera `X-App-Secret`, estas rutas (y aceptar solo tus dominios como origen):

* `/api/schedule` y `/api/cancel`: los avisos de fin de jornada (Web Push con tus claves VAPID).
* `/api/hola`: la métrica de uso anónima (opcional).
* `/api/oauth/google/exchange`, `/refresh` y `/revoke`: la conexión con Google Drive. Guarda el secreto de tu cliente de Google y solo acepta
  las URIs de retorno que registraste.

**Tu proyecto de Google Cloud:** un cliente OAuth "Aplicación web" con el permiso `drive.file` y la URI de retorno
`https://<tu-dominio>/<ruta-de-la-app>/oauth-callback.html`, y la pantalla de consentimiento con tu página principal y tu política de privacidad.

**Sin servicios propios** la app funciona igual: los registros quedan en el dispositivo, el respaldo en archivo y en GitHub Gist (cada persona
usa su propio token) no dependen de nada tuyo. Lo que no anda son los avisos de fin de jornada y Google Drive; con el ID de Google vacío en
`servicios.js`, Drive aparece como no disponible.

## 📚 Documentación

* [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md): capas, catálogo de módulos, cómo hablan los servicios con la UI, HTML seguro, versionado y releases.
