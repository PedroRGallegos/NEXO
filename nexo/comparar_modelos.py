"""Compara ModeloReglas y ModeloLLM con las mismas 10 preguntas.

Uso (desde la carpeta nexo):
    python comparar_modelos.py               ambos modelos (el LLM necesita LLM_API_KEY en .env)
    python comparar_modelos.py --solo-reglas  solo ModeloReglas, sin conexión

Cada pregunta se hace en una conversación nueva, para que ninguna respuesta dependa de la anterior.
Por cada pregunta y modelo se mide: herramienta usada (y si es la esperada), tiempo, tokens y coste
(solo el LLM) y la respuesta. Resultados:
    datos/comparacion_modelos.csv      datos completos (no se sube a git)
    docs/RESULTADOS_COMPARACION.md     tabla para el informe (se sobrescribe en cada ejecución)
Los tokens y el coste del LLM también se anotan en datos/uso.csv, como en el uso normal.
"""

import csv
import os
import sys
import time
from datetime import datetime
from pathlib import Path

from dominio.excepciones import ErrorAgente
from dominio.modelos import ModeloLLM, ModeloReglas, PeticionInvalida
from main import DIRECTORIO_DATOS, construir_herramientas
from persistencia.registro_uso import RegistroUso
from servicios.agente import Agente

RAIZ = Path(__file__).resolve().parent
RUTA_CSV = DIRECTORIO_DATOS / "comparacion_modelos.csv"
RUTA_MD = RAIZ / "docs" / "RESULTADOS_COMPARACION.md"

# (categoría, pregunta, herramienta esperada o None si debe responder sin herramientas)
PREGUNTAS = [
    ("cálculo", "¿Cuánto es 3 * 79.9?", "calculadora"),
    ("cálculo en lenguaje natural", "Si compro tres teclados a 79,90 euros cada uno, ¿cuánto pago en total?", "calculadora"),
    ("conversión", "Convierte 250 USD a EUR", "conversor_moneda"),
    ("conversión en lenguaje natural", "¿Cuántos euros son doscientas libras?", "conversor_moneda"),
    ("stock", "¿Hay stock de la tarjeta gráfica RTX 4060?", "consulta_stock"),
    ("stock en lenguaje natural", "Necesito 27 teclados mecánicos para la oficina, ¿los tenéis?", "consulta_stock"),
    ("FAQ", "¿Cuál es la política de devoluciones?", "buscador_faq"),
    ("hora", "¿Qué hora es?", "reloj"),
    ("saludo", "Hola, ¿quién eres?", None),
    ("pregunta abierta", "¿Qué diferencia hay entre un SSD y un disco duro? Responde en dos frases.", None),
]

CAMPOS = [
    "modelo", "n", "categoria", "pregunta", "herramienta_esperada", "herramientas_usadas",
    "acierto_herramienta", "resuelta", "segundos", "tokens_salida", "coste", "respuesta", "error",
]

# Comienzos de las respuestas con las que NEXO admite que no ha resuelto la pregunta
# (ModeloReglas y el agente). Si la respuesta empieza así, la pregunta no cuenta como resuelta.
SIN_RESOLVER = (
    "No estoy seguro",
    "No he encontrado",
    "¿Qué cantidad",
    "No he conseguido completar",
    "Lo siento, no he podido",
)


def hacer_pregunta(modelo, pregunta: str, esperada: str | None, uso: list) -> dict:
    """Hace una pregunta en una conversación nueva y devuelve las métricas."""
    agente = Agente(modelo, construir_herramientas())
    uso.clear()
    inicio = time.perf_counter()
    respuesta, error = "", ""
    try:
        respuesta = agente.procesar(pregunta)
    except (ErrorAgente, PeticionInvalida) as fallo:
        error = str(fallo)
    segundos = time.perf_counter() - inicio
    usadas = [nombre for nombre, _ in agente.llamadas_realizadas]
    acierto = (esperada in usadas) if esperada else not usadas
    resuelta = acierto and not error and not respuesta.strip().startswith(SIN_RESOLVER)
    return {
        "herramientas_usadas": " + ".join(usadas) or "-",
        "acierto_herramienta": "sí" if acierto and not error else "no",
        "resuelta": "sí" if resuelta else "no",
        "segundos": f"{segundos:.2f}",
        "tokens_salida": sum(t for t, _ in uso) if uso else "",
        "coste": f"{sum(c for _, c in uso):.6f}" if uso else "",
        "respuesta": " ".join(respuesta.split()),
        "error": error,
    }


def construir_llm(registro: RegistroUso, uso: list) -> ModeloLLM:
    def registrar(pregunta: str, tokens: int, coste: float) -> None:
        uso.append((tokens, coste))
        registro.registrar_llm(pregunta, tokens, coste)

    return ModeloLLM(registrar_uso=registrar)


def resumen(filas: list[dict]) -> list[str]:
    lineas = ["| Modelo | Herramienta correcta | Resueltas | Errores | Tiempo medio (s) | Tokens de salida | Coste estimado |",
              "|---|---|---|---|---|---|---|"]
    for modelo in dict.fromkeys(f["modelo"] for f in filas):
        propias = [f for f in filas if f["modelo"] == modelo]
        aciertos = sum(f["acierto_herramienta"] == "sí" for f in propias)
        resueltas = sum(f["resuelta"] == "sí" for f in propias)
        errores = sum(bool(f["error"]) for f in propias)
        media = sum(float(f["segundos"]) for f in propias) / len(propias)
        tokens = sum(int(f["tokens_salida"]) for f in propias if f["tokens_salida"] != "")
        coste = sum(float(f["coste"]) for f in propias if f["coste"] != "")
        lineas.append(
            f"| {modelo} | {aciertos}/{len(propias)} | {resueltas}/{len(propias)} | {errores} | {media:.2f} | "
            f"{tokens if tokens else '-'} | {f'{coste:.6f} $' if coste else '-'} |"
        )
    return lineas


def escribir_markdown(filas: list[dict], nombre_llm: str | None) -> None:
    def celda(texto: str, maximo: int = 160) -> str:
        texto = str(texto).replace("|", "\\|")
        return texto if len(texto) <= maximo else texto[: maximo - 1] + "…"

    lineas = [
        "# Resultados de la comparación ModeloReglas frente a ModeloLLM",
        "",
        f"Generado por `python comparar_modelos.py` el {datetime.now():%d/%m/%Y a las %H:%M}."
        + (f" Modelo LLM: `{nombre_llm}`." if nombre_llm else " Solo se ejecutó ModeloReglas."),
        "Este fichero se sobrescribe en cada ejecución; las conclusiones están en `COMPARACION_MODELOS.md`.",
        "",
        "## Resumen",
        "",
        *resumen(filas),
        "",
        "«Herramienta correcta» significa que usó la herramienta esperada o, en saludo y pregunta abierta, "
        "que respondió sin herramientas. «Resuelta» exige además que la respuesta no sea una de las "
        "frases con las que NEXO admite que no lo sabe («No estoy seguro…», «No he encontrado…»). "
        "Ninguna de las dos mide si el texto es bueno: eso se valora leyendo las respuestas.",
        "",
        "## Detalle",
        "",
        "| # | Categoría | Modelo | Herramientas | ¿Correcta? | ¿Resuelta? | s | Tokens | Respuesta |",
        "|---|---|---|---|---|---|---|---|---|",
    ]
    for f in sorted(filas, key=lambda f: (f["n"], f["modelo"])):
        texto = f"Error: {f['error']}" if f["error"] else f["respuesta"]
        lineas.append(
            f"| {f['n']} | {f['categoria']} | {f['modelo']} | {f['herramientas_usadas']} | "
            f"{f['acierto_herramienta']} | {f['resuelta']} | {f['segundos']} | {f['tokens_salida'] or '-'} | {celda(texto)} |"
        )
    lineas += ["", "## Preguntas", ""]
    lineas += [f"{n}. {pregunta}" for n, (_, pregunta, _) in enumerate(PREGUNTAS, 1)]
    RUTA_MD.write_text("\n".join(lineas) + "\n", encoding="utf-8")


def main() -> None:
    solo_reglas = "--solo-reglas" in sys.argv
    registro = RegistroUso(DIRECTORIO_DATOS / "uso.csv")
    uso_llm: list[tuple[int, float]] = []
    modelos = [("reglas", ModeloReglas())]
    if not solo_reglas:
        if not os.getenv("LLM_API_KEY", "").strip():
            print("No hay LLM_API_KEY en .env: se compara solo ModeloReglas (usa --solo-reglas para no ver este aviso).")
        else:
            modelos.append(("llm", construir_llm(registro, uso_llm)))

    filas = []
    for clave, modelo in modelos:
        print(f"\n== {modelo.nombre} ==")
        for n, (categoria, pregunta, esperada) in enumerate(PREGUNTAS, 1):
            datos = hacer_pregunta(modelo, pregunta, esperada, uso_llm if clave == "llm" else [])
            filas.append({"modelo": clave, "n": n, "categoria": categoria, "pregunta": pregunta,
                          "herramienta_esperada": esperada or "-", **datos})
            estado = f"ERROR {datos['error']}" if datos["error"] else datos["respuesta"][:70]
            print(f"{n:>2}. [{datos['resuelta']:>2}] {datos['segundos']:>6}s  {datos['herramientas_usadas']:<18} {estado}")

    DIRECTORIO_DATOS.mkdir(parents=True, exist_ok=True)
    with RUTA_CSV.open("w", newline="", encoding="utf-8") as fichero:
        escritor = csv.DictWriter(fichero, fieldnames=CAMPOS)
        escritor.writeheader()
        escritor.writerows(filas)
    nombre_llm = next((m.nombre for c, m in modelos if c == "llm"), None)
    escribir_markdown(filas, nombre_llm)
    print("\n" + "\n".join(resumen(filas)))
    print(f"\nDatos: {RUTA_CSV}\nTabla: {RUTA_MD}")


if __name__ == "__main__":
    main()
