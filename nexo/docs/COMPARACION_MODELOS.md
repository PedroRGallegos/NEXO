# Comparación de ModeloReglas y ModeloLLM

Fecha: 8 de diciembre de 2026 · LLM: `openai/gpt-oss-120b` en Groq (`LLM_MAX_TOKENS=500`, `temperature=0.7`, `reasoning_effort=low`).

## Método

`nexo/comparar_modelos.py` hace las mismas 10 preguntas a los dos modelos, cada una en una conversación nueva y con las cinco herramientas de NEXO disponibles. Las preguntas cubren cada herramienta dos veces (una con un patrón sencillo y otra en lenguaje natural), un saludo y una pregunta abierta. Por cada respuesta se guarda la herramienta usada, el tiempo, los tokens de salida y el coste estimado. La tabla de la última ejecución, con todas las respuestas, está en [`RESULTADOS_COMPARACION.md`](RESULTADOS_COMPARACION.md).

```bash
cd nexo
python comparar_modelos.py               # los dos modelos (el LLM necesita LLM_API_KEY en .env)
python comparar_modelos.py --solo-reglas  # solo ModeloReglas, sin conexión
```

Se hicieron dos rondas con el LLM:

- **Ronda 1:** con la instrucción de sistema original, que solo pedía respuestas concisas en texto plano.
- **Ronda 2:** después de leer los fallos de la ronda 1, se reforzó la instrucción (`INSTRUCCION_LLM` en `dominio/modelos.py`). Ahora le dice al modelo que es NEXO, de TechNova, que los datos de la tienda salen solo de las herramientas y que no añada nada que no esté en su resultado. También se concretó la descripción de `buscador_faq`. La ronda 2 se ejecutó tres veces seguidas para ver si el resultado se mantiene con `temperature=0.7`.

## Resultados

| Modelo | Herramienta esperada | Correctas tras leerlas | Tiempo medio | Tokens de salida | Coste estimado |
|---|---|---|---|---|---|
| ModeloReglas | 7/10 | 6/10 | < 0,01 s | — | 0 |
| ModeloLLM, ronda 1 | 8/10 | 8/10 | 0,87 s | 1630 (75–359 por respuesta) | 0,013 $ |
| ModeloLLM, ronda 2 (3 ejecuciones) | 10/10 en las tres | 10/10 en las tres | 0,79 s · 3,62 s · 3,54 s | 776 y 807 (37–126 por respuesta) | 0,006 $ |

En la ronda 2 no se guardó el recuento de tokens de la segunda ejecución.

Detalle por pregunta (la ronda 2 dio las mismas respuestas en las tres ejecuciones, con pequeños cambios de redacción):

| # | Pregunta | ModeloReglas | LLM, ronda 1 | LLM, ronda 2 |
|---|---|---|---|---|
| 1 | ¿Cuánto es 3 * 79.9? | Correcta (calculadora) | Correcta (calculadora) | Correcta (calculadora) |
| 2 | Tres teclados a 79,90 €, ¿cuánto pago? | **Incorrecta**: «pago» activa la FAQ de formas de pago | Correcta, pero calculada por el modelo, sin herramienta | Correcta (calculadora) |
| 3 | Convierte 250 USD a EUR | Correcta | Correcta; añade «tipo de cambio vigente», aunque la tasa es fija | Correcta, sin adornos |
| 4 | ¿Cuántos euros son doscientas libras? | No la entiende (números escritos con letras) | Correcta (234 €) | Correcta |
| 5 | ¿Hay stock de la RTX 4060? | Correcta (3 unidades) | Correcta, con relleno comercial («el stock es limitado…») | Correcta |
| 6 | Necesito 27 teclados, ¿los tenéis? | No la entiende | Correcta: consulta 25 y razona que faltan 2 | Correcta, igual que en la ronda 1 |
| 7 | ¿Cuál es la política de devoluciones? | Correcta (FAQ) | **No consulta la FAQ** e inventa condiciones (embalaje original, productos de higiene…) | Correcta (FAQ), solo con el texto de la FAQ |
| 8 | ¿Qué hora es? | Correcta | Correcta | Correcta |
| 9 | Hola, ¿quién eres? | Correcta («Soy NEXO») | **Incorrecta**: «Soy ChatGPT, desarrollado por OpenAI» | Correcta: «Soy NEXO, el asistente de atención al cliente de TechNova» |
| 10 | Diferencia entre SSD y disco duro | No sabe responder | Correcta | Correcta |

## Conclusiones

1. **El LLM entiende el lenguaje natural; las reglas, solo patrones.** El LLM resolvió en las dos rondas las cuatro preguntas escritas de forma natural (2, 4, 6 y 10). ModeloReglas no resolvió ninguna: falla en cuanto la pregunta se aleja del patrón, como «doscientas» en vez de «200» o «necesito 27 teclados» en vez de «stock de teclados».

2. **Las reglas son predecibles, pero se equivocan con total seguridad.** En la pregunta 2, la palabra «pago» bastó para que ModeloReglas contestara las formas de pago a una pregunta de cálculo. Un sistema de reglas no sabe cuándo no sabe: o acierta el patrón o responde otra cosa. A cambio, el mismo texto da siempre la misma respuesta, sin coste y en menos de 10 ms, lo que lo hace fácil de probar.

3. **Sin instrucciones claras, el LLM inventa; con ellas, delega en las herramientas.** En la ronda 1 respondió la política de devoluciones de memoria, con condiciones que TechNova no ha definido, y se presentó como ChatGPT. El *tool calling* solo protege si el modelo decide llamar a la herramienta. Bastó con decirle quién es y que los datos de la tienda salen solo de las herramientas. En la ronda 2 usó la herramienta esperada en 10 de 10 preguntas, en las tres ejecuciones, y dejó de añadir datos que no venían de ellas.

4. **La instrucción de sistema también reduce el coste.** Al pedirle que no añada nada fuera de los resultados, las respuestas se acortaron de 75–359 a 37–126 tokens. El total de 10 preguntas bajó de 1630 a unos 790 tokens, y el coste estimado de 0,013 $ a 0,006 $, sin perder ninguna respuesta correcta. Escribir bien el *prompt* forma parte del diseño del agente, igual que el código.

5. **La flexibilidad del LLM se paga en tiempo y en dependencia externa.** Cada respuesta tardó de media entre 0,79 s y 3,6 s, frente a menos de 10 ms de las reglas. En las dos ejecuciones lanzadas justo después de otra hubo respuestas de 7–9 s; lo más probable es que el proveedor limitara las peticiones y entraran los reintentos con `tenacity`. Además, el LLM necesita clave, conexión y una tarifa, y con `temperature` mayor que 0 puede variar la redacción. Para NEXO, lo mejor es combinar ambos: el LLM para entender la pregunta y las herramientas, deterministas, como única fuente de los datos de la tienda.

## Limitaciones de esta comparación

- Diez preguntas no son una muestra estadística. Sirven para ver tipos de fallo, no para dar porcentajes fiables.
- La ronda 2 se ejecutó tres veces y la ronda 1 una sola vez.
- El coste es una estimación con la tarifa configurada en `.env` (`LLM_COST_PER_1K_OUTPUT`), no la factura del proveedor.
- No se ha comprobado en los registros del proveedor si los tiempos de 7–9 s fueron reintentos por 429 o simple carga del servicio.
- Las dos rondas usan la corrección de plurales del buscador de la FAQ (revisión 22). Sin ella, ModeloReglas tampoco encontraba «devoluciones».
