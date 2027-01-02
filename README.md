# Hermes

Organización para equipos: tareas, chat, notas en vivo, reuniones, calendario, Gantt y estadísticas. Hermana de [Aeronym](https://manu-alz.github.io/Aeronym/), pero independiente.

HTML, CSS y JavaScript sin instalación ni compilación. Se sube tal cual a GitHub Pages. Para probarlo en la computadora hace falta un servidor local que acepte direcciones sin `.html`: los enlaces van a `app/` y a `guia`. Las cuentas y los equipos usan Supabase.

| Archivo | Qué es |
|---|---|
| `index.html`, `page.css`, `page.js` | La página debajo de la portada: las cinco vistas, el ejemplo de atraso, el mensaje que se vuelve tarea, los precios y las preguntas (se abren de a una, con movimiento) |
| `beam.js` | El rayo, dibujado con WebGL. Lo usan la portada, el ejemplo de atraso y la entrada de la app |
| `reel.js`, `video/` | El video de la página: dos tamaños (`hermes-1080.mp4` y `hermes-720.mp4` para el celular), la tapa (un cuadro del segundo 14,95) y los subtítulos en español (`hermes.es.vtt`). Arranca solo y sin sonido al llegar a él; tocarlo le pone el volumen. Para cambiarlo, reemplazá los archivos con los mismos nombres y revisá los tiempos de los subtítulos y la duración en `index.html` |
| `hero.js` | La portada (la "Línea de tiempo" de ideas): carga, tablero animado y el paso a las cinco vistas al bajar, con el panel y sus tarjetas transformándose. `LEAD` y `SPAN` son cuánto scroll dura cada parte |
| `foot.js` | El pie: una lámina plana en píxeles con tramado, del estilo de Aeronym. `ink` son los seis tonos |
| `guia.html`, `shared/guide.js`, `shared/guide.css` | La guía de uso. El texto está una sola vez, en `guia.html`: la app lo pide y lo muestra en su ventana |
| `terminos.html`, `privacidad.html` | Términos y privacidad, en los dos idiomas. El mail de contacto va en `CONTACT`, en `shared/plans.js`: mientras esté vacío, la página publicada no los enlaza |
| `shared/store.js` | Datos, fechas, plan automático, corrimiento de fechas y guardado |
| `shared/plans.js` | Nombres y precios de los planes, y si ya se cobra (`on`) |
| `app/plan.js` | La suscripción en la app: elegir plan, cancelar, avisos y qué pasa cuando termina |
| `shared/base.css`, `shared/logo.js` | Colores, materiales (`--glass`, `--card`, `--edge`), luz sobre los paneles (`--rim`, `--spill`), botones y logo |
| `app/` | La app: un archivo por vista (`today` es Mi día, `board`, `calendar`, `gantt`, `stats`, `activity`), más `dialogs`, `ui` y `main` |
| `app/list.js` | El tablero en forma de lista, con los cambios en grupo |
| `app/recap.js` | El resumen de la semana: se arma con las tareas, se retoca y se copia, se comparte o se manda al chat |
| `app/find.js` | El buscador (`Ctrl+K`), los ajustes, el archivo de proyectos, la copia de un proyecto y las fechas para el calendario |
| `app/more.css` | Estilos de todo lo anterior |
| `app/cols.js` | Las columnas del tablero que arma cada equipo |
| `app/start.js` | Los primeros pasos de quien recién entra |
| `shared/faults.js`, `app/faults.js` | El aviso de errores: lo que se manda, y la lista para quien está a cargo |
| `404.html`, `404.css`, `404.js` | Lo que se ve en una dirección que no existe. GitHub Pages la usa sola |
| `app/share.js` | El enlace para clientes y la conexión con el calendario de cada persona |
| `app/bring.js` | Traer tareas de Trello, Excel, CSV o celdas pegadas. Lee todo en el navegador: el archivo no se manda a ningún lado |
| `app/time.js` | Las horas: el reloj, lo anotado a mano y las sumas |
| `app/extra.css` | Estilos de los archivos en las tareas, el enlace para clientes, las plantillas propias, traer tareas, las horas y el botón de Google |
| `ver.html`, `ver.css`, `ver.js` | Lo que ve un cliente con el enlace de un proyecto (`ver#clave`). No pide cuenta ni carga la app |
| `app/chat.js`, `app/chat.css` | El chat: todo el equipo, uno por proyecto y de a dos. `Api` es lo único que habla con la base para chat y notas |
| `app/files.js`, `app/files.css` | Los archivos del chat y de las tareas: elegir, arrastrar o pegar, subir, ver y encontrar. `Api` suma acá lo que habla con Storage |
| `app/notes.js`, `app/notes.css` | Las notas en vivo. El editor es Quill, que se baja al abrir la primera nota |
| `app/meet.js`, `app/meet.css` | Reuniones, ausencias, estado de cada persona y la vista Equipo |
| `app/demo.js` | La prueba sin cuenta (`app/#probar`): la app de verdad con un equipo de ejemplo que vive en la memoria. Cambia `Api` por una de mentira y mueve a los compañeros |
| `app/task.js`, `app/task.css` | La ficha de una tarea, con su propio calendario para las fechas |
| `app/bin.js` | La Papelera: lo borrado en los últimos 30 días, notas incluidas |
| `app/account.js` | El equipo por dentro: qué puede hacer cada persona, los dos enlaces para invitar, pasar el equipo y borrar la cuenta |
| `app/push.js`, `app/sw.js` | Los avisos con Hermes cerrado, y qué se abre al tocarlos. `sw.js` no guarda páginas ni datos |
| `app/app.webmanifest`, `app/icons/` | Lo que hace falta para instalar Hermes como una app |
| `app/cloud.js` | La entrada (`gate`), cuentas, equipos, invitaciones y cambios en vivo |
| `supabase/01_equipos.sql` | Tablas y permisos, tal como están en el proyecto `hermes` de Supabase |
| `supabase/03_chat_y_notas.sql` | Mensajes, lecturas, notas y sus versiones, con sus permisos |
| `supabase/02_suscripcion.sql` | Quién tiene la suscripción al día. Sin suscripción, el equipo puede ver y bajar, pero no cambiar |
| `supabase/04_archivos.sql` | El lugar privado para los archivos del chat, sus permisos y sus topes |
| `supabase/05_permisos_papelera_cuenta.sql` | Roles, papelera, pasar el equipo y borrar la cuenta |
| `supabase/06_avisos.sql` | A quién avisarle y de qué, y la limpieza de todos los días |
| `supabase/08_columnas_varias_personas_errores.sql` | Las columnas propias, varias personas por tarea y el aviso de errores |
| `supabase/07_vencimientos_clientes_horas.sql` | El aviso de lo que vence, los enlaces para clientes, las direcciones de calendario, las horas, las plantillas propias y los archivos de las tareas |
| `supabase/functions/calendario/` | Arma el calendario (`.ics`) que leen Google, Apple y Outlook. `verify_jwt` apagado porque esos programas no pueden mandar una sesión: lo que protege es la clave de la dirección |
| `supabase/functions/avisos/` | Cifra y manda los avisos. La llama la base; `verify_jwt` apagado porque no recibe ningún dato |
| `supabase/functions/archivos/` | Borra los archivos que quedaron sin dueño: equipos borrados y subidas que nunca se mandaron. `verify_jwt` apagado porque controla la cuenta por su lado |
| `supabase/functions/plan/` | Habla con Polar, que cobra. Se publica en Supabase como la función `plan`, con `verify_jwt` apagado porque controla la cuenta por su lado |

## Cosas para saber

- **Hace falta una cuenta.** Sin entrar, la app no se ve. Los datos van a Supabase y en el navegador queda la última copia, para abrir rápido y seguir sin conexión. A quien usaba Hermes antes sin cuenta se le ofrece subir lo que tenía al crear su equipo.
- **Muestra de la página:** las tareas de las cinco vistas están en `TS` (`page.js`), con días contados desde el lunes pasado, así siempre está al día. En el celular se ven las primeras ocho.
- **Cómo se comparte:** cada tarea, proyecto, persona o movimiento es una fila de `items`. Se manda solo lo que cambió; si dos personas tocan la misma tarea a la vez, queda lo último que llegó. "Deshacer" vuelve atrás solo lo propio.
- **Chat:** el servidor firma cada mensaje con la cuenta que lo manda; nadie puede escribir en nombre de otro. Las charlas de a dos solo les llegan a esas dos personas. Cada persona puede mandar hasta 20 mensajes cada 10 segundos.
- **Notas en vivo:** cada cambio se manda sobre la última versión que se conoce. Si otra persona se adelantó, el servidor devuelve lo que falta, se acomoda lo propio encima y se manda de nuevo. Si se corta internet, lo escrito queda en el dispositivo y sale cuando vuelve. Se guarda una versión cada 10 minutos de trabajo.
- **Reuniones y ausencias:** las reuniones son filas de `items` (tipo `events`) y las ausencias van en cada persona. El aviso sale 10 minutos antes.
- **Archivos:** 25 MB cada uno, 10 por mensaje y 500 MB por equipo. Solo los ve quien puede leer esa charla, con enlaces que vencen en una hora. De cada foto se guarda además una vista previa liviana, que es la que se baja en la charla.
- **Lugar para archivos:** Supabase gratis da 1 GB entre todos los equipos, y Hermes deja de aceptar archivos a los 900 MB para no trabar el resto. Con unos pocos equipos que manden mucho hay que pasar al plan pago y subir los topes en `private.space()`.
- **Límites de Supabase gratis:** 200 personas conectadas a la vez y 2 millones de mensajes en vivo por mes, sumando todos los equipos. Los cursores de las notas y el «está escribiendo» también cuentan.
- **Permisos:** cada equipo ve únicamente lo suyo. Se entra con uno de dos enlaces, para trabajar o solo para mirar, que cambian cuando alguien sale. Los roles son `admin`, `member` y `guest` (solo mira), y una sola persona es `owner`: la que paga y la única que puede borrar el equipo. `guest()`, `boss()` y `barred()` (`app/ui.js`) esconden lo que no corresponde, pero quien decide es la base. Un botón nuevo que cambie algo tiene que pasar por `commit()` o por `barred()`.
- **Chat y quien solo mira:** si en el equipo hay alguien así, los mensajes en vivo salen por el canal `chat:<equipo>`, donde esa persona no entra.
- **Papelera:** la base guarda sola lo que se borra. Recuperar es volver a agregarlo con el mismo `id`; al entrar, sale de la papelera.
- **Avisos:** cada dispositivo se anota en `private.devices`. Las claves con las que se firman las arma la función `avisos` la primera vez y quedan en la base; si se pierden, hay que volver a prender los avisos en cada dispositivo. En el iPhone solo andan con Hermes agregado a la pantalla de inicio. La clave de `shared/store.js` es pública a propósito: lo que protege son los permisos del SQL.
- **Lo que vence:** un solo aviso por día y por persona, a la hora que elija en Ajustes (9:00 si no toca nada), según la zona horaria de su dispositivo.
- **Archivos en las tareas:** van al mismo lugar que los del chat (`<equipo>/t/<id>`) y suman al mismo tope. La lista está en la tarea (`files`). Los que no quedaron en ninguna tarea se borran al día siguiente.
- **Enlace para clientes:** uno por proyecto. La base devuelve solo nombre, estado, fechas y, si se pide, quién hace cada tarea (`share_view`). Apagarlo borra la clave para siempre. La visita propia, desde «Ver lo que ve», no cuenta (`ver#clave/yo`).
- **Calendario conectado:** cada persona tiene una dirección por equipo. Deja de andar si sale del equipo. Google decide cada cuánto vuelve a leerla, y puede tardar hasta un día.
- **Horas:** cada anotación es una fila de `items` (tipo `time`). Con `on` todavía está corriendo, y cada persona tiene una sola así. Solo las cambian quien las anotó y quien administra; quien solo mira no las recibe. Son de la tarea: si cambia de proyecto, sus horas la siguen.
- **Plantillas propias:** filas de tipo `tpl`. Los pasos se guardan en días hábiles desde el primero y se estiran o se achican para terminar el día de la entrega.
- **Logo:** está en `shared/logo.js`. La carga anima cada pieza de `mark` (una por cada `Z`) y cada letra de `letters`. También está copiado en el ícono de las dos `index.html`.
- **Idiomas:** español e inglés, según el navegador. En el HTML, el inglés va en `data-en`; en el código, `L('español', 'inglés')`.
- **Pasos automáticos:** las plantillas `TPL` en `shared/store.js`, una por tipo de proyecto (`STEPS` es la común). El número es cuánto pesa cada paso en el tiempo total.
- **Campos nuevos:** todo lo que se guarda en una tarea o un proyecto tiene que estar en `clean()` (`shared/store.js`); lo que no figura ahí se descarta al cargar. No hace falta tocar Supabase.
- **Tareas que se repiten:** al terminar una, `again()` (`app/ui.js`) crea la próxima y le pasa la repetición. Si venía atrasada, salta a la primera fecha que todavía no pasó.
- **Varias personas por tarea:** la primera va en `who` y el resto en `also`, que solo existe si hay más de una. Se leen y se cambian con `hands()`, `does()` y `setWho()` (`app/ui.js`); en la base, con `private.does()`. No comparar `who` directamente.
- **Columnas propias:** cada columna es una fila de `items` (tipo `cols`); sin filas, son las cinco de siempre. Cada una cuenta como un estado (`k`), y eso es lo que queda en `st`: los atrasos, los números, los avisos y el enlace para clientes no saben de columnas. `col` dice en cuál está y solo existe si no es la de ese estado. Si la columna ya no está, `colOf()` la ubica en la que corresponda.
- **Aviso de errores:** si algo se rompe, `shared/faults.js` manda el mensaje (con lo que va entre comillas tapado), el archivo y la línea, la pantalla y el navegador. Nunca quién era ni qué había escrito. Los iguales se suman y se borran solos a los 90 días. En la computadora de quien programa no se manda nada.
- **Quién ve los errores:** solo las cuentas de `private.staff`. Les aparece «Errores de Hermes» en Ajustes y les llega un aviso, como mucho uno por hora. Para anotar una cuenta, en el editor SQL de Supabase: `insert into private.staff select id from auth.users where email = '…';`
- **Anotar rápido:** `words()` (`app/today.js`) entiende la fecha al final, `#etiqueta`, `@persona` y `!`, en los dos idiomas.
- **Botón Atrás:** `go()` (`app/ui.js`) suma un paso al historial por pantalla. Con algo abierto encima (una ventana, el menú, una charla o una nota en el celular), Atrás cierra eso y se queda en la pantalla. Lo que se abra encima tiene que llamar a `stay()` y cerrarse en `unpile()`.
- **Filtros:** `FLT` (`app/ui.js`) dice cuáles cuentan en cada vista. Si hay uno puesto, se ve la tira «Solo se ve», con la cruz para sacarlo.
- **Preguntas de confirmación:** `await sure(título, texto, botón)` (`app/dialogs.js`), en vez de las del navegador.
- **Novedades:** lo que hizo otra persona y le toca a uno (`forMe()`, `app/today.js`). Qué está visto se guarda en cada dispositivo. `ring_log()` (`supabase/08_columnas_varias_personas_errores.sql`) decide lo mismo para los avisos con Hermes cerrado: si cambia una, hay que cambiar la otra.
- **Enlace a una tarea:** `app/#tarea=…`. Solo lo abre alguien del equipo.
- **Cómo se ve la app:** el trabajo pasa sobre una placa neutra, como la de la portada. En la computadora los proyectos están en la barra de la izquierda, con las plumas del logo que se llenan según lo hecho; en el celular se eligen en el desplegable de arriba. El naranja queda para lo que está en curso, lo urgente y el día de hoy; el rosa, solo para lo atrasado.
- **Teclas en la app:** `N` tarea nueva, `/` o `Ctrl+K` buscar, `1` a `9` cambiar de vista, `Ctrl+Z` deshacer, `?` abrir la guía. En el Gantt, las flechas mueven la barra elegida.

## Antes de invitar gente (panel de Supabase, proyecto `hermes`)

1. **Authentication → URL Configuration:** en *Site URL*, `https://manu-alz.github.io/Hermes/`; en *Redirect URLs*, `https://manu-alz.github.io/Hermes/app/index.html`. Va con `index.html` porque los mails mandan ahí; la app acorta la dirección al abrirse.
2. **Authentication → Emails → SMTP:** conectar un servicio de mail propio. Mientras no esté, Supabase solo le escribe a los integrantes de la organización, así que nadie más puede confirmar su cuenta ni recuperar la contraseña.
3. El plan gratis pausa el proyecto si pasa un tiempo sin uso. Se reactiva desde el panel.

## Entrar con Google

Ya está hecho pero apagado, porque Google pide que lo autorice el dueño de la página. Es gratis. Para prenderlo:

1. En [Google Cloud](https://console.cloud.google.com/), crear un proyecto. En **Google Auth Platform** completar el nombre (Hermes), un mail de contacto y elegir público **External**.
2. En **Clients**, crear uno de tipo **Web application**. En *Authorized JavaScript origins* va `https://manu-alz.github.io`; en *Authorized redirect URIs*, `https://zghanhhazufuiteduavw.supabase.co/auth/v1/callback`.
3. En **Audience**, tocar **Publish app**. Si no, solo entran las personas anotadas como prueba.
4. En Supabase, **Authentication → Sign In / Providers → Google**: prenderlo y pegar el *Client ID* y el *Client Secret*. El secreto no va nunca en este repositorio.
5. Poner `google: true` en `shared/store.js` y publicar. Aparecen el botón y su parte en la privacidad.

Quien ya tenía cuenta con ese mismo mail entra a la misma cuenta. Google muestra la dirección de Supabase al entrar; para que diga Hermes hace falta el dominio propio.

## La suscripción

Una semana gratis con la tarjeta puesta; después se renueva todos los meses hasta que se cancele. La paga quien es titular del equipo, y cobra [Polar](https://polar.sh): su formulario se abre encima de la app y la tarjeta nunca pasa por Hermes. Si el formulario no llega a cargar, se sigue en la página de Polar, que al terminar vuelve sola.

**Está apagada** hasta que haya una cuenta de Polar: todos usan Hermes como siempre. La página ya muestra los precios y aclara que hoy es gratis; al prenderla, esos textos pasan solos a la semana de prueba con tarjeta (para verlo antes, abrir la página en la computadora con `?cobro` al final). Para prenderla:

1. Crear la cuenta en Polar y completar lo que pide para cobrar (identidad, cuenta donde recibir el dinero, mail de soporte).
2. En Polar, crear una clave de acceso con permisos de `organizations`, `products`, `webhooks`, `checkouts`, `subscriptions` y `customer_sessions` (leer y escribir). Guardarla en Supabase, Edge Functions, Secrets, con el nombre `POLAR_TOKEN` (la actual está guardada como `Hermes`; sirven los dos, y si están ambas gana `POLAR_TOKEN`). Nunca en este repositorio.
3. Poner una clave cualquiera en `private.cobro.llave` y llamar una vez a `/plan/preparar` con `{"llave":"…"}`. Crea en Polar los dos planes y los avisos, y borra esa clave sola.
4. Probar el recorrido entero. Polar tiene un modo de prueba (sandbox), con cuenta y clave aparte.
5. Prender `private.cobro.activa` en Supabase y `on` en `shared/plans.js`.

**Si Hermes se muda de dirección** (por ejemplo, a un dominio propio): cambiar `APP` en `supabase/functions/plan/index.ts`, publicar la función y agregar la dirección nueva en Polar, Settings, Embedding. Sin eso, el formulario de pago no se abre. Con un dominio propio verificado en Polar también aparecen Apple Pay y Google Pay.

**Cambiar un precio:** va en tres lugares: `shared/plans.js` (dólares), `PLANES` en `supabase/functions/plan/index.ts` (centavos) y el producto en Polar. Quien ya está suscripto sigue pagando lo que pagaba.

**Regalar Hermes a un equipo:** se agrega a `private.gifts`. Los equipos que existían el 31 de diciembre de 2026 ya están ahí. Los que se crean mientras los pagos están apagados no: al prenderlos les va a pedir que elijan un plan, así que hay que sumarlos antes si se quiere que sigan gratis.
