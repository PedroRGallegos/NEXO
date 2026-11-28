# Contratos de la API de NEXO

Base: `http://127.0.0.1:8000/api` · JSON · documentación interactiva en `/api/docs`.

Para enviar mensajes solo existe el endpoint con streaming (`POST /conversaciones/{id}/mensajes/stream`); el antiguo `POST /conversaciones/{id}/mensajes` sin streaming se retiró (ahora responde `404`, o `405` cuando el frontend compilado está montado en `/`).

## Errores

Todos los errores usan el mismo formato: `{"error": {"codigo": "...", "mensaje": "..."}}`.

| HTTP | `codigo` | Cuándo |
|---|---|---|
| 404 | `conversacion_no_encontrada` | El id no existe o no es válido |
| 404 / 405 | `no_encontrado` / `metodo_no_permitido` | Ruta inexistente o método incorrecto |
| 409 | `limite_contexto` | El mensaje haría superar el límite de tokens de la conversación (no se añade) |
| 422 | `peticion_invalida` | Cuerpo o parámetros no válidos (vacío, > 2000 caracteres, campos extra, `limite` fuera de 1–200…). El `mensaje` nombra el campo |
| 422 | `modelo_no_disponible` | Modelo inexistente o no disponible (p. ej. `llm` sin `LLM_API_KEY`) |
| 422 | `argumentos_invalidos` | Argumentos de herramienta no válidos |
| 502 | `error_proveedor` | El proveedor LLM rechazó o no pudo completar la petición. El `mensaje` incluye el código HTTP y el motivo del proveedor (clave inválida, modelo inexistente, límite...), nunca la clave |
| 500 | `error_almacenamiento` · `herramienta_no_encontrada` · `error_interno` | Fallo interno; mensaje genérico |

## Endpoints

| Método y ruta | Cuerpo | Respuesta |
|---|---|---|
| `GET /salud` | | `{"estado": "ok"}` |
| `GET /modelos` | | Catálogo completo, locales primero y remoto después (ver abajo) |
| `GET /herramientas` | | `[{"nombre", "descripcion", "parametros"}]` |
| `GET /estadisticas` | | `{conversaciones, peticiones, tokens_entrada_estimados, tokens_salida_estimados, tokens_salida_llm, coste_eur, nota, herramientas: {nombre: {usos, fallos}}}` |
| `GET /conversaciones?limite=100&desplazamiento=0` | | `[{"id", "titulo", "mensajes", "actualizada"}]`, la más reciente primero; cabecera `X-Total-Count` (ver abajo) |
| `POST /conversaciones` | | `201` · conversación nueva (en memoria hasta su primer mensaje) |
| `GET /conversaciones/{id}` | | Conversación |
| `PATCH /conversaciones/{id}` | `{"modelo": "eco"}` | Conversación |
| `POST /conversaciones/{id}/mensajes/stream` | `{"texto": "..."}` | `text/event-stream` (abajo) |

**Modelos:** `GET /modelos` devuelve siempre las tres opciones (`reglas`, `eco`, `llm`), esté o no configurada `LLM_API_KEY`. Cada entrada es `{"id", "nombre", "tipo": "local"|"remoto", "disponible": bool, "motivo": str|null, "detalle": str|null}`:

```json
[
  {"id": "reglas", "nombre": "ModeloReglas", "tipo": "local",  "disponible": true,  "motivo": null, "detalle": null},
  {"id": "eco",    "nombre": "ModeloEco",    "tipo": "local",  "disponible": true,  "motivo": null, "detalle": null},
  {"id": "llm",    "nombre": "ModeloLLM",    "tipo": "remoto", "disponible": true,  "motivo": null, "detalle": "openai/gpt-oss-120b"}
]
```

Con clave, `detalle` es el nombre del modelo del proveedor (`LLM_MODEL`). Sin clave, `llm` sale con `"disponible": false`, `"motivo": "Configura LLM_API_KEY en el archivo .env del servidor."` y `"detalle": null`. Cambiar a un modelo no disponible (`PATCH /conversaciones/{id}`) devuelve `422` con código `modelo_no_disponible` y el motivo en el mensaje; la clave nunca se expone.

**Conversación:** `{"id", "modelo", "mensajes": [Mensaje], "tokens_estimados", "limite_tokens"}`.

**Mensaje:** `{"rol", "contenido", "fecha", "modelo"}`. Roles: `usuario`, `asistente`, `herramienta` (contenido `[nombre] resultado`). `modelo` es el id del modelo que generó el mensaje (`"reglas"`, `"eco"` o `"llm"`), o `null` cuando no aplica o el mensaje es anterior a este campo. Los clientes deben ignorar campos que no conozcan.

**Historial paginado:** `GET /conversaciones` acepta `limite` (1–200, por defecto 100) y `desplazamiento` (≥ 0, por defecto 0). El orden es siempre el mismo (la más reciente primero) y la respuesta sigue siendo un array; la cabecera `X-Total-Count` lleva el total de conversaciones guardadas (también expuesta por CORS). Un desplazamiento mayor que el total devuelve `[]`. Valores fuera de rango o no enteros → `422 peticion_invalida`. Sin parámetros funciona como antes (hasta 100).

**Estadísticas:** se calculan una vez y se reutilizan hasta que algo cambia (cada mensaje procesado o guardado invalida la caché), así que nunca muestran datos anteriores al último mensaje.

## Streaming (SSE)

| Evento | `data` |
|---|---|
| `herramienta` | `{"tipo", "nombre", "argumentos", "resultado", "error"}`, uno por herramienta ejecutada |
| `fragmento` | `{"texto": "..."}`, parte de la respuesta final |
| `fin` | Conversación completa y guardada |
| `error` | `{"codigo", "mensaje"}`; los errores anteriores al inicio del flujo (404, 422) son HTTP normales |

El estado de `fin` incluye los mensajes con `modelo`. Si falla el guardado, llega `error` con `error_almacenamiento` en lugar de `fin`.

Los fragmentos de `ModeloReglas` son una entrega progresiva de un texto ya completo. `ModeloLLM` los transmite a medida que llegan desde el proveedor. El modelo remoto solo se puede usar si `LLM_API_KEY` está configurada en el servidor; si no, aparece en `GET /modelos` como no disponible.

## Cabeceras de seguridad

Todas las respuestas (API, errores, SSE y frontend estático) llevan:

| Cabecera | Valor |
|---|---|
| `X-Content-Type-Options` | `nosniff` |
| `X-Frame-Options` | `DENY` |
| `Referrer-Policy` | `no-referrer` |
| `Permissions-Policy` | `accelerometer=(), camera=(), display-capture=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()` |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Content-Security-Policy` | `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://cdn.futuramaapi.com; connect-src 'self' https://futuramaapi.com; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'` |

`style-src 'unsafe-inline'` es necesario porque React aplica estilos en línea; `futuramaapi.com` y `cdn.futuramaapi.com` sirven la imagen de Bender. `/api/docs` (Swagger UI) recibe una CSP propia que además permite `https://cdn.jsdelivr.net` y su script en línea. Si el frontend añade recursos externos, hay que añadirlos a `POLITICA_CSP` en `presentacion/api.py`.

## Memoria del servidor

El servidor guarda en memoria como mucho `NEXO_MAX_AGENTES` conversaciones (64 por defecto, LRU). Una conversación expulsada se recarga de disco al volver a pedirla (con el modelo de su último mensaje, si lo indica); una que está respondiendo o esperando turno nunca se expulsa. Una conversación recién creada y aún sin mensajes solo existe en memoria: si se expulsa antes de su primer mensaje, su id deja de existir (`404`).
