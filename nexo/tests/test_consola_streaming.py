"""La consola muestra el streaming del LLM fragmento a fragmento y avisa si el LLM no está disponible."""

import unittest

from dominio.excepciones import ErrorProveedorLLM
from dominio.herramientas import Calculadora
from dominio.modelos import Modelo, ModeloReglas, Respuesta
from presentacion.chat_consola import PROMPT_NEXO, ChatConsola
from servicios.agente import Agente


class ModeloFragmentado(Modelo):
    """Doble de test: emite la respuesta en trozos, como hace ModeloLLM con el SSE real."""

    def __init__(self, trozos, fallar_tras=None):
        super().__init__("fragmentado")
        self._trozos = trozos
        self._fallar_tras = fallar_tras

    def responder_por_fragmentos(self, conversacion, herramientas):
        for i, trozo in enumerate(self._trozos):
            if self._fallar_tras is not None and i == self._fallar_tras:
                raise ErrorProveedorLLM("El proveedor cortó la conexión.")
            yield {"tipo": "fragmento", "texto": trozo}
        yield {"tipo": "respuesta", "respuesta": Respuesta(texto="".join(self._trozos))}


def ejecutar(modelo, lineas, **opciones):
    cola = iter([*lineas, "/salir"])
    salida, escrito = [], []
    ChatConsola(
        Agente(modelo, [Calculadora()]),
        entrada=lambda _: next(cola),
        salida=salida.append,
        escribir=escrito.append,
        **opciones,
    ).iniciar()
    return salida, escrito


class TestConsolaStreaming(unittest.TestCase):
    def test_los_fragmentos_se_escriben_segun_llegan_y_no_se_repite_la_respuesta(self):
        salida, escrito = ejecutar(ModeloFragmentado(["Ho", "la, ", "soy NEXO"]), ["hola"])
        self.assertEqual(escrito, [PROMPT_NEXO, "Ho", "la, ", "soy NEXO"])
        self.assertNotIn(f"{PROMPT_NEXO}Hola, soy NEXO", salida)  # no se imprime dos veces
        self.assertIn("", salida)  # se cierra la línea al acabar

    def test_un_fallo_a_medias_cierra_la_linea_y_muestra_el_error(self):
        salida, escrito = ejecutar(ModeloFragmentado(["Hola", " mundo"], fallar_tras=1), ["hola"])
        self.assertEqual(escrito, [PROMPT_NEXO, "Hola"])
        indice_error = next(i for i, linea in enumerate(salida) if "cortó la conexión" in linea)
        self.assertEqual(salida[indice_error - 1], "")

    def test_los_modelos_locales_siguen_mostrando_la_respuesta_entera(self):
        salida, escrito = ejecutar(ModeloReglas(), ["3 x 4"])
        self.assertEqual(escrito, [])
        self.assertTrue(any(linea.startswith("🔧 calculadora(") for linea in salida))
        self.assertTrue(any(linea.startswith(PROMPT_NEXO) and "12" in linea for linea in salida))

    def test_pedir_el_llm_sin_clave_explica_por_que_no_esta(self):
        salida, _ = ejecutar(ModeloReglas(), ["/modelo llm"], no_disponibles={"llm": "configura LLM_API_KEY en el archivo .env."})
        self.assertIn("El modelo llm no está disponible: configura LLM_API_KEY en el archivo .env.", salida)


if __name__ == "__main__":
    unittest.main()
