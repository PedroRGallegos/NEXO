# Cambios de esta revisión

## Errores corregidos
- **Frontend (`useChat.ts`)**: si cambiabas de conversación mientras NEXO respondía, la respuesta se pintaba en la conversación equivocada. Ahora solo se aplica si sigue siendo la visible.
- **Frontend (`sse.ts`)**: el lector SSE no entendía saltos de línea `\r\n` (válidos según la especificación). Añadido con test.
- **Frontend (`Mensaje.tsx`)**: temporizador del botón «copiar» sin limpiar al desmontar.
- **API (`api.py`)**: `PeticionInvalida` (parámetros del LLM fuera de rango) devolvía un 500 genérico; ahora 422 `peticion_invalida`.

## Extras
- Escribir `67` (o «six seven») mostraba un robot original haciendo el gesto (eliminado en la revisión 15).
- Escribir `Fernando Alonso` muestra un piloto genérico celebrando una victoria.
- Respetan `prefers-reduced-motion`, se cierran solos o con clic y no se activan dentro de frases normales.

## Higiene del repositorio
- Se retiran `frontend/node_modules` (~80 MB, solo binarios de Windows) y `datos/` (datos generados, ya en `.gitignore`).
- `frontend/dist` se regeneró con esbuild; para el build oficial usa `npm install && npm run build`.

## Pendiente / recomendado
- `GestorConversaciones` guarda agentes y cerrojos en memoria sin límite: conviene una caché con tope.
- `_estadisticas` relee todas las conversaciones de disco en cada petición.
- El coste se calcula con una tarifa configurable (`LLM_COST_PER_1K_OUTPUT`) y se muestra como euros: es una estimación, no la factura del proveedor.
- Nunca se ha probado contra un proveedor LLM real.

## Mejoras visuales (revisión 2)
- Nuevo logo (`Logo.tsx`, `logo.css`): emblema de anillos fragmentados con núcleo hexagonal, marcas de calibración y esquinas de enfoque. También es el favicon.
- Nueva esfera de IA (`EsferaJarvis.tsx`, `esfera.css`): canvas con ~1700 partículas y trazos ámbar, anillos fragmentados, núcleo que late y estados de espera, pensando y hablando. Se pausa si la pestaña no es visible y no anima con `prefers-reduced-motion`.
- `NexoFace.tsx`: HUD con escalas y lecturas; se retiran las capas decorativas antiguas.
- Quedan reglas CSS sin uso en `componentes.css` (`.nexo-visual__anillo`, `__esfera`, `__onda`, `.marca__logo`, `.bienvenida__glifo`): pueden borrarse.
- Rendimiento medido en Chromium sin GPU: 30–33 fps. En un equipo con GPU debería ir mejor, pero no se ha medido.

## Identidad cyberpunk (revisión 3)
- Nueva hoja `frontend/src/estilos/cyberpunk.css`, cargada la última: paleta ámbar, cian y magenta; rejilla, líneas de barrido y viñeta de fondo; esquinas biseladas; franjas de peligro; tipografía HUD en mayúsculas.
- Mensajes como registro de terminal («OPERADOR //» y «NEXO //»), herramientas como líneas «EXEC» con franja de peligro, historial numerado, línea de comandos y paneles con cabeceras propias.
- Bienvenida con líneas de arranque y efecto glitch ocasional en el título.
- El HUD de la esfera se compacta cuando el panel lateral está abierto (consulta de contenedor).
- Las variables `--magenta` y `--violeta` eran azules; ahora son magenta y violeta reales.
- No se cargan tipografías externas: se usan las del sistema, por lo que el aspecto de la fuente varía según el equipo.

## Rediseño y limpieza (revisión 4)
- HUD de la esfera con datos reales; sin cifras inventadas ni intervalos de re-render.
- Esfera con tope de 20 fps en reposo y 30 con actividad; se retiran las capas de pantalla completa.
- 81 selectores CSS sin uso eliminados (script de poda comprobado contra el código).
- Easter eggs en un registro (`huevos.ts`); «Fernando Alonso» se detecta como frase completa y se muestra bien escrito.
- Informe completo y auditoría en dos documentos de `docs/` que se retiraron en la revisión 19 por obsoletos (siguen en el historial de git).

## Cumplimiento del enunciado en la interfaz (revisión 5)
- Las herramientas muestran sus argumentos, como en el ejemplo del enunciado.
- Aviso «Modelo cambiado a …» al cambiar de modelo.
- Cabecera con «sesión <id> · guardada» (guardado automático).
- Lista completa en `docs/CUMPLIMIENTO_ENTORNO_GRAFICO.md`.

## Documentación (revisión 6)
- README: sección 8 (uso de la IA) completada con lo realizado, salvo los puntos que solo pueden rellenar las personas autoras; sección 10 actualizada; capturas nuevas en `docs/`.
- `GUIA_FUNCIONAMIENTO.md`: equivalencias consola-interfaz y descripción de la esfera y las sorpresas.

## Ejecución real y corrección en móvil (revisión 7)
- Se arrancó la API y se probó la interfaz con un navegador real. En pantallas de 760 px o menos la barra lateral ocupaba 36 px del alto y el botón «Enviar» quedaba fuera de la ventana: `cyberpunk.css` (cargado después) sobrescribía `position: fixed` con `relative`. Corregido en `cyberpunk.css`.
- `frontend/dist` regenerado con esbuild a partir del código actual.
- Un tester adversarial (subagente) atacó la API y la interfaz. Corregido y con tests en `tests/test_robustez.py`:
  - Si el cliente cortaba el streaming, la conversación seguía bloqueada ~40 s. Ahora el trabajo corre en un hilo propio que suelta el cerrojo al terminar.
  - Un número de 400 cifras producía `inf` y un 500 (o un JSON no válido en el stream). Ahora se envía como texto.
  - Un id de conversación muy largo daba 500; ahora 404.
  - Un fichero de conversación con JSON anidado en exceso o con `fecha` de tipo raro, o una fila rara de `uso.csv`, ya no tumban el listado ni las estadísticas.
- Conocido y sin cambiar: la calculadora entiende mal `-5 + 3`, fechas como `2024-05-01` o `1e5`; el modelo de reglas puede elegir mal producto en stock; con el modelo `eco` un mensaje de ~200 palabras supera el límite de 500 tokens; el límite de contexto no compacta antes de rechazar; faltan cabeceras de seguridad HTTP y paginación del historial.

## Preparación para GitHub (revisión 8)
- `.gitignore`: `frontend/dist/` ya se sube (antes estaba excluido y quien clonaba no tenía interfaz sin instalar Node); `.env` y `.env.*` quedan excluidos salvo `.env.example`; se excluyen también `*Zone.Identifier`, `.rar` y `.zip`.
- Nuevo `.gitignore` en la carpeta superior por si el repositorio se inicia allí.

## Comando /limpiar (revisión 9)
- Consola y web: `/limpiar` deja la conversación en blanco sin perder lo anterior, que queda en el historial. En la web también vale `/clear` y no se envía al agente. Si la conversación ya está vacía, avisa y no crea otra; en la consola, sin memoria en disco, no limpia para no perder el historial.
- Tests nuevos: 3 en la consola (`tests/test_agente_y_persistencia.py`) y `frontend/src/comandos.test.ts`.

## La esfera «habla» (revisión 10)
- Nuevo `frontend/src/voz.ts`: convierte el texto de la respuesta en un nivel de voz (una subida por sílaba, pausas en comas y puntos; acelera si hay mucho texto para no ir por detrás). Con tests en `voz.test.ts`.
- `EsferaJarvis`: el núcleo late con cada sílaba, salen ondas de sonido, aparece un anillo ecualizador azul y la esfera se expande y brilla con el nivel de voz. El estado «Respondiendo» dura lo que tarda en decirse el texto.
- Sin audio. Con movimiento reducido del sistema la esfera sigue estática.

## Respuestas de las sorpresas (revisión 11)
- Antes, al activar una sorpresa se veía la animación pero el chat contestaba «No estoy seguro, ¿puedes reformularlo?». Ahora `ModeloReglas` responde: «SIX SEVEEEEEEEEEEEEEEEN» a `67` y la foto aportada por el equipo a «Fernando Alonso». Las animaciones no se han tocado.
- Nuevo `dominio/sorpresas.py` (mismos criterios de detección que `huevos.ts`) y `frontend/src/imagenes.ts`, que convierte la marca `[[imagen:/sorpresas/...]]` en una imagen y rechaza cualquier otra ruta. La foto está en `frontend/public/sorpresas/`.
- Con el modelo `eco` sigue valiendo el eco («Has dicho: 67»): solo `reglas` conoce las sorpresas.
- La foto es una imagen real aportada por el equipo: falta anotar su fuente y licencia (ver `Referencias.md`).

## Ejecutor de todos los tests (revisión 12)
- Nuevo `ejecutar_tests.py` (solo biblioteca estándar): lanza los tests de Python (cada fichero por separado) y los del frontend, y muestra una tabla con estado, nº de tests y tiempo. Distingue OK, FALLO y OMITIDO (falta una dependencia, con el motivo). Devuelve código 1 si algo falla; `--estricto` cuenta también lo omitido. Documentado en `docs/PRUEBAS.md`.
- Hecho por un subagente y verificado aquí: 79 tests de Python pasan. El frontend no se pudo ejecutar en este entorno (vitest sin permiso de ejecución), por lo que el recuento de vitest y el comportamiento en Windows no están probados.

## ModeloLLM separado en Configuración (revisión 13)
- `GET /api/modelos` devuelve siempre reglas, eco y llm, con `tipo` (local/remoto), `disponible`, `motivo` y `detalle` (contrato en `docs/API.md`). Cambiar a un modelo no disponible da 422 `modelo_no_disponible` con el motivo. Cambios en `servicios/gestor_conversaciones.py`, `presentacion/api.py`, `main_web.py` y un atributo `remoto` en `Modelo`.
- Panel Configuración: grupo «Modelos locales» y, separado, «Modelo remoto · API». Sin clave, ModeloLLM sale desactivado con «NO CONFIGURADO» y el motivo. Con `src/modelos.ts` y sus tests.
- Corregido otro fallo de mi restyle: en pantallas de 1100 px o menos los paneles de Configuración y Estadísticas quedaban aplastados (`cyberpunk.css` anulaba `position: fixed`).
- Hecho con dos subagentes en paralelo (backend y frontend). Verificado aquí con la API real y el navegador; `tests/test_api.py` (2 casos nuevos) no se ha podido ejecutar sin FastAPI.

## ModeloLLM tolerante a Groq y otros proveedores (revisión 14)
- Sigue usando la API de chat completions de OpenAI; Groq la ofrece en `https://api.groq.com/openai/v1/chat/completions` (el modelo de ejemplo de entonces, `llama-3.3-70b-versatile`, se sustituyó más abajo por `openai/gpt-oss-120b`). `.env.example` trae las dos opciones.
- Los tokens de salida se leen de `usage` o de `x_groq.usage`; si el proveedor no los envía en streaming se estiman (~4 caracteres por token) en vez de fallar.
- Si el modelo pide varias herramientas a la vez se atiende la primera (antes era un error).
- Los errores HTTP incluyen el motivo que da el proveedor (clave inválida, modelo inexistente, límite...), p. ej. «El proveedor rechazó la petición (HTTP 401). Motivo: ...».
- Tests nuevos en `tests/test_llm_compatibilidad.py` (4, con cliente simulado). No se ha podido probar contra Groq real: este entorno no tiene salida a internet.
- (rev. 14) La API ya no oculta el error del proveedor LLM tras «No se pudo completar la petición al modelo.»: muestra el texto de `ModeloLLM` (código HTTP y motivo del proveedor, nunca la clave) para poder diagnosticar claves, modelos o límites.
- (rev. 14) Modelo por defecto para Groq: `openai/gpt-oss-120b` (Groq retiró `llama-3.3-70b-versatile` el 16/08/2026, error HTTP 404). Los modelos gpt-oss razonan y gastan tokens pensando; por eso se amplió el tope (primero `LLM_MAX_TOKENS=1000`, luego el esquema 500/1000 descrito a continuación). `python3 probar_llm.py --modelos` lista los modelos de tu clave.
- (rev. 14) Límite de respuesta del LLM: tope normal 500 tokens (`LLM_MAX_TOKENS`); si la respuesta se corta (`finish_reason: length`) se continúa automáticamente hasta 1000 en total (`LLM_MAX_TOKENS_AMPLIADO=1000`, 0 desactiva). Además se envía una instrucción de concisión (`LLM_SYSTEM`) y, si se define, `LLM_REASONING_EFFORT` (p. ej. `low` en gpt-oss) para que el razonamiento no se coma los tokens. Con tests en `tests/test_llm_compatibilidad.py`. Sin probar contra Groq real: no se sabe si acepta `reasoning_effort` con cada modelo ni cómo continúa un texto cortado.

## Se quita la sorpresa del 67 (revisión 15)
- Eliminada la sorpresa del «67»: ya no hay robot, ni respuesta «SIX SEVEEEEEEEEEEEEEEEN», ni detección en `huevos.ts`, `Huevo.tsx` ni `dominio/sorpresas.py`. Escribir 67 vuelve a ser un mensaje normal (ModeloReglas responde «No estoy seguro…»). La sorpresa de «Fernando Alonso» (animación y foto) no se ha tocado. `frontend/dist` reconstruido; tests ajustados (90 de Python pasan; los de vitest no se han podido ejecutar aquí).

## Colores azul/violeta, respuestas sin asteriscos y menús a 1080 (revisión 16)
- Todos los amarillos/ámbar (variables `--ambar`→`--acento`, esfera, logo, icono, scroll, trofeo) pasan a azul y violeta; paleta inspirada en neón cyberpunk (cian `#00f3ff`, azul `#0080ff`, violeta `#8b5cf6`). No se añade ninguna librería externa.
- Las respuestas de NEXO se pintan con su Markdown resuelto (`src/formato.ts`, `TextoFormateado.tsx`): negrita, cursiva, listas y títulos sin asteriscos; «3 * 79,9» conserva el `*`. «Copiar» entrega texto limpio. Además el modelo LLM recibe la instrucción de escribir en texto plano.
- Menús rehechos para que a 1920x1080 todo quepa sin scroll de página (barra lateral de 248 px, paneles de 320 px, estadísticas en 3 columnas, ayuda de teclado bajo el compositor).
- Media queries reunidas en `src/estilos/responsive.css` (se carga la última): cajón lateral en pantallas estrechas o bajas, paneles a pantalla completa en móvil, esfera más baja en alturas ≤800 px. Revisado con Chrome a 1920x1080, 1366x768, 1280x720, 1024x768, 768x1024, 390x844, 360x640 y 844x390. Quedan copias antiguas de `@media` en otros `.css` (inocuas: `responsive.css` gana por cascada).
- Pendiente de ver: el panel Configuración sigue con scroll interno por debajo de 1080 px de alto.

## Documentación al día (revisión 17)
- Revisados contra el código `README.md`, `GUIA_FUNCIONAMIENTO.md`, `Referencias.md` y `docs/*.md`: estructura de carpetas (`probar_llm.py`, `ejecutar_tests.py`, `.env.example`, `sorpresas.py`, `formato.ts`, `responsive.css`), instalación y arranque (venv, `pip install -r requirements.txt`, `python main_web.py`, `.env` desde `.env.example`), tabla de variables `LLM_*`, recuento de tests (120 funciones `test_*` en Python; 90 sin FastAPI; unos 35 casos de vitest), sorpresas, paleta azul/violeta y contratos de error de la API.
- Las capturas de `docs/` se han rehecho con la paleta azul/violeta.
- Los informes históricos de auditoría y rediseño se marcaron como de revisiones anteriores (retirados en la revisión 19).

## Cuatro identidades visuales en una sola aplicación (revisión 18)
- **Arquitectura:** el área de chat lleva `data-tema` según el modelo que confirma el servidor (`src/temas.ts`): `eco` → Bender, `reglas` → JARVIS, `llm` → Ultron; sin modelo conocido, tema general. La barra lateral, los paneles y la navegación siguen siendo el centro de control cyberpunk común. Mensajes, streaming, historial, errores y API son los mismos para los cuatro: solo cambian las variables CSS, el avatar, los textos de estado y el nombre del autor.
- **Selector de modelo visible** en la cabecera (`SelectorModelo.tsx`), con `role="radiogroup"`. Hace el mismo `PATCH` real que Configuración y se bloquea mientras hay una respuesta en curso. La lista de modelos se pide una sola vez (`hooks/useModelos.ts`) y la comparten el selector y el panel.
- **JARVIS (reglas):** la esfera canvas recibe una paleta (`PaletaEsfera`) y recupera la línea oro/ámbar de las primeras revisiones. El código ámbar original no estaba en git: los colores se han reconstruido a partir de la descripción. Halo de pulso suave solo con actividad, paneles y mensajes redondeados y sin glitch.
- **Ultron (llm):** se usa el diseño del UCM (*Vengadores: la era de Ultrón*). El avatar es un fotograma aportado por el equipo, recortado y optimizado a 480 px webp (18,6 KB, en `frontend/public/ultron/`). Lleva crédito visible, máscara circular, tinte rojo en los bordes y resplandor de ojos que sigue la voz, dentro de anillos de datos SVG con barrido de escaneo. Si la imagen no carga, se dibuja un núcleo centinela SVG de diseño original. Sin Three.js ni MediaPipe: no se ha usado un modelo 3D porque obligaría a cargar Three.js y un glTF pesado. En reposo no se anima; con actividad usa solo `transform`/`opacity`. Incluye un panel de **telemetría real medida en el navegador** (`telemetria.ts`): tiempo hasta el primer fragmento, duración y caracteres/s, con «—» cuando no se puede medir. No cambia el comportamiento del modelo: la superioridad es solo estética.
- **Bender (eco):** el avatar es la imagen oficial de Futurama API (`recursos/bender.ts`), recortada a la cabeza: una petición como máximo por semana (caché en `localStorage`), solo URLs `https://cdn.futuramaapi.com`, tiempo máximo de 4 s y crédito visible. Mientras carga, o si falla, se muestra la «unidad ECO», un robot SVG de diseño original.
- **Carga diferida:** cada avatar y su CSS (`estilos/temas/*.css`) son trozos aparte con `React.lazy`. Las variables de los cuatro temas están en `estilos/temas.css` (~5 KB).
- **Rendimiento (Vite, mismo equipo):**

  | | JS principal | CSS principal |
  |---|---|---|
  | Antes | 261,9 KB (83,5 KB gzip) | 37,3 KB (8,0 KB gzip) |
  | Después | 258,1 KB (81,8 KB gzip) | 42,1 KB (9,1 KB gzip) |

  Trozos diferidos: esfera 9,4 KB, Bender 3,6 KB, Ultron 2,9 KB, JARVIS 0,4 KB (más 1,4–2,8 KB de CSS cada uno). Bender y Ultron no usan canvas ni bucle permanente: solo hay `requestAnimationFrame` a 30 fps mientras «hablan». No se ha medido CPU.
- **Tests:** 11 nuevos de Vitest (`temas.test.ts`, `telemetria.test.ts`, `recursos/bender.test.ts`): 46 pasan. Los 120 de Python pasan (backend sin cambios). Probado con el servidor real en el navegador: los tres modelos, el cambio de modelo, una petición real al LLM por streaming, 375 px sin scroll horizontal y consola sin errores.
- **Los personajes hablan:** mientras llega la respuesta, la boca sigue la voz simulada (`voz.ts`: una subida por sílaba, sin audio). En Bender los dientes de arriba se quedan quietos y la mandíbula baja hasta 12 px dejando ver el interior. En Ultron se recorta la mandíbula del propio fotograma con `clip-path`; al bajar deja ver un hueco oscuro con brillo rojo, y los ojos se encienden al mismo ritmo. Solo hay bucle de animación mientras habla (30 fps, `hooks/useNivelVoz.ts`); con `prefers-reduced-motion` la boca no se mueve.
- **Limitación:** el autor que se muestra en las respuestas es el del modelo actual. Si cambias de modelo a mitad de conversación, las respuestas antiguas también aparecen con el nuevo nombre, porque el servidor no guarda qué modelo generó cada mensaje.

## Limpieza de 07_NEXO_Interfaz (revisión 19)
- Se retiran `docs/AUDITORIA.md` y `docs/INFORME_REDISENO.md`: describían estados que ya no existen (paleta ámbar inicial, sorpresa del «67», recuentos antiguos). Siguen en el historial de git.
- `README.md` está en la raíz de `07_NEXO_Interfaz/`, pero enlazaba a `docs/…` y `GUIA_FUNCIONAMIENTO.md` como si estuviera dentro de `nexo/`. Los enlaces se corrigen a `nexo/…`.
- Capturas de `docs/` rehechas con la interfaz actual. Se retira `captura-estadisticas.png`, que mostraba el panel con la paleta anterior.
- Los dibujos SVG que imitaban a Bender y el busto de Ultron se sustituyen por diseños originales (la «unidad ECO» y el núcleo centinela), que solo se ven como respaldo. Las imágenes de los personajes son la oficial de la API para Bender y la foto aportada por el equipo para Ultron, las dos con crédito. Los dos personajes siguen hablando: la boca es un recorte de su propia imagen que baja con la voz.
- **Corregido:** `/limpiar` y «Nueva conversación» volvían siempre al modelo `reglas` (y a la identidad JARVIS), porque el servidor crea cada conversación con su modelo por defecto. Ahora la conversación nueva conserva el modelo elegido: se aplica con el mismo `PATCH` real que el selector (`api/crearConversacion.ts`, con 4 tests). Si ese modelo ya no está disponible, se queda con el modelo por defecto y se muestra el motivo.

## JARVIS más realista y nueva sorpresa de Alonso (revisión 20)
- **JARVIS:** la esfera gana un HUD holográfico exterior (anillo graduado cada 2°, arcos que giran en sentidos opuestos, marcas de datos que se encienden por turnos, retícula y anillo interior discontinuo), un destello horizontal en el núcleo y un resplandor (bloom). El bloom es una copia reducida a 1/5 y desenfocada en un segundo canvas que el navegador amplía y mezcla en `screen`. Debajo, un proyector de luz suave da sensación de holograma proyectado. Todo se activa desde la paleta (`escala`, `hud`, `resplandor`, `destello`): la esfera general de NEXO no cambia. Se mantienen el tope de 20/30 fps y la pausa con pestaña oculta o movimiento reducido.
- **Sorpresa «Fernando Alonso»:** se retira el piloto genérico dibujado; la IA no dibuja ni genera personas reales. Ahora aparece Alonso haciendo su celebración del GP de Australia 2006, a partir de tres capturas reales del vídeo aportadas por el equipo. Cada captura se recortó en vertical, se alineó por el casco, se limpió el ruido de compresión, se enfocó un poco, se ajustó el color y se difuminó el logo de F1 TV. Las tres forman una tira de 4 cuadros (1-2-3-2, 106 KB, `alonso-australia-2006.webp`) que CSS anima con `steps(4)`. Lleva marco dorado, confeti y el lema «Siempre se puede ganar» debajo. Con movimiento reducido se queda en el primer cuadro, y si la imagen no carga se usa `fernando-alonso.jpg`.

## Mejoras con agentes en paralelo (revisión 21)
Cuatro subagentes trabajaron a la vez, cada uno con archivos propios: A1 dominio y persistencia, A2 API y servicios, B interfaz y C tests de interfaz. El coordinador definió los contratos entre ellos, integró, midió y probó el conjunto con el servidor real.

**Dominio y persistencia (A1)**
- Cada mensaje guarda el modelo que lo generó (`Mensaje.modelo`, `"modelo"` en el JSON; `null` en mensajes del usuario, resúmenes y datos antiguos). Los modelos tienen un `id` estable (`reglas`, `eco`, `llm`).
- Calculadora sin `eval`: negativos (`-5 + 3`, `3 * -2`), notación científica (`1e5`, `2.5E-1`), `x`/`×`/`÷`; las fechas (`2024-05-01`) ya no se toman por restas.
- Stock: la herramienta elige la mejor coincidencia de producto (plurales, unidades como «16 GB», sinónimos), no la primera; un empate total se trata como ambiguo.
- Contexto: se resume lo antiguo antes de rechazar un mensaje, y solo se rechaza si ni así cabe. El eco ya no puede desbordar el límite (se recorta con aviso).
- `uso.csv` con la cabecera del enunciado (`fecha,herramienta,argumentos,exito,milisegundos`) más las columnas del LLM detrás. Los ficheros antiguos se migran solos; uno desconocido se aparta como `.bak`.
- Sorpresa de Alonso: el chat responde con la imagen fija de la celebración y «Siempre se puede ganar».

**API y servicios (A2)**
- `GestorConversaciones` con caché LRU de 64 agentes (`NEXO_MAX_AGENTES`) que nunca expulsa uno en uso y recarga de disco al volver.
- Estadísticas cacheadas e invalidadas con una versión del gestor.
- Cabeceras de seguridad en todas las respuestas: `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy` y CSP que solo permite lo que usa el frontend (la imagen de Bender incluida).
- Paginación del historial: `GET /api/conversaciones?limite=&desplazamiento=`, con `X-Total-Count`.
- Se retira `POST /api/conversaciones/{id}/mensajes` (sin streaming); sus tests pasan a usar el streaming sin perder cobertura.

**Interfaz (B)**
- Cada respuesta se firma con el personaje de su modelo; si es de otro modelo distinto del actual, lleva una franja de su color.
- Se recuerda el último modelo elegido al recargar (`localStorage`, con respaldo si no está disponible).
- Voz real opcional: botón «voz» con Web Speech API, en español y con velocidad y tono por personaje. No lee marcas de imagen ni Markdown, se corta al enviar otro mensaje o cambiar de conversación y se oculta si el navegador no la soporta.
- Fundido de 360 ms al cambiar de identidad, sin animación con movimiento reducido.
- El logo de la bienvenida y el compositor («Introduce un comando para JARVIS…») usan el personaje activo.
- Contraste WCAG AA: se corrigen cinco pares que no llegaban (placeholder y contador en los tres temas, botón y «$» de Ultron), y el placeholder del tema general (3,49 → 6,48).
- Rendimiento: el logo ya no gira en bucle (un giro al aparecer y otro al pasar el ratón).

**Tests de interfaz (C)**
- React Testing Library 16.3.3 y jsdom 31.0.1 como dependencias de desarrollo. 24 tests de componentes: selector, sorpresa, avatares de Bender, JARVIS y Ultron con sus respaldos, mensaje y compositor.
- Destaparon un fallo real: el botón de cerrar la sorpresa la cerraba dos veces (el clic subía al diálogo). Corregido.

**Integración (coordinador)**
- `index.html` se servía sin `Cache-Control` y el navegador podía quedarse con una versión vieja que pedía un bundle anterior. Ahora el HTML y los archivos públicos van con `no-cache` y `/assets/` con hash con `immutable` (test incluido).
- Texto alternativo de la foto de la celebración en el chat, y las imágenes del chat limitadas a 360 px de alto.

**Medidas (Chrome sin interfaz, en reposo, 3 × 6 s por identidad, mismo script antes y después)**

| Identidad | Tareas del navegador | Estilo y layout | JavaScript |
|---|---|---|---|
| JARVIS | 50,3 → 23,2 ms/s | 16,9 → 2,5 ms/s | 8,3 → 9,3 ms/s |
| Bender | 44,1 → 2,4 ms/s | 19,2 → 0,1 ms/s | 0,1 → 0,1 ms/s |
| Ultron | 24,2 → 2,0 ms/s | 10,1 → 0,2 ms/s | 0,0 → 0,1 ms/s |

La mejora viene sobre todo de quitar el giro permanente del logo SVG, que obligaba a recalcular estilos y repintar en cada fotograma. Es una sola máquina y sin GPU dedicada en modo sin interfaz: son cifras orientativas.

**Tests:** 171 de Python y 96 de Vitest, todos en verde. Probado de extremo a extremo con el servidor real: autoría por mensaje tras cambiar de modelo, `-5 + 3 = -2`, stock, sorpresa con su foto, modelo recordado al recargar, imagen de Bender bajo la CSP, cabeceras, paginación y endpoint retirado (405).

**Limitaciones conocidas**
- «¿hay 27 teclados?» no lo reconoce `ModeloReglas` como consulta de stock. La mejora de stock elige bien el producto dentro de la herramienta, pero no amplía las frases que la activan.
- Sin parámetros, el historial devuelve las 100 conversaciones más recientes.
- Una conversación nueva y vacía que salga de la caché antes de su primer mensaje se pierde (harían falta más de 64 accesos a otras entretanto).
- Las voces disponibles dependen del sistema operativo.
- Si una respuesta del LLM no cabe ni resumiendo, se rechaza después de generarla.

## Lo que faltaba del enunciado del LLM (revisión 22)

- **Comparación de 10 preguntas:** `comparar_modelos.py` hace las mismas preguntas a `ModeloReglas` y `ModeloLLM`, cada una en una conversación nueva, y guarda herramienta, tiempo, tokens y coste (`datos/comparacion_modelos.csv` y `docs/RESULTADOS_COMPARACION.md`). Las 5 conclusiones, escritas tras leer todas las respuestas, están en `docs/COMPARACION_MODELOS.md`. Primera ronda: reglas 6/10, LLM 8/10. El LLM inventó condiciones de devolución al no consultar la FAQ y se presentó como ChatGPT. Se reforzó `INSTRUCCION_LLM` (identidad de NEXO y datos de la tienda solo desde las herramientas) y la descripción de `buscador_faq`. En la segunda ronda, repetida tres veces, el LLM sacó 10/10 en todas y gastó la mitad de tokens.
- **`validar()` rechaza mensajes vacíos** o solo con espacios, en cualquier rol (test incluido).
- **Streaming en consola:** `main.py` registra `ModeloLLM` si hay `LLM_API_KEY` (igual que la web) y la consola escribe los fragmentos según llegan; si el proveedor falla a medias, cierra la línea y muestra el error. Sin clave, `/modelo llm` explica qué falta.
- **Fallo corregido en la FAQ:** el buscador no reconocía plurales («política de devoluciones» daba «No encontrado»). Ahora usa la misma comparación que el stock.
- **README:** autoría, revisión por clases, datos de ejemplo y resultado de los tests completados.

**Tests:** 182 de Python (11 nuevos), todos en verde.
