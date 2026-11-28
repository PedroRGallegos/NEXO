"""Registro de uso de herramientas en un CSV (observabilidad básica del agente).

Las cinco primeras columnas son, en el mismo orden, la cabecera que pide el enunciado de NEXO
(«RegistroUso»: ``fecha,herramienta,argumentos,exito,milisegundos``). Detrás van las columnas del
registro de tokens y coste del LLM (actividad del Tema 2: ``timestamp,question,output_tokens,cost``).
Cada fila rellena solo su bloque: las de herramienta dejan vacío el del LLM y al revés.
"""

import csv
import math
from datetime import datetime
from pathlib import Path
from threading import Lock

from dominio.excepciones import ErrorPersistencia

CAMPOS_HERRAMIENTA = ("fecha", "herramienta", "argumentos", "exito", "milisegundos")
CAMPOS_LLM = ("timestamp", "question", "output_tokens", "cost")


class RegistroUso:
    """Añade una fila a ``uso.csv`` cada vez que se ejecuta una herramienta (o responde el LLM)."""

    CAMPOS = CAMPOS_HERRAMIENTA + CAMPOS_LLM
    # Esquemas antiguos que se migran solos al actual conservando sus filas:
    CAMPOS_ANTERIORES = CAMPOS_HERRAMIENTA  # el original del enunciado (sin LLM)
    ESQUEMAS_CONOCIDOS = (CAMPOS_HERRAMIENTA, CAMPOS_LLM + CAMPOS_HERRAMIENTA)  # el 2.º: versión previa

    def __init__(self, ruta="datos/uso.csv"):
        self._ruta = Path(ruta)
        self._lock = Lock()
        try:
            self._ruta.parent.mkdir(parents=True, exist_ok=True)
            self._preparar_archivo()
        except (OSError, csv.Error) as error:
            raise ErrorPersistencia(f"No se puede preparar el registro de uso: {error}") from error

    def registrar(self, herramienta: str, argumentos: dict, exito: bool, milisegundos: float) -> None:
        fila = {
            "fecha": datetime.now().isoformat(timespec="seconds"),
            "herramienta": herramienta,
            "argumentos": str(argumentos),
            "exito": bool(exito),
            "milisegundos": round(milisegundos, 2),
        }
        try:
            self._anexar(fila)
        except OSError as error:
            raise ErrorPersistencia(f"No se pudo escribir en el registro de uso: {error}") from error

    def registrar_llm(self, pregunta: str, tokens_salida: int, coste: float) -> None:
        fila = {
            "timestamp": datetime.now().isoformat(timespec="seconds"),
            "question": pregunta,
            "output_tokens": tokens_salida,
            "cost": f"{coste:.6f}",
        }
        try:
            self._anexar(fila)
        except OSError as error:
            raise ErrorPersistencia(f"No se pudo escribir el uso del modelo: {error}") from error

    def _preparar_archivo(self) -> None:
        if not self._ruta.exists() or self._ruta.stat().st_size == 0:
            self._escribir_desde_cero([])
            return

        with self._ruta.open("r", newline="", encoding="utf-8", errors="replace") as fichero:
            lector = csv.DictReader(fichero)
            campos = tuple(lector.fieldnames or ())
            filas = list(lector) if campos in self.ESQUEMAS_CONOCIDOS else []
        if campos == self.CAMPOS:
            return
        if campos not in self.ESQUEMAS_CONOCIDOS:
            # Cabecera desconocida: se aparta el fichero (sin borrar nada) y se empieza uno nuevo,
            # para que un CSV ajeno o dañado no impida arrancar.
            marca = datetime.now().strftime("%Y%m%d%H%M%S%f")
            self._ruta.replace(self._ruta.with_name(f"{self._ruta.name}.{marca}.bak"))
            self._escribir_desde_cero([])
            return
        self._escribir_desde_cero(filas)  # migración: mismas filas, columnas en el orden actual

    def _escribir_desde_cero(self, filas: list[dict]) -> None:
        """Escritura atómica de la cabecera actual y ``filas`` (las columnas que falten quedan vacías)."""
        temporal = self._ruta.with_suffix(self._ruta.suffix + ".tmp")
        with temporal.open("w", newline="", encoding="utf-8") as fichero:
            escritor = csv.DictWriter(fichero, fieldnames=self.CAMPOS, restval="", extrasaction="ignore")
            escritor.writeheader()
            escritor.writerows(filas)
        temporal.replace(self._ruta)

    def _anexar(self, fila: dict) -> None:
        with self._lock, self._ruta.open("a", newline="", encoding="utf-8") as fichero:
            csv.DictWriter(fichero, fieldnames=self.CAMPOS, restval="").writerow(fila)

    def _filas(self):
        with self._ruta.open("r", newline="", encoding="utf-8", errors="replace") as fichero:
            yield from csv.DictReader(fichero)

    def resumen(self) -> dict:
        """``{herramienta: {"usos": n, "fallos": m}}`` a partir del CSV.

        Solo cuentan las filas de herramienta bien formadas (``exito`` es ``True`` o ``False``):
        las del LLM y las filas raras se ignoran.
        """
        resumen: dict[str, dict[str, int]] = {}
        if not self._ruta.exists():
            return resumen
        try:
            for fila in self._filas():
                nombre = fila.get("herramienta")
                exito = fila.get("exito")
                if not isinstance(nombre, str) or not nombre or exito not in ("True", "False"):
                    continue
                datos = resumen.setdefault(nombre, {"usos": 0, "fallos": 0})
                datos["usos"] += 1
                if exito != "True":
                    datos["fallos"] += 1
        except (OSError, csv.Error) as error:
            raise ErrorPersistencia(f"No se pudo leer el registro de uso: {error}") from error
        return resumen

    def resumen_llm(self) -> dict:
        """Totales reales de tokens de salida y coste registrados para el LLM."""
        tokens_salida = 0
        coste = 0.0
        if not self._ruta.exists():
            return {"output_tokens": 0, "cost": 0.0}
        try:
            for fila in self._filas():
                if not fila.get("question"):
                    continue
                try:
                    tokens = int(fila["output_tokens"])
                    importe = float(fila["cost"])
                except (KeyError, TypeError, ValueError, OverflowError):
                    continue  # una fila dañada no debe tumbar las estadísticas
                if not math.isfinite(importe) or tokens < 0 or importe < 0:
                    continue
                tokens_salida += tokens
                coste += importe
        except (OSError, csv.Error) as error:
            raise ErrorPersistencia(f"No se pudo leer el uso del modelo: {error}") from error
        return {"output_tokens": tokens_salida, "cost": round(coste, 6)}
