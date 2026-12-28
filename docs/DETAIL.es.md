# DSH Customizer

[简体中文](DETAIL.md) · [繁體中文](DETAIL.zh-Hant.md) · [English](DETAIL.en.md) · [العربية](DETAIL.ar.md) · [Deutsch](DETAIL.de.md) · **Español** · [Français](DETAIL.fr.md) · [हिन्दी](DETAIL.hi.md) · [Bahasa Indonesia](DETAIL.id.md) · [Italiano](DETAIL.it.md) · [日本語](DETAIL.ja.md) · [한국어](DETAIL.ko.md) · [Nederlands](DETAIL.nl.md) · [Polski](DETAIL.pl.md) · [Português](DETAIL.pt.md) · [Русский](DETAIL.ru.md) · [ไทย](DETAIL.th.md) · [Türkçe](DETAIL.tr.md) · [Tiếng Việt](DETAIL.vi.md)

![Applied DSH main interface: custom sidebar brand mark and name, new-session hero mark, and custom hero headline](images/market/applied.en.webp)

| Chinese UI (light) | Dark theme (English) |
| --- | --- |
| ![Chinese applied interface](images/market/applied.zh.webp) | ![Dark applied interface](images/market/applied.dark.en.webp) |

| Plugin settings page (manual setup) | Support dialog |
| --- | --- |
| ![Plugin settings page](images/market/config.en.webp) | ![Support dialog](images/market/support.en.webp) |

Personalice DeepSeek Harness con la marca de CRM y la configuración de despliegue: gestione la configuración del servidor o la configuración manual local desde la página de ajustes del plugin y entregue la URL de un documento de integración público directamente a un agente del servidor.

## Funciones

- **Centro de configuración**: una página alterna entre **Configuración del servidor** y **Configuración manual**, con un estado seleccionado claro, un marcador deslizante y una transición de fundido del contenido.
- **Configuración del servidor**: introduzca la URL de bootstrap completa, valídela y previsualícela, y luego aplíquela. Los errores usan códigos de error localizados estables.
- **Configuración manual**: nombre de marca, título de página, logotipo/favicon, acceso a la cuenta, visibilidad de los ajustes de cuenta oficiales, intervalo de sincronización, texto de inicio de sesión y endpoints de OAuth/sincronización. Los nombres de usuario, las contraseñas y los tokens de modelo/MCP nunca se introducen aquí.
- **Imágenes locales**: el Host valida logotipos PNG/JPEG/WebP y favicons PNG/ICO/SVG estático, los almacena mediante direccionamiento por contenido en el directorio de datos del plugin, y la configuración solo conserva referencias gestionadas o URL HTTPS.
- **Documentación pública de integración**: una URL pública de «Documentación de integración con el servidor» con acciones de copiar y abrir. Ese documento enlaza al contrato completo y a OpenAPI; la página no copia el cuerpo del prompt ni rutas relativas locales.
- **Tema, idioma y movimiento**: sigue el tema y la configuración regional de DSH, admite 19 idiomas (incluido árabe RTL) y la preferencia de movimiento reducido.
- **Apoyar el proyecto**: una entrada en el pie de página muestra la versión, la página del proyecto, el paquete npm, el grupo QQ y los códigos QR de donación.

## Dos fuentes de configuración

- **Configuración del servidor** se aplica cuando `serviceUrl` no está vacío. El plugin valida la versión del contrato de bootstrap, los campos, los orígenes de URL y la lista de endpoints permitidos, y muestra un resumen antes de escribir la configuración.
- **Configuración manual** se aplica cuando `serviceUrl` está vacío. La marca y los ajustes de interfaz pueden guardarse por separado; el inicio de sesión solo se habilita cuando están presentes todos los endpoints de inicio de sesión y sincronización.
- Las fuentes nunca se combinan. Cambiar de fuente borra la caché anterior, las imágenes gestionadas o el estado de sesión anterior; el guardado se realiza mediante `configEditor` de DSH.

## Recursos para el desarrollo del servidor

La sección «Documentación de integración con el servidor» muestra una URL de guía pública versionada. Cópiela en un agente del servidor; no envíe rutas dentro del directorio de instalación del plugin. La guía apunta a los documentos de contrato y OpenAPI de la misma versión de lanzamiento.

## Idioma y tema

Locales admitidos: `zh`, `zh-Hant`, `en`, `ar`, `de`, `es`, `fr`, `hi`, `id`, `it`, `ja`, `ko`, `nl`, `pl`, `pt`, `ru`, `th`, `tr`, `vi`. Algunos locales están integrados en DSH y el resto los proporcionan los paquetes de idioma de DSH; el plugin registra todos los diccionarios. No tiene su propio selector de tema ni de idioma.

## Alcance actual (0.1.x)

Esta versión implementa el centro de configuración, la validación y vista previa del bootstrap del servidor, la configuración manual, las imágenes locales, la URL pública de la documentación, la entrada de soporte y la interfaz en 19 idiomas. **Aún no implementado**: inicio de sesión OAuth + PKCE y credenciales, sincronización de entitlements, enrutamiento de modelos, montaje de MCP, entrega de skills, aplicación de la visibilidad de la interfaz de cuenta. Las versiones posteriores consumirán la misma configuración para esas capacidades. La marca de la interfaz principal de DSH ya se aplica: el logotipo y el nombre de la barra lateral y el símbolo de la pantalla de nueva sesión siguen la configuración activa; al eliminar la configuración se restaura la marca oficial de DSH.

## Datos y permisos

- La configuración reside en el perfil actual de DSH y se escribe mediante `configEditor`.
- Las imágenes locales y la caché de bootstrap viven en el directorio de datos del plugin y se sirven a través de rutas locales autenticadas con protección de solicitudes Host/Origin.
- Esta versión no solicita ni almacena tokens de empleados ni credenciales de modelo/MCP.

## Licencia

MIT
