"""Tests del Agente A2: caché con tope del gestor, caché de estadísticas, cabeceras de
seguridad y paginación del historial."""

import tempfile
import threading
import unittest
from pathlib import Path

from dominio.herramientas import Calculadora
from dominio.modelos import ModeloEco, ModeloReglas
from persistencia.repositorio_conversaciones import RepositorioConversaciones
from servicios.agente import Agente
from servicios.gestor_conversaciones import MAX_AGENTES, GestorConversaciones

try:
    from fastapi.testclient import TestClient
except ImportError:  # pragma: no cover - la consola no necesita FastAPI
    TestClient = None

if TestClient is not None:
    from main_web import construir_gestor
    from presentacion.api import POLITICA_CSP, crear_app
    from tests.test_api import Envio

requiere_fastapi = unittest.skipIf(TestClient is None, "FastAPI no está instalado")


class PruebaCacheAgentes(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.modelos = {"reglas": ModeloReglas(), "eco": ModeloEco()}
        self.repo = RepositorioConversaciones(Path(tmp.name))
        self.gestor = self.nuevo_gestor(2)

    def nuevo_gestor(self, tope: int) -> GestorConversaciones:
        return GestorConversaciones(
            lambda: Agente(self.modelos["reglas"], [Calculadora()]), self.repo, self.modelos, max_agentes=tope
        )

    def guardada(self, texto: str = "1 + 1") -> Agente:
        agente = self.gestor.crear()
        agente.procesar(texto)
        self.gestor.guardar(agente)
        return agente

    def test_tope_por_defecto_y_valores_no_validos(self):
        gestor = GestorConversaciones(lambda: Agente(self.modelos["reglas"], []), self.repo, self.modelos)
        self.assertEqual((gestor.max_agentes, MAX_AGENTES), (64, 64))
        for malo in (0, -1, 1.5, "3", True):
            with self.subTest(malo=malo), self.assertRaises(ValueError):
                self.nuevo_gestor(malo)

    def test_expulsa_el_menos_usado_y_lo_recarga_de_disco(self):
        a, b = self.guardada("1 + 1"), self.guardada("2 + 2")
        self.gestor.obtener(a.conversacion.id)  # a pasa a ser el más reciente
        c = self.guardada("3 + 3")
        self.assertEqual(self.gestor.en_memoria(), [a.conversacion.id, c.conversacion.id])  # b expulsado
        recargado = self.gestor.obtener(b.conversacion.id)
        self.assertIsNot(recargado, b)
        self.assertEqual([m.contenido for m in recargado.conversacion.get_mensajes()],
                         [m.contenido for m in b.conversacion.get_mensajes()])
        self.assertEqual(len(self.gestor.en_memoria()), 2)
        self.assertLessEqual(len(self.gestor._cerrojos), 2)

    def test_nunca_expulsa_un_agente_en_uso(self):
        a = self.guardada()
        with self.gestor.usar(a.conversacion.id) as agente:
            self.assertIs(agente, a)
            otros = [self.guardada() for _ in range(5)]
            self.assertIn(a.conversacion.id, self.gestor.en_memoria())
            self.assertIs(self.gestor.obtener(a.conversacion.id), a)
        # al soltarlo se vuelve a respetar el tope
        self.assertEqual(len(self.gestor.en_memoria()), 2)
        self.assertIn(otros[-1].conversacion.id, self.gestor.en_memoria())

    def test_el_que_espera_turno_tampoco_se_expulsa(self):
        a = self.guardada()
        id_a = a.conversacion.id
        dentro, soltar, vistos = threading.Event(), threading.Event(), []

        def responder():
            with self.gestor.usar(id_a) as agente:
                dentro.set()
                soltar.wait(5)
                agente.procesar("5 + 5")
                self.gestor.guardar(agente)
                vistos.append(agente)

        def esperar_turno():
            with self.gestor.usar(id_a) as agente:
                vistos.append(agente)

        hilo1 = threading.Thread(target=responder)
        hilo1.start()
        self.assertTrue(dentro.wait(5))
        hilo2 = threading.Thread(target=esperar_turno)
        hilo2.start()
        for _ in range(6):
            self.guardada()  # presión sobre la caché mientras a está en uso
        self.assertIn(id_a, self.gestor.en_memoria())
        soltar.set()
        hilo1.join(5)
        hilo2.join(5)
        self.assertEqual(len(vistos), 2)
        self.assertIs(vistos[0], vistos[1])  # los dos usaron el mismo agente: no hubo copias divergentes
        self.assertEqual(len(self.gestor.en_memoria()), 2)
        self.assertEqual(self.gestor._en_uso, {})
        self.assertEqual(len(self.repo.cargar(id_a)), 6)  # 1+1 y 5+5 guardados (usuario, herramienta, asistente)

    def test_la_version_cambia_al_guardar_y_al_procesar(self):
        v0 = self.gestor.version
        a = self.guardada()
        v1 = self.gestor.version
        self.assertGreater(v1, v0)
        with self.gestor.acceso_exclusivo(a.conversacion.id):
            pass
        self.assertGreater(self.gestor.version, v1)

    def test_conserva_el_modelo_al_recargar_si_los_mensajes_lo_indican(self):
        a = self.gestor.crear()
        self.gestor.cambiar_modelo(a, "eco")
        a.procesar("hola")
        self.gestor.guardar(a)
        if getattr(a.conversacion.get_mensajes()[-1], "modelo", None) is None:
            self.skipTest("Los mensajes aún no registran el modelo (cambio del Agente A1)")
        otro = self.nuevo_gestor(2)
        self.assertEqual(otro.id_modelo(otro.obtener(a.conversacion.id)), "eco")


@requiere_fastapi
class PruebaApiA2(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self._tmp.cleanup)
        self.gestor = construir_gestor(Path(self._tmp.name))
        self.app = crear_app(self.gestor)
        self.cliente = TestClient(self.app, raise_server_exceptions=False)

    def nueva(self) -> str:
        return self.cliente.post("/api/conversaciones").json()["id"]

    def enviar(self, id_conv: str, texto: str) -> Envio:
        return Envio(self.cliente.post(f"/api/conversaciones/{id_conv}/mensajes/stream", json={"texto": texto}))

    def guardadas(self, n: int) -> list[str]:
        ids = []
        for i in range(n):
            agente = self.gestor.crear()
            agente.procesar(f"{i} + 1")
            self.gestor.guardar(agente)
            ids.append(agente.conversacion.id)
        return ids

    # --- caché con tope a través de la API -------------------------------------------
    def test_la_api_sigue_funcionando_con_conversaciones_expulsadas(self):
        gestor = construir_gestor(Path(self._tmp.name), max_agentes=1)
        cliente = TestClient(crear_app(gestor), raise_server_exceptions=False)
        primera = cliente.post("/api/conversaciones").json()["id"]
        r = Envio(cliente.post(f"/api/conversaciones/{primera}/mensajes/stream", json={"texto": "2 + 2"}))
        self.assertIsNone(r.error)
        segunda = cliente.post("/api/conversaciones").json()["id"]  # expulsa `primera` (ya guardada)
        self.assertEqual(gestor.en_memoria(), [segunda])
        r = Envio(cliente.post(f"/api/conversaciones/{primera}/mensajes/stream", json={"texto": "3 + 3"}))
        self.assertEqual(len(r.fin["mensajes"]), 6)  # recargada de disco con su historial
        self.assertEqual(cliente.patch(f"/api/conversaciones/{primera}", json={"modelo": "eco"}).json()["modelo"], "eco")
        self.assertEqual(gestor.en_memoria(), [primera])

    # --- estadísticas en caché -------------------------------------------------------
    def test_estadisticas_se_cachean_y_se_invalidan(self):
        cache = self.app.state.cache_estadisticas
        primera = self.cliente.get("/api/estadisticas").json()
        self.cliente.get("/api/estadisticas").json()
        self.assertEqual(cache.calculos, 1)  # sin cambios no se relee el disco
        id_conv = self.nueva()
        self.enviar(id_conv, "2 + 2")
        segunda = self.cliente.get("/api/estadisticas").json()
        self.assertEqual(cache.calculos, 2)
        self.assertEqual((primera["peticiones"], segunda["peticiones"]), (0, 1))
        self.assertEqual(segunda["conversaciones"], 1)
        self.assertEqual(segunda["herramientas"]["calculadora"]["usos"], 1)

    def test_estadisticas_no_quedan_viejas_si_falla_el_guardado(self):
        from dominio.excepciones import ErrorPersistencia

        self.cliente.get("/api/estadisticas")
        def fallar(_):
            raise ErrorPersistencia("disco lleno")

        self.gestor.guardar = fallar
        with self.assertLogs("nexo.api", "ERROR"):
            r = self.enviar(self.nueva(), "2 + 2")
        self.assertEqual(r.error["codigo"], "error_almacenamiento")
        stats = self.cliente.get("/api/estadisticas").json()
        self.assertEqual(stats["herramientas"]["calculadora"]["usos"], 1)  # el registro de uso sí cambió
        self.assertEqual(stats["peticiones"], 0)  # y la conversación no llegó a guardarse

    def test_modificar_la_respuesta_no_corrompe_la_cache(self):
        cache = self.app.state.cache_estadisticas
        cache.obtener()["herramientas"]["inventada"] = {"usos": 9, "fallos": 9}
        self.assertNotIn("inventada", self.cliente.get("/api/estadisticas").json()["herramientas"])

    # --- cabeceras de seguridad ------------------------------------------------------------
    def comprobar_cabeceras(self, respuesta):
        cabeceras = respuesta.headers
        self.assertEqual(cabeceras["x-content-type-options"], "nosniff")
        self.assertEqual(cabeceras["x-frame-options"], "DENY")
        self.assertEqual(cabeceras["referrer-policy"], "no-referrer")
        self.assertIn("camera=()", cabeceras["permissions-policy"])
        self.assertIn("microphone=()", cabeceras["permissions-policy"])
        self.assertIn("geolocation=()", cabeceras["permissions-policy"])
        self.assertEqual(cabeceras["content-security-policy"], POLITICA_CSP)

    def test_politica_csp_permite_solo_lo_que_usa_el_frontend(self):
        directivas = dict(d.split(" ", 1) for d in POLITICA_CSP.split("; "))
        self.assertEqual(directivas["script-src"], "'self'")
        self.assertEqual(directivas["style-src"], "'self' 'unsafe-inline'")
        self.assertEqual(directivas["img-src"], "'self' data: https://cdn.futuramaapi.com")
        self.assertEqual(directivas["connect-src"], "'self' https://futuramaapi.com")
        self.assertEqual(directivas["font-src"], "'self'")
        self.assertEqual(directivas["frame-ancestors"], "'none'")
        self.assertEqual(directivas["base-uri"], "'self'")
        self.assertEqual(directivas["object-src"], "'none'")

    def test_cabeceras_en_respuestas_json_errores_y_streaming(self):
        id_conv = self.nueva()
        for respuesta in (
            self.cliente.get("/api/salud"),
            self.cliente.get("/api/conversaciones"),
            self.cliente.get("/api/estadisticas"),
            self.cliente.get("/api/conversaciones/noexiste"),          # 404 de dominio
            self.cliente.get("/api/no-existe"),                         # 404 de ruta
            self.cliente.get("/api/conversaciones?limite=0"),           # 422
        ):
            with self.subTest(url=str(respuesta.url)):
                self.comprobar_cabeceras(respuesta)
        flujo = self.cliente.post(f"/api/conversaciones/{id_conv}/mensajes/stream", json={"texto": "2 + 2"})
        self.comprobar_cabeceras(flujo)
        self.assertEqual(flujo.headers["content-type"].split(";")[0], "text/event-stream")
        self.assertEqual(flujo.headers["cache-control"], "no-cache")
        self.assertEqual(Envio(flujo).eventos[-1][0], "fin")

    def test_cabeceras_en_el_frontend_estatico_y_docs(self):
        with tempfile.TemporaryDirectory() as carpeta:
            (Path(carpeta) / "index.html").write_text("<!doctype html><title>x</title>", encoding="utf-8")
            cliente = TestClient(crear_app(self.gestor, carpeta_frontend=Path(carpeta)))
            pagina = cliente.get("/")
            self.assertEqual(pagina.status_code, 200)
            self.comprobar_cabeceras(pagina)
            docs = cliente.get("/api/docs")
            self.assertEqual(docs.headers["x-frame-options"], "DENY")
            self.assertIn("https://cdn.jsdelivr.net", docs.headers["content-security-policy"])
            self.assertNotIn("cdn.jsdelivr.net", pagina.headers["content-security-policy"])

    def test_cache_del_frontend_html_se_revalida_y_assets_con_hash_son_inmutables(self):
        # Sin esto el navegador podía quedarse con un index.html viejo que pide un bundle anterior.
        with tempfile.TemporaryDirectory() as carpeta:
            raiz = Path(carpeta)
            (raiz / "index.html").write_text("<!doctype html><title>x</title>", encoding="utf-8")
            (raiz / "assets").mkdir()
            (raiz / "assets" / "index-abc123.js").write_text("console.log(1)", encoding="utf-8")
            cliente = TestClient(crear_app(self.gestor, carpeta_frontend=raiz))
            self.assertEqual(cliente.get("/").headers["cache-control"], "no-cache")
            self.assertEqual(cliente.get("/index.html").headers["cache-control"], "no-cache")
            self.assertEqual(cliente.get("/assets/index-abc123.js").headers["cache-control"], "public, max-age=31536000, immutable")
            self.assertNotIn("cache-control", cliente.get("/api/modelos").headers)

    # --- paginación ----------------------------------------------------------------------
    def test_sin_parametros_devuelve_todo_y_el_total(self):
        self.guardadas(3)
        r = self.cliente.get("/api/conversaciones")
        self.assertEqual(r.status_code, 200)
        self.assertIsInstance(r.json(), list)
        self.assertEqual((len(r.json()), r.headers["x-total-count"]), (3, "3"))
        self.assertTrue({"id", "titulo", "mensajes", "actualizada"} <= set(r.json()[0]))

    def test_limite_y_desplazamiento_mantienen_el_orden(self):
        self.guardadas(5)
        todas = [c["id"] for c in self.cliente.get("/api/conversaciones").json()]
        r = self.cliente.get("/api/conversaciones", params={"limite": 2, "desplazamiento": 1})
        self.assertEqual([c["id"] for c in r.json()], todas[1:3])
        self.assertEqual(r.headers["x-total-count"], "5")
        r = self.cliente.get("/api/conversaciones", params={"limite": 200, "desplazamiento": 4})
        self.assertEqual([c["id"] for c in r.json()], todas[4:])
        r = self.cliente.get("/api/conversaciones", params={"desplazamiento": 50})
        self.assertEqual((r.json(), r.headers["x-total-count"]), ([], "5"))

    def test_el_limite_por_defecto_es_100(self):
        from presentacion import api

        resumenes = [{"id": f"c{i}", "titulo": "t", "mensajes": 1, "actualizada": ""} for i in range(150)]
        self.gestor.listar = lambda: resumenes
        r = self.cliente.get("/api/conversaciones")
        self.assertEqual((len(r.json()), r.headers["x-total-count"]), (100, "150"))
        self.assertEqual(api.LIMITE_LISTADO_MAX, 200)

    def test_parametros_invalidos_son_422_con_formato_de_la_api(self):
        for params in ({"limite": 0}, {"limite": 201}, {"limite": -1}, {"limite": "abc"},
                       {"desplazamiento": -1}, {"desplazamiento": "x"}):
            with self.subTest(params=params):
                r = self.cliente.get("/api/conversaciones", params=params)
                self.assertEqual(r.status_code, 422)
                self.assertEqual(r.json()["error"]["codigo"], "peticion_invalida")
                self.assertIn(next(iter(params)), r.json()["error"]["mensaje"])

    def test_cors_expone_el_total(self):
        cliente = TestClient(crear_app(self.gestor, ["http://localhost:5173"]))
        r = cliente.get("/api/conversaciones", headers={"Origin": "http://localhost:5173"})
        self.assertIn("x-total-count", r.headers["access-control-expose-headers"].lower())


if __name__ == "__main__":
    unittest.main()
