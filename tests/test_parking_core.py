"""Pruebas unitarias para SmartPark RealTime IoT (BD SQLite, Levenshtein OCR y validación de barreras)."""

import asyncio
import sys
import tempfile
import unittest
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
BACKEND_DIR = ROOT_DIR / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import database  # noqa: E402
from fastapi import HTTPException  # noqa: E402
import main as server_main  # noqa: E402


class TestSmartParkCore(unittest.TestCase):
    def setUp(self):
        self._tmpdir = tempfile.TemporaryDirectory()
        self._orig_db = database.DB_FILE
        database.DB_FILE = Path(self._tmpdir.name) / "test_parking.db"
        database.init_db()

    def tearDown(self):
        database.DB_FILE = self._orig_db
        self._tmpdir.cleanup()

    def test_slots_and_full_parking(self):
        r1 = database.registrar_ingreso("4021-XRT", "/capturas/e1.jpg")
        r2 = database.registrar_ingreso("5892-KLP", "/capturas/e2.jpg")
        r3 = database.registrar_ingreso("1023-BCA", "/capturas/e3.jpg")

        self.assertEqual(r1["cajon_id"], 1)
        self.assertFalse(r1["parqueo_lleno"])
        self.assertEqual(r2["cajon_id"], 2)
        self.assertFalse(r2["parqueo_lleno"])
        self.assertIsNone(r3["cajon_id"])
        self.assertTrue(r3["parqueo_lleno"])

    def test_exit_fuzzy_ocr_and_tariff(self):
        database.registrar_ingreso("4021-XRT", "/capturas/e1.jpg")
        # Variación de 1 carácter en OCR ('4021-XRF' vs '4021-XRT')
        liq = database.registrar_salida("4021-XRF", tarifa_minuto=2.5, foto_path="/capturas/s1.jpg")
        self.assertIsNotNone(liq)
        self.assertEqual(liq["placa"], "4021-XRT")
        self.assertEqual(liq["cajon_id"], 1)
        self.assertGreaterEqual(liq["costo"], 2.5)

        estado = database.obtener_estado_general()
        cajon1 = next(c for c in estado["cajones"] if c["id"] == 1)
        self.assertEqual(cajon1["estado"], "libre")
        self.assertIsNone(cajon1["placa_actual"])

    def test_edit_plate_and_clear_history(self):
        reg = database.registrar_ingreso("NO-DETECTADA")
        updated = database.corregir_placa_registro(reg["registro_id"], "7714-SCZ")
        self.assertEqual(updated["placa"], "7714-SCZ")

        res = database.limpiar_datos_prueba()
        self.assertTrue(res["limpiado"])
        estado = database.obtener_estado_general()
        self.assertEqual(len(estado["registros"]), 0)
        self.assertTrue(all(c["estado"] == "libre" for c in estado["cajones"]))

    def test_manual_barrier_validation(self):
        with self.assertRaises(HTTPException) as ctx:
            asyncio.run(server_main.control_manual_barrera({"barrera": "../etc", "accion": "abrir"}))
        self.assertEqual(ctx.exception.status_code, 400)

        with self.assertRaises(HTTPException) as ctx2:
            asyncio.run(server_main.control_manual_barrera({"barrera": "entrada", "accion": "hack"}))
        self.assertEqual(ctx2.exception.status_code, 400)


if __name__ == "__main__":
    unittest.main(verbosity=2)
