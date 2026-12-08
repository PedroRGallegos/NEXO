"""El script de comparación mide bien cada pregunta y escribe la tabla (sin conexión: solo ModeloReglas)."""

import tempfile
import unittest
from pathlib import Path
from unittest import mock

import comparar_modelos as comparar
from dominio.modelos import ModeloReglas


class TestCompararModelos(unittest.TestCase):
    def test_hay_diez_preguntas(self):
        self.assertEqual(len(comparar.PREGUNTAS), 10)

    def test_una_pregunta_resuelta_con_la_herramienta_esperada(self):
        datos = comparar.hacer_pregunta(ModeloReglas(), "¿Cuánto es 3 * 79.9?", "calculadora", [])
        self.assertEqual(datos["herramientas_usadas"], "calculadora")
        self.assertEqual((datos["acierto_herramienta"], datos["resuelta"]), ("sí", "sí"))
        self.assertIn("239.7", datos["respuesta"])

    def test_no_saber_responder_no_cuenta_como_resuelta(self):
        datos = comparar.hacer_pregunta(ModeloReglas(), "Explícame la fotosíntesis", None, [])
        self.assertEqual(datos["acierto_herramienta"], "sí")  # no usó herramientas, como se esperaba
        self.assertEqual(datos["resuelta"], "no")  # pero contestó «No estoy seguro…»

    def test_la_tabla_markdown_incluye_resumen_y_detalle(self):
        filas = []
        for n, (categoria, pregunta, esperada) in enumerate(comparar.PREGUNTAS[:2], 1):
            datos = comparar.hacer_pregunta(ModeloReglas(), pregunta, esperada, [])
            filas.append({"modelo": "reglas", "n": n, "categoria": categoria, "pregunta": pregunta,
                          "herramienta_esperada": esperada or "-", **datos})
        with tempfile.TemporaryDirectory() as carpeta:
            ruta = Path(carpeta) / "resultados.md"
            with mock.patch.object(comparar, "RUTA_MD", ruta):
                comparar.escribir_markdown(filas, None)
            texto = ruta.read_text(encoding="utf-8")
        self.assertIn("| reglas | ", texto)
        self.assertIn("## Detalle", texto)
        self.assertIn("Solo se ejecutó ModeloReglas", texto)


if __name__ == "__main__":
    unittest.main()
