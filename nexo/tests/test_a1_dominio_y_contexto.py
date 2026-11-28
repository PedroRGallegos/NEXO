"""Modelo por mensaje, calculadora, emparejamiento de stock, contexto (resumen antes de rechazar) y uso.csv."""

import csv
import tempfile
import unittest
from pathlib import Path

from dominio.excepciones import LimiteContextoSuperado
from dominio.herramientas import (
    BuscadorFAQ, Calculadora, ConsultaStock, ConversorMoneda, Reloj, extraer_operacion,
)
from dominio.mensaje import PREFIJO_RESUMEN, Conversacion, Mensaje
from dominio.modelos import Modelo, ModeloEco, ModeloLLM, ModeloReglas, Respuesta
from persistencia.registro_uso import RegistroUso
from persistencia.repositorio_conversaciones import RepositorioConversaciones
from servicios.agente import Agente


def todas():
    return [Calculadora(), ConversorMoneda(), BuscadorFAQ(), ConsultaStock(), Reloj()]


class PruebaModeloPorMensaje(unittest.TestCase):
    def test_ids_estables_de_los_modelos(self):
        self.assertEqual(ModeloReglas().id, "reglas")
        self.assertEqual(ModeloEco().id, "eco")
        self.assertEqual(ModeloLLM(api_key="x").id, "llm")
        self.assertIsNone(Modelo("otro").id)

    def test_to_dict_siempre_incluye_modelo_y_from_dict_acepta_datos_antiguos(self):
        self.assertIsNone(Mensaje("usuario", "hola").to_dict()["modelo"])
        self.assertEqual(Mensaje("asistente", "hola", modelo="eco").to_dict()["modelo"], "eco")
        antiguo = Mensaje.from_dict({"rol": "asistente", "contenido": "hola", "fecha": "2026-01-01T00:00:00"})
        self.assertIsNone(antiguo.modelo)
        self.assertIsNone(Mensaje.from_dict({"rol": "asistente", "contenido": "x", "modelo": 7}).modelo)
        copia = Mensaje.from_dict(Mensaje("herramienta", "[reloj] ya", modelo="llm").to_dict())
        self.assertEqual(copia.modelo, "llm")

    def test_modelo_es_de_solo_lectura(self):
        with self.assertRaises(AttributeError):
            Mensaje("usuario", "hola").modelo = "eco"

    def test_el_agente_firma_asistente_y_herramienta_con_el_modelo_activo(self):
        agente = Agente(ModeloReglas(), todas())
        agente.procesar("3 * 4")
        self.assertEqual([(m.rol, m.modelo) for m in agente.conversacion.get_mensajes()],
                         [("usuario", None), ("herramienta", "reglas"), ("asistente", "reglas")])
        agente.cambiar_modelo(ModeloEco())
        agente.procesar("hola")
        self.assertEqual(agente.conversacion.get_mensajes()[-1].modelo, "eco")
        self.assertEqual(agente.conversacion.get_mensajes()[-3].modelo, "reglas")  # los anteriores no cambian

    def test_modelo_sin_id_deja_none(self):
        class SinId(Modelo):
            def responder(self, conversacion, herramientas):
                return Respuesta(texto="ok")

        agente = Agente(SinId("x"), [])
        agente.procesar("hola")
        self.assertIsNone(agente.conversacion.get_mensajes()[-1].modelo)

    def test_el_modelo_sobrevive_a_guardar_y_cargar(self):
        with tempfile.TemporaryDirectory() as tmp:
            repo = RepositorioConversaciones(tmp)
            agente = Agente(ModeloEco(), [])
            agente.procesar("hola")
            repo.guardar(agente.conversacion)
            cargada = repo.cargar(agente.conversacion.id)
            self.assertEqual([m.modelo for m in cargada.get_mensajes()], [None, "eco"])

    def test_el_resumen_automatico_no_lleva_modelo(self):
        agente = Agente(ModeloEco(), [])
        agente.cargar_conversacion(Conversacion(limite_tokens=100))
        for _ in range(12):
            agente.procesar("mensaje numero uno dos tres")
        primero = agente.conversacion.get_mensajes()[0]
        self.assertTrue(primero.contenido.startswith(PREFIJO_RESUMEN))
        self.assertIsNone(primero.modelo)
        self.assertIn("modelo", primero.to_dict())


class PruebaCalculadora(unittest.TestCase):
    def test_negativos(self):
        self.assertEqual(extraer_operacion("-5 + 3"), (-5, "+", 3))
        self.assertEqual(extraer_operacion("cuánto es -5+3"), (-5, "+", 3))
        self.assertEqual(extraer_operacion("3 * -2"), (3, "*", -2))
        self.assertEqual(extraer_operacion("10 - -4"), (10, "-", -4))
        self.assertEqual(extraer_operacion("5-3"), (5, "-", 3))  # resta binaria, no «5» y «-3»

    def test_fechas_no_son_restas_ni_divisiones(self):
        for texto in ("2024-05-01", "el pedido del 2024-05-01", "01/05/2024", "2024-05-01T10:00", "1-5-24"):
            self.assertIsNone(extraer_operacion(texto), texto)
        self.assertEqual(extraer_operacion("el 2024-05-01 compré 3 + 4"), (3, "+", 4))

    def test_notacion_cientifica_y_decimales(self):
        self.assertEqual(extraer_operacion("1e5 * 2"), (100000, "*", 2))
        self.assertEqual(extraer_operacion("1,5e3 / 3"), (1500, "/", 3))
        self.assertEqual(extraer_operacion("2.5E-1 + 1"), (0.25, "+", 1))
        self.assertEqual(extraer_operacion("3 x 79,9"), (3, "*", 79.9))
        self.assertEqual(extraer_operacion("6 × 7"), (6, "*", 7))
        self.assertEqual(extraer_operacion("8 ÷ 2"), (8, "/", 2))

    def test_sin_operacion(self):
        for texto in ("hola", "RTX-4060", "3", "", "  "):
            self.assertIsNone(extraer_operacion(texto), texto)

    def test_de_extremo_a_extremo_con_el_agente(self):
        agente = Agente(ModeloReglas(), todas())
        self.assertIn("-5 + 3 = -2", agente.procesar("-5 + 3"))
        self.assertIn("100000 * 2 = 200000", agente.procesar("1e5 * 2"))
        agente.procesar("¿qué pasó el 2024-05-01?")
        self.assertEqual(agente.llamadas_realizadas, [])
        self.assertIn("No he podido", agente.procesar("1e400 * 2"))  # infinito: error amable

    def test_la_herramienta_acepta_textos_numericos(self):
        calculadora = Calculadora()
        self.assertEqual(calculadora.ejecutar(a="1e5", b="2", operacion="*"), "100000 * 2 = 200000")
        self.assertEqual(calculadora.ejecutar(a="-5", b="3", operacion="+"), "-5 + 3 = -2")
        self.assertEqual(calculadora.ejecutar(a="79,9", b=1, operacion="+"), "79.9 + 1 = 80.9")


class PruebaStock(unittest.TestCase):
    def setUp(self):
        self.stock = ConsultaStock()

    def consulta(self, texto):
        return self.stock.ejecutar(producto=texto)

    def test_elige_la_mejor_coincidencia_y_no_la_primera(self):
        # «27» coincide con el monitor, pero «teclados» encaja mejor (palabra completa en plural)
        self.assertTrue(self.consulta("¿hay 27 teclados?").startswith("Teclado mecánico"))
        self.assertTrue(self.consulta("¿quedan monitores de 27 pulgadas?").startswith("Monitor 27"))
        self.assertTrue(self.consulta("tarjeta gráfica rtx 4060").startswith("Tarjeta gráfica"))

    def test_cantidades_con_unidad_separada(self):
        self.assertEqual(self.consulta("¿queda RAM DDR5 16 GB?"), "RAM DDR5 16 GB: agotado.")
        self.assertEqual(self.consulta("stock del ssd de 1 TB"), "SSD 1 TB: 14 unidades en stock.")

    def test_numero_de_modelo_y_sinonimos(self):
        self.assertTrue(self.consulta("¿queda alguna 4060?").startswith("Tarjeta gráfica"))
        self.assertTrue(self.consulta("¿tenéis gpu?").startswith("Tarjeta gráfica"))
        self.assertTrue(self.consulta("memoria ddr5").startswith("RAM DDR5"))

    def test_empate_es_ambiguo_y_sin_coincidencias_no_encontrado(self):
        self.assertEqual(self.consulta("ssd o teclado"), "No encontrado")
        self.assertEqual(self.consulta("una nevera"), "No encontrado")

    def test_desde_el_modelo_de_reglas(self):
        agente = Agente(ModeloReglas(), todas())
        self.assertIn("Teclado mecánico: 25", agente.procesar("¿cuántos teclados quedan?"))


class PruebaContexto(unittest.TestCase):
    def test_se_resume_antes_de_rechazar_un_mensaje_que_cabe_compactando(self):
        agente = Agente(ModeloEco(), [])
        agente.cargar_conversacion(Conversacion(limite_tokens=100))
        agente.procesar("uno dos tres cuatro cinco seis siete ocho nueve diez")  # 10 + 12 palabras
        agente.procesar("once doce trece catorce quince dieciseis")  # ~47 tokens en total
        # 40 palabras (52 tokens): sin resumir no cabría (47 + 52 + eco > 100)
        largo = " ".join(f"p{i}" for i in range(40))
        respuesta = agente.procesar(largo)
        mensajes = agente.conversacion.get_mensajes()
        self.assertTrue(mensajes[0].contenido.startswith(PREFIJO_RESUMEN))
        self.assertEqual(mensajes[1].contenido, largo)
        self.assertTrue(respuesta.startswith("Has dicho:"))
        self.assertLessEqual(agente.conversacion.tokens_estimados(), 100)

    def test_se_resume_al_superar_el_80_por_ciento_al_entrar_el_mensaje(self):
        agente = Agente(ModeloEco(), [])
        agente.cargar_conversacion(Conversacion(limite_tokens=100))
        agente.procesar(" ".join(["a"] * 20))  # 20 + 22 palabras = 55 tokens (< 80)
        agente.procesar(" ".join(["b"] * 5))  # 55 + 5 palabras ≈ 62 tokens -> aún < 80
        agente.procesar(" ".join(["c"] * 10))  # superaría el 80 %: se resume antes de añadirlo
        self.assertTrue(agente.conversacion.get_mensajes()[0].contenido.startswith(PREFIJO_RESUMEN))

    def test_solo_se_rechaza_si_ni_compactando_cabe_y_no_se_pierde_el_historial(self):
        agente = Agente(ModeloEco(), [])
        agente.procesar("hola")
        antes = agente.conversacion.to_dict()
        with self.assertRaises(LimiteContextoSuperado):
            agente.procesar("a " * 400)  # 400 palabras = 520 tokens > 500 por sí solo
        self.assertEqual(agente.conversacion.to_dict(), antes)

    def test_el_eco_no_desborda_el_contexto(self):
        agente = Agente(ModeloEco(), [])
        texto = " ".join(f"palabra{i}" for i in range(200))  # 260 tokens; el eco completo, otros 263
        respuesta = agente.procesar(texto)
        self.assertIn(ModeloEco.SUFIJO_RECORTE, respuesta)
        self.assertTrue(respuesta.startswith("Has dicho: palabra0 palabra1"))
        self.assertLessEqual(agente.conversacion.tokens_estimados(), agente.conversacion.limite_tokens)
        self.assertEqual(agente.conversacion.get_mensajes()[-1].contenido, respuesta)

    def test_el_eco_corto_no_se_recorta(self):
        self.assertEqual(Agente(ModeloEco(), []).procesar("hola"), "Has dicho: hola")

    def test_eco_con_contexto_casi_lleno(self):
        agente = Agente(ModeloEco(), [])
        texto = " ".join(["x"] * 381)  # 495 tokens: solo caben 4 palabras más
        self.assertEqual(agente.procesar(texto), "Has dicho: […]")
        self.assertLessEqual(agente.conversacion.tokens_estimados(), 500)
        self.assertEqual(ModeloEco._eco("a b c", 1), "[…]")

    def test_palabras_disponibles(self):
        conversacion = Conversacion(limite_tokens=13)
        self.assertEqual(conversacion.palabras_disponibles(), 10)  # 10 × 1,3 = 13
        conversacion.agregar(Mensaje("usuario", "uno dos tres"))
        self.assertEqual(conversacion.palabras_disponibles(), 7)
        self.assertEqual(conversacion.tokens_con(Mensaje("usuario", "a b c d e f g")), 13)


class PruebaRegistroUsoCabecera(unittest.TestCase):
    CABECERA = "fecha,herramienta,argumentos,exito,milisegundos,timestamp,question,output_tokens,cost"

    def setUp(self):
        self.ruta = Path(tempfile.mkdtemp()) / "uso.csv"

    def cabecera(self):
        return self.ruta.read_text(encoding="utf-8").splitlines()[0]

    def test_las_cinco_primeras_columnas_son_las_del_enunciado(self):
        registro = RegistroUso(self.ruta)
        registro.registrar("calculadora", {"a": 3, "b": 79.9, "operacion": "*"}, True, 0.04)
        self.assertEqual(self.cabecera(), self.CABECERA)
        self.assertTrue(self.cabecera().startswith("fecha,herramienta,argumentos,exito,milisegundos"))
        fila = self.ruta.read_text(encoding="utf-8").splitlines()[1]
        self.assertRegex(fila, r"^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d,calculadora,\"\{'a': 3, 'b': 79.9, 'operacion': '\*'\}\",True,0.04,,,,$")

    def test_migra_el_esquema_de_9_columnas_anterior(self):
        self.ruta.write_text(
            "timestamp,question,output_tokens,cost,fecha,herramienta,argumentos,exito,milisegundos\n"
            "2026-11-28T03:26:14,hola,46,0.000368,,,,,\n"
            "2026,preg,abc,0.1,,,,,\n"
            ",,,,2026-11-28T03:27:00,calculadora,\"{'a': 1}\",False,0.1\n",
            encoding="utf-8",
        )
        registro = RegistroUso(self.ruta)
        self.assertEqual(self.cabecera(), self.CABECERA)
        self.assertEqual(registro.resumen(), {"calculadora": {"usos": 1, "fallos": 1}})
        self.assertEqual(registro.resumen_llm(), {"output_tokens": 46, "cost": 0.000368})
        with self.ruta.open(newline="", encoding="utf-8") as fichero:
            filas = list(csv.DictReader(fichero))
        self.assertEqual(filas[0]["question"], "hola")
        self.assertEqual(filas[2]["herramienta"], "calculadora")
        RegistroUso(self.ruta)  # reabrir no vuelve a migrar ni duplica
        self.assertEqual(len(self.ruta.read_text(encoding="utf-8").splitlines()), 4)

    def test_filas_raras_no_rompen_el_resumen(self):
        registro = RegistroUso(self.ruta)
        registro.registrar("reloj", {}, True, 1)
        with self.ruta.open("a", encoding="utf-8") as fichero:
            fichero.write("2026,preg,5,nan,,,,,\n")  # fila con columnas descolocadas
            fichero.write("solo,dos\n")
            fichero.write("a,b,c,d,e,f,g,h,i,j,k,l\n")  # columnas de más
            fichero.write("\n")
        self.assertEqual(registro.resumen(), {"reloj": {"usos": 1, "fallos": 0}})
        self.assertEqual(registro.resumen_llm(), {"output_tokens": 0, "cost": 0.0})

    def test_cabecera_desconocida_se_aparta_sin_borrarla(self):
        self.ruta.write_text("otra,cosa\n1,2\n", encoding="utf-8")
        registro = RegistroUso(self.ruta)
        self.assertEqual(self.cabecera(), self.CABECERA)
        self.assertEqual(registro.resumen(), {})
        copias = list(self.ruta.parent.glob("uso.csv.*.bak"))
        self.assertEqual(len(copias), 1)
        self.assertEqual(copias[0].read_text(encoding="utf-8"), "otra,cosa\n1,2\n")


if __name__ == "__main__":
    unittest.main()
