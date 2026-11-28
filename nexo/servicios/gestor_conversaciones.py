"""Capa de servicios: varias conversaciones a la vez (lo que necesita una web).

El ``Agente`` maneja una sola conversación. El gestor crea un agente por conversación,
guarda en memoria como mucho ``max_agentes`` (caché LRU), los recupera de disco cuando
hace falta y serializa el acceso a cada uno (un agente no es seguro entre hilos).

Un agente en uso (dentro de ``acceso_exclusivo``/``usar``: procesando o esperando turno)
nunca se expulsa; mientras dure ese uso la caché puede pasar del tope temporalmente.
"""

import threading
from collections import OrderedDict
from collections.abc import Callable, Iterator
from contextlib import contextmanager

from dominio.excepciones import ErrorPersistencia, ModeloNoDisponible
from dominio.mensaje import Conversacion
from dominio.modelos import Modelo
from persistencia.repositorio_conversaciones import RepositorioConversaciones
from servicios.agente import Agente

TITULO_MAX = 40
MAX_AGENTES = 64  # agentes en memoria por defecto
_NOMBRES_NO_DISPONIBLES = {"llm": "ModeloLLM"}  # nombre público de los remotos aún sin instanciar


class GestorConversaciones:
    """Crea, recupera y guarda conversaciones; cada una con su propio ``Agente``."""

    def __init__(
        self,
        fabrica_agente: Callable[[], Agente],
        repositorio: RepositorioConversaciones,
        modelos: dict[str, Modelo],
        modelos_no_disponibles: dict[str, str] | None = None,
        max_agentes: int = MAX_AGENTES,
    ):
        if isinstance(max_agentes, bool) or not isinstance(max_agentes, int) or max_agentes < 1:
            raise ValueError("max_agentes debe ser un entero mayor o igual que 1.")
        self._max_agentes = max_agentes
        self._fabrica = fabrica_agente
        self._repositorio = repositorio
        self._modelos = modelos
        # id -> motivo de los modelos remotos que existen pero no se pueden usar (p. ej. sin clave)
        self._no_disponibles = {k: v for k, v in (modelos_no_disponibles or {}).items() if k not in modelos}
        self._referencia = fabrica_agente()  # solo para consultar herramientas y registro de uso
        self._agentes: OrderedDict[str, Agente] = OrderedDict()  # el usado hace más tiempo, primero
        self._cerrojos: dict[str, threading.Lock] = {}
        self._en_uso: dict[str, int] = {}  # id -> hilos dentro de acceso_exclusivo (o esperando turno)
        self._cerrojo_general = threading.Lock()
        self._version = 0  # sube con cada guardado o procesamiento: invalida cachés de lectura

    # --- Modelos ---------------------------------------------------------------
    @property
    def modelos(self) -> dict[str, Modelo]:
        return dict(self._modelos)

    def catalogo_modelos(self) -> list[dict]:
        """Todos los modelos conocidos (también los no disponibles), locales primero y remotos después."""
        locales, remotos = [], []
        for clave, modelo in self._modelos.items():
            entrada = {
                "id": clave,
                "nombre": type(modelo).__name__,
                "tipo": "remoto" if modelo.remoto else "local",
                "disponible": True,
                "motivo": None,
                "detalle": modelo.nombre if modelo.remoto else None,
            }
            (remotos if modelo.remoto else locales).append(entrada)
        for clave, motivo in self._no_disponibles.items():
            remotos.append(
                {"id": clave, "nombre": _NOMBRES_NO_DISPONIBLES.get(clave, clave), "tipo": "remoto",
                 "disponible": False, "motivo": motivo, "detalle": None}
            )
        return locales + remotos

    def id_modelo(self, agente: Agente) -> str:
        """Clave con la que se registró el modelo activo del agente."""
        return next((clave for clave, m in self._modelos.items() if m is agente.modelo), agente.nombre_modelo)

    def cambiar_modelo(self, agente: Agente, clave: str) -> None:
        modelo = self._modelos.get(clave)
        if modelo is None and clave in self._no_disponibles:
            raise ModeloNoDisponible(f"Modelo '{clave}' no disponible. {self._no_disponibles[clave]}")
        if modelo is None:
            raise ModeloNoDisponible(f"Modelo '{clave}' no disponible. Opciones: {', '.join(self._modelos)}.")
        agente.cambiar_modelo(modelo)

    def esquemas_herramientas(self) -> list[dict]:
        return self._referencia.esquemas_herramientas()

    def resumen_uso(self) -> dict:
        return self._referencia.resumen_uso()

    def resumen_uso_llm(self) -> dict:
        return self._referencia.resumen_uso_llm()

    # --- Caché de agentes --------------------------------------------------------
    @property
    def max_agentes(self) -> int:
        return self._max_agentes

    @property
    def version(self) -> int:
        """Marca que cambia cada vez que algo pudo modificar los datos guardados o el registro de uso."""
        return self._version

    def en_memoria(self) -> list[str]:
        """Ids de los agentes en caché, del usado hace más tiempo al más reciente."""
        with self._cerrojo_general:
            return list(self._agentes)

    def _recortar(self) -> None:
        """Expulsa los agentes menos usados hasta respetar el tope, saltándose los que están en uso.

        Se llama con ``_cerrojo_general`` tomado.
        """
        sobran = len(self._agentes) - self._max_agentes
        if sobran <= 0:
            return
        for id_conv in [i for i in self._agentes if not self._en_uso.get(i)][:sobran]:
            del self._agentes[id_conv]
            self._cerrojos.pop(id_conv, None)  # nadie lo tiene ni lo espera: no está en uso

    def _incrementar_version(self) -> None:
        with self._cerrojo_general:
            self._version += 1

    # --- Ciclo de vida -----------------------------------------------------------
    def crear(self) -> Agente:
        agente = self._fabrica()
        with self._cerrojo_general:
            self._agentes[agente.conversacion.id] = agente
            self._recortar()
        return agente

    def obtener(self, id_conv: str) -> Agente:
        """Agente de la conversación ``id_conv`` (de memoria o cargada de disco)."""
        with self._cerrojo_general:
            agente = self._agentes.get(id_conv)
            if agente is not None:
                self._agentes.move_to_end(id_conv)
                return agente
        conversacion = self._repositorio.cargar(id_conv)  # lanza ConversacionNoEncontrada
        agente = self._fabrica()
        agente.cargar_conversacion(conversacion)
        self._restaurar_modelo(agente)
        with self._cerrojo_general:
            agente = self._agentes.setdefault(id_conv, agente)
            self._agentes.move_to_end(id_conv)
            self._recortar()
            return agente

    def _restaurar_modelo(self, agente: Agente) -> None:
        """Al recargar de disco, vuelve al modelo del último mensaje que lo indique (si sigue disponible)."""
        for mensaje in reversed(agente.conversacion.get_mensajes()):
            clave = getattr(mensaje, "modelo", None)
            if clave:
                if clave in self._modelos:
                    agente.cambiar_modelo(self._modelos[clave])
                return

    @contextmanager
    def acceso_exclusivo(self, id_conv: str) -> Iterator[None]:
        """Bloquea la conversación mientras se procesa un mensaje (y la protege de la expulsión)."""
        with self._cerrojo_general:
            self._en_uso[id_conv] = self._en_uso.get(id_conv, 0) + 1
            cerrojo = self._cerrojos.setdefault(id_conv, threading.Lock())
        try:
            with cerrojo:
                yield
        finally:
            with self._cerrojo_general:
                self._version += 1
                restantes = self._en_uso[id_conv] - 1
                if restantes:
                    self._en_uso[id_conv] = restantes
                else:
                    del self._en_uso[id_conv]
                    if id_conv not in self._agentes:
                        self._cerrojos.pop(id_conv, None)
                    self._recortar()

    @contextmanager
    def usar(self, id_conv: str) -> Iterator[Agente]:
        """``acceso_exclusivo`` + el agente vigente de la conversación (cargado de disco si hace falta).

        Es la forma segura de procesar: el agente se obtiene ya protegido, así que no puede ser
        expulsado (y sustituido por otra copia) entre obtenerlo y usarlo.
        """
        with self.acceso_exclusivo(id_conv):
            yield self.obtener(id_conv)

    def guardar(self, agente: Agente) -> None:
        try:
            self._repositorio.guardar(agente.conversacion)
        finally:
            self._incrementar_version()

    # --- Consultas ---------------------------------------------------------------
    def listar(self) -> list[dict]:
        """Resumen de las conversaciones guardadas, la más reciente primero."""
        resumenes = [resumir(conversacion) for conversacion in self.todas_guardadas()]
        return sorted(resumenes, key=lambda r: r["actualizada"], reverse=True)

    def todas_guardadas(self) -> list[Conversacion]:
        """Conversaciones guardadas en disco (para el listado y las estadísticas)."""
        conversaciones = []
        for id_conv in self._repositorio.listar():
            try:
                conversaciones.append(self._repositorio.cargar(id_conv))
            except ErrorPersistencia:  # incluye ficheros dañados: se omiten
                continue
        return conversaciones


def resumir(conversacion: Conversacion) -> dict:
    """``{id, titulo, mensajes, actualizada}`` de una conversación."""
    mensajes = conversacion.get_mensajes()
    primero = next((m.contenido for m in mensajes if m.rol == "usuario"), "Conversación vacía")
    titulo = primero if len(primero) <= TITULO_MAX else primero[: TITULO_MAX - 1].rstrip() + "…"
    return {
        "id": conversacion.id,
        "titulo": titulo,
        "mensajes": len(mensajes),
        "actualizada": str(mensajes[-1].fecha) if mensajes else "",
    }
