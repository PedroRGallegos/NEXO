# Resultados de la comparación ModeloReglas frente a ModeloLLM

Generado por `python comparar_modelos.py` el 08/12/2026 a las 14:06. Modelo LLM: `openai/gpt-oss-120b`.
Este fichero se sobrescribe en cada ejecución; las conclusiones están en `COMPARACION_MODELOS.md`.

## Resumen

| Modelo | Herramienta correcta | Resueltas | Errores | Tiempo medio (s) | Tokens de salida | Coste estimado |
|---|---|---|---|---|---|---|
| reglas | 7/10 | 6/10 | 0 | 0.00 | - | - |
| llm | 8/10 | 8/10 | 0 | 0.87 | 1630 | 0.013040 $ |

«Herramienta correcta» significa que usó la herramienta esperada o, en saludo y pregunta abierta, que respondió sin herramientas. «Resuelta» exige además que la respuesta no sea una de las frases con las que NEXO admite que no lo sabe («No estoy seguro…», «No he encontrado…»). Ninguna de las dos mide si el texto es bueno: eso se valora leyendo las respuestas.

## Detalle

| # | Categoría | Modelo | Herramientas | ¿Correcta? | ¿Resuelta? | s | Tokens | Respuesta |
|---|---|---|---|---|---|---|---|---|
| 1 | cálculo | llm | calculadora | sí | sí | 0.85 | 106 | - El resultado de multiplicar 3 por 79.9 es 239.7. Esta es la respuesta exacta solicitada. |
| 1 | cálculo | reglas | calculadora | sí | sí | 0.00 | - | El resultado es 3 * 79.9 = 239.7. ¿Necesitas algo más? |
| 2 | cálculo en lenguaje natural | llm | - | no | no | 0.59 | 108 | - Precio unitario: 79,90 € - Cantidad: 3 teclados Multiplicamos el precio por la cantidad: 79,90 € × 3 = 239,70 €. Por lo tanto, pagarás un total de 239,70 eur… |
| 2 | cálculo en lenguaje natural | reglas | buscador_faq | no | no | 0.00 | - | Según nuestra información: Aceptamos tarjeta, Bizum y PayPal. |
| 3 | conversión | llm | conversor_moneda | sí | sí | 1.15 | 119 | - 250 USD equivalen a 230.00 EUR. Esta es la cantidad resultante tras aplicar el tipo de cambio vigente en el momento de la conversión. |
| 3 | conversión | reglas | conversor_moneda | sí | sí | 0.00 | - | 250 USD = 230.00 EUR. |
| 4 | conversión en lenguaje natural | llm | conversor_moneda | sí | sí | 1.53 | 152 | - Según el conversor de divisas, 200 libras esterlinas (GBP) equivalen a 234,00 euros (EUR). - Por lo tanto, doscientas libras son 234 euros. Esta es la cantid… |
| 4 | conversión en lenguaje natural | reglas | - | no | no | 0.00 | - | ¿Qué cantidad quieres convertir? |
| 5 | stock | llm | consulta_stock | sí | sí | 0.79 | 140 | - Sí, la tarjeta gráfica RTX 4060 está disponible. - Actualmente contamos con 3 unidades en stock. - Puedes realizar el pedido a través de nuestra tienda onlin… |
| 5 | stock | reglas | consulta_stock | sí | sí | 0.00 | - | Tarjeta gráfica RTX 4060: 3 unidades en stock. |
| 6 | stock en lenguaje natural | llm | consulta_stock | sí | sí | 1.00 | 185 | - Actualmente tenemos 25 teclados mecánicos en stock. - Necesitas 27, por lo que faltan 2 unidades para cubrir tu pedido completo. - Podemos enviarte los 25 di… |
| 6 | stock en lenguaje natural | reglas | - | no | no | 0.00 | - | No estoy seguro, ¿puedes reformularlo? |
| 7 | FAQ | llm | - | no | no | 1.06 | 359 | - La política de devoluciones de TechNova permite devolver productos dentro de los 30 días naturales a partir de la fecha de entrega, siempre que cumplan con l… |
| 7 | FAQ | reglas | buscador_faq | sí | sí | 0.00 | - | Según nuestra información: Tienes 30 días para devolver el producto sin dar explicaciones. |
| 8 | hora | llm | reloj | sí | sí | 0.41 | 75 | Son las 14:06 del martes 8 de diciembre de 2026. |
| 8 | hora | reglas | reloj | sí | sí | 0.00 | - | Hoy es martes 8 de diciembre de 2026 y son las 14:06. |
| 9 | saludo | llm | - | sí | sí | 0.69 | 271 | Soy ChatGPT, un modelo de inteligencia artificial desarrollado por OpenAI. Mi función es ayudar a responder preguntas, ofrecer explicaciones, redactar textos, … |
| 9 | saludo | reglas | - | sí | sí | 0.00 | - | ¡Hola! Soy NEXO, ¿en qué te ayudo? |
| 10 | pregunta abierta | llm | - | sí | sí | 0.64 | 115 | Un SSD (unidad de estado sólido) almacena datos en chips de memoria flash, lo que le permite leer y escribir mucho más rápido y sin partes móviles, mientras qu… |
| 10 | pregunta abierta | reglas | - | sí | no | 0.00 | - | No estoy seguro, ¿puedes reformularlo? |

## Preguntas

1. ¿Cuánto es 3 * 79.9?
2. Si compro tres teclados a 79,90 euros cada uno, ¿cuánto pago en total?
3. Convierte 250 USD a EUR
4. ¿Cuántos euros son doscientas libras?
5. ¿Hay stock de la tarjeta gráfica RTX 4060?
6. Necesito 27 teclados mecánicos para la oficina, ¿los tenéis?
7. ¿Cuál es la política de devoluciones?
8. ¿Qué hora es?
9. Hola, ¿quién eres?
10. ¿Qué diferencia hay entre un SSD y un disco duro? Responde en dos frases.
