# Comparación de ModeloReglas y ModeloLLM

Fecha de la ejecución: 8 de diciembre de 2026 · LLM: `openai/gpt-oss-120b` en Groq (`LLM_MAX_TOKENS=500`, `temperature=0.7`, `reasoning_effort=low`).

## Método

`nexo/comparar_modelos.py` hace las mismas 10 preguntas a los dos modelos, cada una en una conversación nueva y con las cinco herramientas de NEXO disponibles. Las preguntas cubren cada herramienta dos veces (una con un patrón sencillo y otra en lenguaje natural), un saludo y una pregunta abierta. Por cada respuesta se guarda la herramienta usada, el tiempo, los tokens de salida y el coste estimado. La tabla completa, con todas las respuestas, está en [`RESULTADOS_COMPARACION.md`](RESULTADOS_COMPARACION.md).

```bash
cd nexo
python comparar_modelos.py               # los dos modelos (el LLM necesita LLM_API_KEY en .env)
python comparar_modelos.py --solo-reglas  # solo ModeloReglas, sin conexión
```

## Resultados

| Modelo | Herramienta esperada | Resueltas (automático) | Correctas tras leerlas | Tiempo medio | Tokens de salida | Coste estimado |
|---|---|---|---|---|---|---|
| ModeloReglas | 7/10 | 6/10 | 6/10 | < 0,01 s | — | 0 |
| ModeloLLM | 8/10 | 8/10 | 8/10 | 0,87 s | 1630 (75–359 por respuesta) | 0,013 $ |

La columna automática solo comprueba la herramienta y si la respuesta empieza por una frase de «no lo sé». Por eso se leyeron todas las respuestas:

| # | Pregunta | ModeloReglas | ModeloLLM |
|---|---|---|---|
| 1 | ¿Cuánto es 3 * 79.9? | Correcta (calculadora) | Correcta (calculadora) |
| 2 | Tres teclados a 79,90 €, ¿cuánto pago? | **Incorrecta**: la palabra «pago» activa la FAQ de formas de pago | Correcta (239,70 €), pero calculada por el propio modelo, sin herramienta |
| 3 | Convierte 250 USD a EUR | Correcta | Correcta; añade «tipo de cambio vigente», aunque la tasa es fija |
| 4 | ¿Cuántos euros son doscientas libras? | No la entiende (no lee números escritos con letras) | Correcta (234 €) |
| 5 | ¿Hay stock de la RTX 4060? | Correcta (3 unidades) | Correcta, con relleno comercial («el stock es limitado…») |
| 6 | Necesito 27 teclados, ¿los tenéis? | No la entiende | Correcta: consulta 25 y razona que faltan 2 |
| 7 | ¿Cuál es la política de devoluciones? | Correcta (FAQ) | **No consulta la FAQ** y añade condiciones inventadas (embalaje original, productos de higiene…) |
| 8 | ¿Qué hora es? | Correcta | Correcta |
| 9 | Hola, ¿quién eres? | Correcta («Soy NEXO») | **Incorrecta**: responde «Soy ChatGPT, desarrollado por OpenAI» |
| 10 | Diferencia entre SSD y disco duro | No sabe responder | Correcta |

## Conclusiones

1. **El LLM entiende el lenguaje natural; las reglas, solo patrones.** El LLM resolvió las cuatro preguntas escritas de forma natural (2, 4, 6 y 10) y ModeloReglas no resolvió ninguna. Las reglas fallan en cuanto la pregunta se aleja del patrón: «doscientas» en vez de «200», o «necesito 27 teclados» en vez de «stock de teclados».

2. **Las reglas son predecibles, pero se equivocan con total seguridad.** En la pregunta 2, la palabra «pago» bastó para que ModeloReglas contestara las formas de pago a una pregunta de cálculo. Un sistema de reglas no sabe cuándo no sabe: o acierta el patrón o responde otra cosa. Su ventaja es que el mismo texto siempre da la misma respuesta, sin coste y en menos de 10 ms, lo que lo hace fácil de probar.

3. **El LLM puede inventar datos de la empresa si no usa las herramientas.** En la pregunta 7 respondió de memoria en lugar de consultar la FAQ: acertó los 30 días, pero añadió condiciones que TechNova no ha definido. En la pregunta 9 se presentó como ChatGPT porque nada en la instrucción le dice que es NEXO. El *tool calling* solo protege si el modelo decide llamar a la herramienta. Para un uso real habría que reforzar la instrucción de sistema (identidad de NEXO y «consulta siempre la FAQ para políticas de la tienda») y repetir la comparación.

4. **Con datos que el modelo no puede conocer, el LLM sí delega bien.** En stock, hora y tipos de cambio (preguntas 3, 4, 5, 6 y 8) llamó a la herramienta correcta en todos los casos y usó su resultado. En la 6 combinó el dato (25 unidades) con la petición (27) para dar una respuesta útil, algo imposible con reglas. Aun así, adorna los resultados con frases que no salen de los datos («tipo de cambio vigente», «el stock es limitado»).

5. **La flexibilidad del LLM se paga en tiempo, tokens y dependencia externa.** Cada respuesta tardó de media 0,87 s frente a menos de 10 ms, y gastó entre 75 y 359 tokens de salida. Son 1630 tokens y unos 0,013 $ en 10 preguntas (con la tarifa estimada de `LLM_COST_PER_1K_OUTPUT`), registrados en `uso.csv`. Además necesita clave, conexión y reintentos ante 429/5xx. La mejor opción para NEXO es combinar ambos: el LLM para entender la pregunta y las herramientas, deterministas, como única fuente de los datos de la tienda.

## Limitaciones de esta comparación

- Es una sola ejecución con `temperature=0.7`: el LLM puede responder distinto en otra ejecución. ModeloReglas siempre responde igual.
- Diez preguntas no son una muestra estadística; sirven para ver tipos de fallo, no para dar porcentajes fiables.
- El coste es una estimación con la tarifa configurada en `.env`, no la factura del proveedor.
- La comparación se ejecutó con la corrección de plurales del buscador de la FAQ (revisión 22). Antes de ella, ModeloReglas tampoco encontraba «devoluciones».
