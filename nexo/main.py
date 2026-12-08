"""Punto de entrada de NEXO: aquí (y solo aquí) se conectan todas las piezas."""

import os
from pathlib import Path

from dominio.herramientas import BuscadorFAQ, Calculadora, ConsultaStock, ConversorMoneda, Reloj
from dominio.modelos import ModeloEco, ModeloLLM, ModeloReglas
from persistencia.registro_uso import RegistroUso
from persistencia.repositorio_conversaciones import RepositorioConversaciones
from presentacion.chat_consola import ChatConsola
from servicios.agente import Agente

# Los datos se guardan junto a main.py, se ejecute desde donde se ejecute.
DIRECTORIO_DATOS = Path(__file__).resolve().parent / "datos"
AVISO_SIN_CLAVE = "configura LLM_API_KEY en el archivo .env."


def construir_herramientas() -> list:
    """Herramientas disponibles para el agente (las usan la consola y la web)."""
    return [Calculadora(), ConversorMoneda(), BuscadorFAQ(), ConsultaStock(), Reloj()]


def main() -> None:
    herramientas = construir_herramientas()
    modelo_reglas = ModeloReglas()
    registro_uso = RegistroUso(DIRECTORIO_DATOS / "uso.csv")
    agente = Agente(modelo_reglas, herramientas, registro_uso)
    repositorio = RepositorioConversaciones(DIRECTORIO_DATOS / "conversaciones")
    modelos = {"eco": ModeloEco(), "reglas": modelo_reglas}
    no_disponibles = {}
    # Igual que en la web: el LLM solo se ofrece si hay clave (dominio/modelos.py carga el .env).
    if os.getenv("LLM_API_KEY", "").strip():
        modelos["llm"] = ModeloLLM(registrar_uso=registro_uso.registrar_llm)
    else:
        no_disponibles["llm"] = AVISO_SIN_CLAVE
    ChatConsola(agente, repositorio, modelos, no_disponibles=no_disponibles).iniciar()


if __name__ == "__main__":
    main()
