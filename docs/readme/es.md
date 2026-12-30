# DSH Customizer · dsh-customizer

**Un centro de configuración visual para DeepSeek Harness: personalice DSH con un nombre de sistema personalizado, logotipo, acceso a la cuenta y endpoints opcionales de inicio de sesión y sincronización. Admite configuración gestionada por el servidor, configuración manual local, imágenes locales gestionadas y un documento de integración público que los agentes del servidor pueden leer directamente.**

[简体中文](../../README.md) · [繁體中文](zh-Hant.md) · [English](en.md) · [العربية](ar.md) · [Deutsch](de.md) · **Español** · [Français](fr.md) · [हिन्दी](hi.md) · [Bahasa Indonesia](id.md) · [Italiano](it.md) · [日本語](ja.md) · [한국어](ko.md) · [Nederlands](nl.md) · [Polski](pl.md) · [Português](pt.md) · [Русский](ru.md) · [ไทย](th.md) · [Türkçe](tr.md) · [Tiếng Việt](vi.md)

`@laraveladmin/dsh-customizer` · v0.2.5 · DSH `^0.4.0-rc.1` · MIT

## Vista previa

![Applied DSH main interface: custom sidebar brand mark and name, new-session hero mark, and custom hero headline](../images/market/applied.en.webp)

| Chinese UI (light) | Dark theme (English) |
| --- | --- |
| ![Chinese applied interface](../images/market/applied.zh.webp) | ![Dark applied interface](../images/market/applied.dark.en.webp) |

| Plugin settings page (manual setup) | Support dialog |
| --- | --- |
| ![Plugin settings page](../images/market/config.en.webp) | ![Support dialog](../images/market/support.en.webp) |

## Qué resuelve

Cuando una organización despliega DSH, el branding, el acceso de inicio de sesión y los endpoints de sincronización suelen gestionarse desde el servidor de sistema personalizado en lugar de ser introducidos por cada empleado en cada máquina. DSH Customizer añade un centro de configuración en **Plugins → DSH Customizer → Ajustes**. Un administrador de despliegue puede introducir una URL de bootstrap del servidor y previsualizar su configuración, o configurar manualmente la marca y la interfaz cuando no existe servidor. Las dos fuentes son mutuamente excluyentes y nunca se combinan.

## Funciones

- **Configuración gestionada por el servidor**: introduzca la URL de bootstrap completa; el plugin obtiene y valida una respuesta del contrato 1.x, muestra una vista previa y guarda solo tras la confirmación. Los errores muestran el motivo y nunca recurren silenciosamente a la configuración manual.
- **Configuración manual**: nombre de marca, título de página, titular de nueva sesión, logotipo/favicon, modo de interfaz de cuenta (cuenta nativa de DSH o cuenta del sistema personalizado; elegir esta última requiere completar y validar los ajustes de inicio de sesión y sincronización), intervalo de sincronización y endpoints opcionales de OAuth/entitlements. Los ajustes de inicio de sesión pueden quedar vacíos si solo se aplican marca e interfaz.
- **Imágenes locales gestionadas**: logotipos PNG/JPEG/WebP y favicons PNG/ICO/SVG estático. El Host comprueba formato, dimensiones y tamaño, almacena el contenido en el directorio de datos del plugin mediante direccionamiento por contenido y guarda en la configuración solo una referencia `asset:<id>`, nunca la ruta local original.
- **Modo de compatibilidad de icono de la aplicación de escritorio (macOS / Windows / Linux AppImage)**: la página de configuración añade la sección **Icono de la aplicación de escritorio**, que aplica el logotipo de marca activo (cuadrado, ≥512 px recomendado; PNG obligatorio en Windows/Linux) al icono de la aplicación de escritorio local tras cerrar DSH por completo. Admite cancelar un cambio pendiente, revertir en caso de error, **Restaurar icono predeterminado** y un script de recuperación sin conexión si no se puede abrir la página de configuración; macOS cambia temporalmente a firma ad-hoc, Windows modifica los recursos de icono del ejecutable instalado y elimina el certificado Authenticode de la copia modificada, y Linux solo cambia la entrada del lanzador y el icono del usuario actual. Windows/Linux aún no se han verificado de extremo a extremo en equipos reales, así que pruébelos antes de usarlos en producción; una actualización de DSH puede requerir volver a aplicarlo. Consulte [docs/desktop-icon-compat.md](../desktop-icon-compat.md) y [la propuesta de extensión upstream](../upstream-desktop-app-icon-rfc.md).
- **URL pública del documento de integración**: la sección «Documentación de integración con el servidor» muestra una URL de documento publicada públicamente con **Copiar URL de la documentación** y **Abrir documentación**. Un agente del servidor puede leer esa URL para acceder a la guía de integración, al contrato completo y a OpenAPI; la página ya no copia el prompt completo ni rutas relativas de instalación del plugin.
- **Tema y movimiento**: la página usa los tokens de tema de DSH `--dsw-alias-*` y sigue los temas claro y oscuro de DSH. Las pestañas tienen un estado seleccionado claro con una transición deslizante/de fundido que respeta la preferencia del sistema de movimiento reducido.
- **19 idiomas de interfaz**: sigue la configuración regional activa de DSH: `zh`, `zh-Hant`, `en`, `ar`, `de`, `es`, `fr`, `hi`, `id`, `it`, `ja`, `ko`, `nl`, `pl`, `pt`, `ru`, `th`, `tr`, `vi`; el árabe usa diseño RTL.
- **Apoyar el proyecto**: una entrada en el pie de página despliega la versión, la página del proyecto, el paquete npm, el grupo QQ y los códigos QR de donación.
- **Almacenamiento seguro**: la configuración solo se guarda mediante `configEditor` de DSH. Las rutas de la API del Host son solo de bucle local y comprueban el origen de la solicitud.

## Instalación

Tras el lanzamiento, busque `DSH Customizer` o `@laraveladmin/dsh-customizer` en el mercado de plugins de DSH. También puede añadir el archivo `market/index.json` de este repositorio como fuente de índice personalizada y buscar allí.

Pida a un agente que lo instale:

```text
plugin_manager action: install_bundle target: @laraveladmin/dsh-customizer
```

Para un checkout local durante el desarrollo, elija este directorio en **Plugins → Añadir plugin**, o llame a la acción `install_bundle` de `plugin_manager` con la ruta absoluta del directorio. Después, abra **Plugins → DSH Customizer → Ajustes**. Nunca edite a mano el archivo `package.json` ni `cordis.patch.yml` del perfil.

## Uso

1. En **Configuración del servidor**, pegue la URL de bootstrap completa de su servidor de sistema personalizado, haga clic en **Verificar y cargar configuración**, revise la vista previa y, a continuación, haga clic en **Aplicar configuración**.
2. Si no tiene servidor, cambie a **Configuración manual**, introduzca un nombre de marca y guarde. Complete el logotipo, el favicon, el acceso a la cuenta, el intervalo de sincronización y los endpoints de inicio de sesión/sincronización según sea necesario.
3. Para aplicar la marca al icono de la aplicación de escritorio local, haga clic en **Aplicar como icono de escritorio** en la sección **Icono de la aplicación de escritorio** y, a continuación, cierre DSH por completo y vuelva a abrirlo. Puede cancelar antes de cerrar y restaurar el icono predeterminado en cualquier momento.
4. En **Documentación de integración con el servidor**, copie la URL pública del documento y envíela a su agente del servidor. El documento enlaza al contrato completo y a OpenAPI.
5. Para eliminar la configuración, use **Eliminar configuración** en la sección de configuración activa y confirme. La eliminación borra la caché del plugin, las imágenes gestionadas y el estado posterior del plugin sin afectar a las cuentas nativas de DSH.

## Integración con el servidor

Guía pública de integración (disponible tras publicar `@laraveladmin/dsh-customizer@0.2.5`):

`https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.2.5/lib/SERVER_AGENT_GUIDE.md`

La guía contiene enlaces públicos fijados a la versión del contrato completo y de OpenAPI. Las implementaciones del servidor no deben depender de rutas locales dentro del directorio de instalación del plugin; el contrato público y OpenAPI son la única fuente de verdad.

## Alcance actual

Consulta `CHANGELOG.md` en la raíz del repositorio para ver las últimas funciones implementadas, las notas de compatibilidad y el estado de verificación. Las superficies de cuenta se eligen con un único modo de cuenta en lugar de un interruptor independiente de ajustes de cuenta.

## Desarrollo

```bash
pnpm install
pnpm run build       # genera lib/client.js y la guía pública lib/SERVER_AGENT_GUIDE.md
pnpm run check:lines # los archivos de código escritos a mano deben tener ≤ 800 líneas
pnpm test            # ejecutor de pruebas de Node
pnpm run verify      # compilación + comprobación de líneas + pruebas
pnpm run index       # genera market/index.json
pnpm run docs:check  # comprueba las URL públicas de documentación tras publicar
```

Las reglas del proyecto están en [AGENTS.md](../../AGENTS.md), la arquitectura y los hitos en [docs/code-structure.md](../code-structure.md), y los pasos de lanzamiento en [docs/RELEASE.md](../RELEASE.md). El contrato completo del servidor se encuentra en [docs/server-api-contract.md](../server-api-contract.md) y [docs/server-api-openapi.yaml](../server-api-openapi.yaml); la fuente de la guía es [docs/SERVER_AGENT_GUIDE.md](../SERVER_AGENT_GUIDE.md).

## Apoyar el proyecto

Si DSH Customizer le resulta útil, puede invitar al autor a un café. El apoyo es completamente voluntario y nunca afecta a la licencia open source, las funciones ni las actualizaciones.

- Grupo QQ: **391528810**
- [Código QR de Alipay](https://www.laraveladmin.cn/dist/img/alipay.jpg) · [Código QR de WeChat Pay](https://www.laraveladmin.cn/dist/img/wxpay-2026.jpg)
- Entrada en el plugin: **Apoyar el proyecto** en la parte inferior de la página de configuración

## Licencia

MIT © 2026 zhangshiping
