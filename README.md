# Hermes

Productividad para equipos: tablero, calendario, Gantt, estadísticas y actividad. Hermana de [Aeronym](https://manu-alz.github.io/Aeronym/), pero independiente.

HTML, CSS y JavaScript sin instalación ni compilación. Se sube tal cual a GitHub Pages. Para probarlo en la computadora hace falta un servidor local que acepte direcciones sin `.html`: los enlaces van a `app/` y a `guia`. Las cuentas y los equipos usan Supabase.

| Archivo | Qué es |
|---|---|
| `index.html`, `page.css`, `page.js` | La página debajo de la portada: las cinco vistas, el ejemplo de atraso y las preguntas (se abren de a una, con movimiento) |
| `beam.js` | El rayo, dibujado con WebGL. Lo usan la portada, el ejemplo de atraso y la entrada de la app |
| `hero.js` | La portada (la "Línea de tiempo" de ideas): carga, tablero animado y el paso a las cinco vistas al bajar, con el panel y sus tarjetas transformándose. `LEAD` y `SPAN` son cuánto scroll dura cada parte |
| `foot.js` | El pie: una lámina plana en píxeles con tramado, del estilo de Aeronym. `ink` son los seis tonos |
| `guia.html`, `shared/guide.js`, `shared/guide.css` | La guía de uso. El texto está una sola vez, en `guia.html`: la app lo pide y lo muestra en su ventana |
| `shared/store.js` | Datos, fechas, plan automático, corrimiento de fechas y guardado |
| `shared/base.css`, `shared/logo.js` | Colores, materiales (`--glass`, `--card`, `--edge`), luz sobre los paneles (`--rim`, `--spill`), botones y logo |
| `app/` | La app: un archivo por vista (`today` es Mi día, `board`, `calendar`, `gantt`, `stats`, `activity`), más `dialogs`, `ui` y `main` |
| `app/list.js` | El tablero en forma de lista, con los cambios en grupo |
| `app/find.js` | El buscador (`Ctrl+K`), los ajustes, el archivo de proyectos, la copia de un proyecto y las fechas para el calendario |
| `app/more.css` | Estilos de todo lo anterior |
| `app/task.js`, `app/task.css` | La ficha de una tarea, con su propio calendario para las fechas |
| `app/cloud.js` | La entrada (`gate`), cuentas, equipos, invitaciones y cambios en vivo |
| `supabase/01_equipos.sql` | Tablas y permisos, tal como están en el proyecto `hermes` de Supabase |

## Cosas para saber

- **Hace falta una cuenta.** Sin entrar, la app no se ve. Los datos van a Supabase y en el navegador queda la última copia, para abrir rápido y seguir sin conexión. A quien usaba Hermes antes sin cuenta se le ofrece subir lo que tenía al crear su equipo.
- **Muestra de la página:** las tareas de las cinco vistas están en `TS` (`page.js`), con días contados desde el lunes pasado, así siempre está al día. En el celular se ven las primeras ocho.
- **Cómo se comparte:** cada tarea, proyecto, persona o movimiento es una fila de `items`. Se manda solo lo que cambió; si dos personas tocan la misma tarea a la vez, queda lo último que llegó. "Deshacer" vuelve atrás solo lo propio.
- **Permisos:** cada equipo ve únicamente lo suyo. Se entra con el enlace de invitación, que cambia solo cuando alguien sale. La clave de `app/cloud.js` es pública a propósito: lo que protege son los permisos del SQL.
- **Logo:** está en `shared/logo.js`. La carga anima cada pieza de `mark` (una por cada `Z`) y cada letra de `letters`. También está copiado en el ícono de las dos `index.html`.
- **Idiomas:** español e inglés, según el navegador. En el HTML, el inglés va en `data-en`; en el código, `L('español', 'inglés')`.
- **Pasos automáticos:** las plantillas `TPL` en `shared/store.js`, una por tipo de proyecto (`STEPS` es la común). El número es cuánto pesa cada paso en el tiempo total.
- **Campos nuevos:** todo lo que se guarda en una tarea o un proyecto tiene que estar en `clean()` (`shared/store.js`); lo que no figura ahí se descarta al cargar. No hace falta tocar Supabase.
- **Tareas que se repiten:** al terminar una, `again()` (`app/ui.js`) crea la próxima y le pasa la repetición. Si venía atrasada, salta a la primera fecha que todavía no pasó.
- **Anotar rápido:** `words()` (`app/today.js`) entiende la fecha al final, `#etiqueta`, `@persona` y `!`, en los dos idiomas.
- **Novedades:** lo que hizo otra persona y le toca a uno (`forMe()`, `app/today.js`). Qué está visto se guarda en cada dispositivo. Los avisos del sistema solo llegan con Hermes abierto en otra ventana.
- **Enlace a una tarea:** `app/#tarea=…`. Solo lo abre alguien del equipo.
- **Cómo se ve la app:** el trabajo pasa sobre una placa neutra, como la de la portada. En la computadora los proyectos están en la barra de la izquierda, con las plumas del logo que se llenan según lo hecho; en el celular se eligen en el desplegable de arriba. El naranja queda para lo que está en curso, lo urgente y el día de hoy; el rosa, solo para lo atrasado.
- **Teclas en la app:** `N` tarea nueva, `/` buscar, `Ctrl+K` buscar en todo, `1` a `6` cambiar de vista, `Ctrl+Z` deshacer, `?` abrir la guía. En el Gantt, las flechas mueven la barra elegida.

## Antes de invitar gente (panel de Supabase, proyecto `hermes`)

1. **Authentication → URL Configuration:** en *Site URL*, `https://manu-alz.github.io/Hermes/`; en *Redirect URLs*, `https://manu-alz.github.io/Hermes/app/index.html`. Va con `index.html` porque los mails mandan ahí; la app acorta la dirección al abrirse.
2. **Authentication → Emails → SMTP:** conectar un servicio de mail propio. Mientras no esté, Supabase solo le escribe a los integrantes de la organización, así que nadie más puede confirmar su cuenta ni recuperar la contraseña.
3. El plan gratis pausa el proyecto si pasa un tiempo sin uso. Se reactiva desde el panel.
