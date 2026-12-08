"""Herramientas que el agente puede ejecutar.

Todas heredan de ``Herramienta`` y sobrescriben ``ejecutar()``. El agente las
usa por polimorfismo: nunca necesita saber cuál es cuál.
"""

import copy
import math
import operator
import re
from datetime import datetime
from typing import Callable

from dominio.excepciones import ArgumentosInvalidos
from dominio.texto import palabras

NO_ENCONTRADO = "No encontrado"


def _a_numero(valor, nombre: str) -> float:
    """Convierte ``valor`` en un número finito o lanza ``ArgumentosInvalidos``.

    Admite textos como ``"79,9"``, ``"-5"``, ``"−5"`` (signo menos tipográfico) o ``"1e5"``.
    """
    if isinstance(valor, bool):
        raise ArgumentosInvalidos(f"El argumento '{nombre}' debe ser un número, no {valor!r}.")
    if isinstance(valor, str):
        valor = valor.strip().replace("−", "-").replace(",", ".")
    try:
        numero = float(valor)
    except (TypeError, ValueError):
        raise ArgumentosInvalidos(
            f"El argumento '{nombre}' debe ser un número, no {valor!r}."
        ) from None
    if not math.isfinite(numero):
        raise ArgumentosInvalidos(f"El argumento '{nombre}' no es un número válido.")
    return numero


def _formatear_numero(numero: float) -> str:
    """Formato legible: 12.0 -> '12'; 239.70000000000002 -> '239.7'."""
    numero = round(numero, 10)
    if numero == int(numero):
        return str(int(numero))
    return f"{numero:.10f}".rstrip("0").rstrip(".")


# --- Extracción de operaciones del texto libre (sin eval) ------------------------------------
# Número: entero o decimal (punto o coma) con exponente opcional: 3 · 79,9 · 2.5 · 1e5 · 1,5E-3
_NUMERO = r"\d+(?:[.,]\d+)?(?:[eE][+-]?\d+)?"
# Fechas y similares (2024-05-01, 01/05/2024, 1-5-24): tres grupos unidos por el mismo - o /,
# sin espacios. No son restas ni divisiones: se tapan antes de buscar la operación.
_PATRON_FECHA = re.compile(r"(?<![\w.,])\d{1,4}([-/])\d{1,2}\1\d{1,4}(?!\d)")
# a OP b. El signo de ``a`` solo cuenta si no va pegado a algo anterior («5-3» es 5 - 3);
# ``b`` admite signo propio («3 * -2», «10 - -4»).
_PATRON_OPERACION = re.compile(
    rf"(?<![\w.,])(?P<a>[-−]?{_NUMERO})\s*(?P<op>[-+*/x×÷−])\s*(?P<b>[-−]?{_NUMERO})(?![\w.,]*\d)",
    re.IGNORECASE,
)
_OPERADOR_CANONICO = {"x": "*", "X": "*", "×": "*", "÷": "/", "−": "-"}


def convertir_numero(texto: str) -> int | float:
    """'3' -> 3, '79,9' -> 79.9, '-5' -> -5, '1e5' -> 100000. Lanza ``ValueError`` si no es un número."""
    numero = float(texto.strip().replace("−", "-").replace(",", "."))
    return int(numero) if numero.is_integer() else numero


def extraer_operacion(texto: str) -> tuple[int | float, str, int | float] | None:
    """Primera operación ``a OP b`` escrita en ``texto``, como ``(a, operacion, b)``; ``None`` si no hay.

    Sin ``eval``: se reconoce con expresiones regulares. Entiende negativos (``-5 + 3``),
    notación científica (``1e5 * 2``) y no confunde fechas como ``2024-05-01`` con restas.
    """
    if not isinstance(texto, str):
        return None
    sin_fechas = _PATRON_FECHA.sub(" ", texto)
    coincidencia = _PATRON_OPERACION.search(sin_fechas)
    if coincidencia is None:
        return None
    simbolo = coincidencia.group("op")
    operacion = _OPERADOR_CANONICO.get(simbolo, simbolo)
    try:
        a = convertir_numero(coincidencia.group("a"))
        b = convertir_numero(coincidencia.group("b"))
    except (ValueError, OverflowError):
        return None
    return a, operacion, b


def _mejor_coincidencia(texto: str, catalogo: dict):
    """Clave del catálogo que más palabras comparte con ``texto`` (``None`` si ninguna).

    Las claves del catálogo son cadenas de palabras normalizadas separadas por espacios.
    """
    palabras_texto = set(palabras(texto))
    mejor_clave, mejor_puntuacion = None, 0
    for clave in catalogo:
        # Cuenta también los plurales («devoluciones» coincide con «devolucion»), como en el stock.
        puntuacion = sum(_aparece(palabra, palabras_texto) for palabra in set(clave.split()))
        if puntuacion > mejor_puntuacion:
            mejor_clave, mejor_puntuacion = clave, puntuacion
    return mejor_clave


class Herramienta:
    """Clase base de todas las herramientas que puede usar el agente.

    ``parametros`` describe los argumentos de ``ejecutar()`` como propiedades de JSON Schema;
    con ellos ``esquema()`` produce el formato que piden las APIs de *tool calling*.
    """

    def __init__(self, nombre, descripcion, parametros=None, requeridos=None):
        self.nombre = nombre
        self.descripcion = descripcion
        self._parametros = dict(parametros or {})
        self._requeridos = list(self._parametros if requeridos is None else requeridos)

    def ejecutar(self, **kwargs) -> str:
        raise NotImplementedError("Cada herramienta debe implementar ejecutar()")

    def esquema(self) -> dict:
        """Descripción de la herramienta en formato JSON Schema (tool calling / MCP)."""
        return {
            "name": self.nombre,
            "description": self.descripcion,
            "input_schema": {
                "type": "object",
                "properties": copy.deepcopy(self._parametros),
                "required": list(self._requeridos),
            },
        }

    def __str__(self):
        return f"🔧 {self.nombre}: {self.descripcion}"


class Calculadora(Herramienta):
    """Operaciones aritméticas básicas entre dos números."""

    OPERACIONES = {
        "+": operator.add,
        "-": operator.sub,
        "*": operator.mul,
        "/": operator.truediv,
    }

    def __init__(self):
        super().__init__(
            "calculadora",
            "Suma, resta, multiplica o divide dos números (+ - * /).",
            parametros={
                "a": {"type": "number", "description": "Primer operando."},
                "b": {"type": "number", "description": "Segundo operando."},
                "operacion": {"type": "string", "enum": list(self.OPERACIONES), "description": "Operación."},
            },
        )

    def ejecutar(self, a=None, b=None, operacion=None, **_) -> str:
        if a is None or b is None or operacion is None:
            raise ArgumentosInvalidos("Faltan argumentos: se necesitan 'a', 'b' y 'operacion'.")
        if operacion not in self.OPERACIONES:
            raise ArgumentosInvalidos(
                f"Operación '{operacion}' no soportada. Usa una de: {' '.join(self.OPERACIONES)}"
            )
        x = _a_numero(a, "a")
        y = _a_numero(b, "b")
        if operacion == "/" and y == 0:
            raise ArgumentosInvalidos("No se puede dividir entre 0.")
        resultado = self.OPERACIONES[operacion](x, y)
        if not math.isfinite(resultado):
            raise ArgumentosInvalidos("El resultado es demasiado grande.")
        return f"{_formatear_numero(x)} {operacion} {_formatear_numero(y)} = {_formatear_numero(resultado)}"


class ConversorMoneda(Herramienta):
    """Convierte una cantidad entre EUR, USD, GBP y JPY."""

    TASAS_A_EUR = {"EUR": 1.0, "USD": 0.92, "GBP": 1.17, "JPY": 0.0062}

    def __init__(self):
        monedas = sorted(self.TASAS_A_EUR)
        super().__init__(
            "conversor_moneda",
            "Convierte una cantidad entre EUR, USD, GBP y JPY.",
            parametros={
                "cantidad": {"type": "number", "minimum": 0, "description": "Importe a convertir."},
                "origen": {"type": "string", "enum": monedas, "description": "Moneda de origen."},
                "destino": {"type": "string", "enum": monedas, "description": "Moneda de destino."},
            },
        )

    def _validar_moneda(self, codigo, nombre: str) -> str:
        if not isinstance(codigo, str) or codigo.strip().upper() not in self.TASAS_A_EUR:
            disponibles = ", ".join(sorted(self.TASAS_A_EUR))
            raise ArgumentosInvalidos(
                f"Moneda desconocida en '{nombre}': {codigo!r}. Disponibles: {disponibles}."
            )
        return codigo.strip().upper()

    def ejecutar(self, cantidad=None, origen=None, destino=None, **_) -> str:
        if cantidad is None or origen is None or destino is None:
            raise ArgumentosInvalidos("Faltan argumentos: se necesitan 'cantidad', 'origen' y 'destino'.")
        importe = _a_numero(cantidad, "cantidad")
        if importe < 0:
            raise ArgumentosInvalidos("La cantidad no puede ser negativa.")
        origen = self._validar_moneda(origen, "origen")
        destino = self._validar_moneda(destino, "destino")
        en_euros = importe * self.TASAS_A_EUR[origen]
        convertido = en_euros / self.TASAS_A_EUR[destino]
        return f"{_formatear_numero(importe)} {origen} = {convertido:.2f} {destino}"


class BuscadorFAQ(Herramienta):
    """Devuelve la respuesta de la FAQ que más palabras comparte con la pregunta (un RAG en miniatura)."""

    FAQ = {
        "envio plazo dias tarda": "Los envíos tardan 24-48 h en península y 3-5 días en islas.",
        "devolucion devolver garantia": "Tienes 30 días para devolver el producto sin dar explicaciones.",
        "horario atencion abierto": "Atendemos de lunes a viernes de 9:00 a 18:00.",
        "pago tarjeta bizum paypal": "Aceptamos tarjeta, Bizum y PayPal.",
    }

    def __init__(self):
        super().__init__(
            "buscador_faq",
            "Busca la respuesta oficial de TechNova sobre envíos, devoluciones, horario o formas de pago.",
            parametros={"pregunta": {"type": "string", "description": "Pregunta del cliente."}},
        )

    def ejecutar(self, pregunta=None, **_) -> str:
        if not isinstance(pregunta, str) or not pregunta.strip():
            raise ArgumentosInvalidos("Falta el argumento 'pregunta' (texto no vacío).")
        clave = _mejor_coincidencia(pregunta, self.FAQ)
        return NO_ENCONTRADO if clave is None else self.FAQ[clave]


_UNIDADES = {"tb", "gb", "mb"}  # «1 TB» se lee como «1tb», igual que en las claves del catálogo
_SINONIMOS = {"gpu": "grafica", "disco": "ssd", "memoria": "ram", "pantalla": "monitor"}


def _fichas(texto: str) -> list[str]:
    """Palabras normalizadas, con cada cantidad unida a su unidad y los sinónimos resueltos."""
    lista = palabras(texto)
    fichas: list[str] = []
    i = 0
    while i < len(lista):
        actual = lista[i]
        if actual.isdigit() and i + 1 < len(lista) and lista[i + 1] in _UNIDADES:
            actual += lista[i + 1]
            i += 1
        fichas.append(_SINONIMOS.get(actual, actual))
        i += 1
    return fichas


def _aparece(ficha_clave: str, fichas_texto: set[str]) -> bool:
    """La palabra de la clave está en el texto, también en plural («teclados», «monitores»)."""
    return any(f in fichas_texto for f in (ficha_clave, ficha_clave + "s", ficha_clave + "es"))


def _mejor_producto(texto: str, catalogo: dict):
    """Clave del catálogo que MEJOR encaja con ``texto`` (``None`` si ninguna o si hay empate).

    Cada palabra de la clave que aparece en el texto suma 1 punto (0,5 si es solo un número,
    porque «27» o «16» distinguen poco). A igual puntuación gana la clave cubierta en mayor
    proporción. Si dos productos quedan exactamente empatados, la pregunta es ambigua.
    """
    fichas_texto = set(_fichas(texto))
    puntuaciones = []
    for clave in catalogo:
        fichas_clave = clave.split()
        acertadas = [f for f in fichas_clave if _aparece(f, fichas_texto)]
        puntos = sum(0.5 if f.isdigit() else 1.0 for f in acertadas)
        if puntos > 0:
            puntuaciones.append(((puntos, len(acertadas) / len(fichas_clave)), clave))
    if not puntuaciones:
        return None
    puntuaciones.sort(key=lambda par: par[0], reverse=True)
    if len(puntuaciones) > 1 and puntuaciones[0][0] == puntuaciones[1][0]:
        return None  # ambiguo: mejor no adivinar
    return puntuaciones[0][1]


class ConsultaStock(Herramienta):
    """Consulta las unidades disponibles de un producto del catálogo."""

    # clave de búsqueda (palabras normalizadas) -> (nombre para mostrar, unidades)
    STOCK = {
        "ssd 1tb": ("SSD 1 TB", 14),
        "ram ddr5 16gb": ("RAM DDR5 16 GB", 0),
        "tarjeta grafica rtx 4060": ("Tarjeta gráfica RTX 4060", 3),
        "monitor 27 pulgadas": ("Monitor 27 pulgadas", 7),
        "teclado mecanico": ("Teclado mecánico", 25),
    }

    def __init__(self):
        super().__init__(
            "consulta_stock",
            "Consulta las unidades en stock de un producto.",
            parametros={"producto": {"type": "string", "description": "Nombre del producto."}},
        )

    def ejecutar(self, producto=None, **_) -> str:
        if not isinstance(producto, str) or not producto.strip():
            raise ArgumentosInvalidos("Falta el argumento 'producto' (texto no vacío).")
        clave = _mejor_producto(producto, self.STOCK)
        if clave is None:
            return NO_ENCONTRADO
        nombre, unidades = self.STOCK[clave]
        if unidades == 0:
            return f"{nombre}: agotado."
        return f"{nombre}: {unidades} {'unidad' if unidades == 1 else 'unidades'} en stock."


class Reloj(Herramienta):
    """Devuelve la fecha y la hora actuales (el reloj es inyectable para poder probarlo)."""

    DIAS = ("lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo")
    MESES = ("enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
             "agosto", "septiembre", "octubre", "noviembre", "diciembre")

    def __init__(self, reloj: Callable[[], datetime] = datetime.now):
        super().__init__("reloj", "Dice la fecha y la hora actuales.")
        self._reloj = reloj

    def ejecutar(self, **_) -> str:
        ahora = self._reloj()
        return (
            f"Hoy es {self.DIAS[ahora.weekday()]} {ahora.day} de {self.MESES[ahora.month - 1]} "
            f"de {ahora.year} y son las {ahora:%H:%M}."
        )
