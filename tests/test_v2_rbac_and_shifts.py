"""Pruebas de integración FastAPI v2.0 para SmartPark Vision: JWT, RBAC, tarifas flexibles, VIP, QR y turnos."""

import sys
import tempfile
import unittest
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
BACKEND_DIR = ROOT_DIR / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from fastapi.testclient import TestClient  # noqa: E402
import database  # noqa: E402
import main as server_main  # noqa: E402


class TestSmartParkV2RbacAndShifts(unittest.TestCase):
    def setUp(self):
        self._tmpdir = tempfile.TemporaryDirectory()
        self._orig_db = database.DB_FILE
        database.DB_FILE = Path(self._tmpdir.name) / "test_v2.db"
        database.init_db()
        self.client = TestClient(server_main.app)

    def tearDown(self):
        database.DB_FILE = self._orig_db
        self._tmpdir.cleanup()

    def _login(self, username: str, password: str = "SmartPark2026!") -> str:
        res = self.client.post("/api/v2/auth/login", json={"username": username, "password": password})
        self.assertEqual(res.status_code, 200, res.text)
        return res.json()["token"]

    def test_public_endpoints_and_auth(self):
        h = self.client.get("/api/health")
        self.assertEqual(h.status_code, 200)
        self.assertEqual(h.json()["status"], "ok")

        k = self.client.get("/api/v2/public/kiosko")
        self.assertEqual(k.status_code, 200)
        self.assertEqual(k.json()["libres"], 2)
        self.assertIn("tarifas", k.json())

        bad = self.client.post("/api/v2/auth/login", json={"username": "admin", "password": "wrong"})
        self.assertEqual(bad.status_code, 401)

        no_tok = self.client.get("/api/v2/admin/audit")
        self.assertEqual(no_tok.status_code, 401)

    def test_rbac_enforcement_across_roles(self):
        tok_op = self._login("operador")
        tok_fin = self._login("finanzas")
        tok_adm = self._login("admin")

        # Operador bloqueado de auditoría admin y edición de tarifas
        self.assertEqual(
            self.client.get("/api/v2/admin/audit", headers={"Authorization": f"Bearer {tok_op}"}).status_code,
            403,
        )
        self.assertEqual(
            self.client.patch(
                "/api/v2/tarifas",
                json={"tarifa_minima": 5.0},
                headers={"Authorization": f"Bearer {tok_op}"},
            ).status_code,
            403,
        )

        # Finanzas bloqueado de abrir turno o accionar barrera manual
        self.assertEqual(
            self.client.post(
                "/api/v2/shifts/open",
                json={"monto_inicial": 100},
                headers={"Authorization": f"Bearer {tok_fin}"},
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.post(
                "/api/v2/barrera/manual",
                json={"barrera": "entrada", "accion": "abrir", "reason": "Emergencia"},
                headers={"Authorization": f"Bearer {tok_fin}"},
            ).status_code,
            403,
        )

        # Admin tiene acceso completo
        self.assertEqual(
            self.client.get("/api/v2/admin/audit", headers={"Authorization": f"Bearer {tok_adm}"}).status_code,
            200,
        )
        self.assertEqual(
            self.client.get("/api/v2/finanzas/resumen", headers={"Authorization": f"Bearer {tok_fin}"}).status_code,
            200,
        )

    def test_full_shift_qr_exit_vip_and_manual_barrier_audit(self):
        tok_adm = self._login("admin")
        tok_op = self._login("operador")
        tok_fin = self._login("finanzas")

        # Admin ajusta minutos_gracia = 0 para validar tarifa mínima inmediata y registra VIP
        upd = self.client.patch(
            "/api/v2/tarifas",
            json={"minutos_gracia": 0, "tarifa_minima": 4.0, "tarifa_minuto": 1.5},
            headers={"Authorization": f"Bearer {tok_adm}"},
        )
        self.assertEqual(upd.status_code, 200)

        vip_res = self.client.post(
            "/api/v2/vip",
            json={"placa": "1023-BCA", "titular": "Dr. Morales", "plan": "Mensual 24/7"},
            headers={"Authorization": f"Bearer {tok_adm}"},
        )
        self.assertEqual(vip_res.status_code, 200)

        # Operador abre turno con Bs. 200
        sh_open = self.client.post(
            "/api/v2/shifts/open",
            json={"monto_inicial": 200.0},
            headers={"Authorization": f"Bearer {tok_op}"},
        )
        self.assertEqual(sh_open.status_code, 200)
        turno_id = sh_open.json()["turno"]["id"]

        # Ingreso normal genera ticket_code QR + ingreso VIP
        ing1 = self.client.post(
            "/api/v2/ingresos",
            json={"placa": "4021-XRT"},
            headers={"Authorization": f"Bearer {tok_op}"},
        )
        self.assertEqual(ing1.status_code, 200)
        ticket_code = ing1.json()["ingreso"]["ticket_code"]
        self.assertTrue(ticket_code.startswith("SP-"))

        ing_vip = self.client.post(
            "/api/v2/ingresos",
            json={"placa": "1023-BCA"},
            headers={"Authorization": f"Bearer {tok_op}"},
        )
        self.assertEqual(ing_vip.status_code, 200)

        # Salida por código QR cobra tarifa mínima Bs. 4.00 en Efectivo
        sal_qr = self.client.post(
            "/api/v2/salidas/qr",
            json={"ticket_code": ticket_code, "metodo_pago": "Efectivo", "turno_id": turno_id},
            headers={"Authorization": f"Bearer {tok_op}"},
        )
        self.assertEqual(sal_qr.status_code, 200, sal_qr.text)
        self.assertEqual(sal_qr.json()["liquidacion"]["costo"], 4.0)

        # Salida de abonado VIP por placa (con variación OCR 1023-BCB) cobra Bs. 0.00
        sal_vip = self.client.post(
            "/api/v2/salidas/placa",
            json={"placa": "1023-BCB", "metodo_pago": "Efectivo", "turno_id": turno_id},
            headers={"Authorization": f"Bearer {tok_op}"},
        )
        self.assertEqual(sal_vip.status_code, 200, sal_vip.text)
        self.assertTrue(sal_vip.json()["liquidacion"]["es_vip"])
        self.assertEqual(sal_vip.json()["liquidacion"]["costo"], 0.0)

        # Apertura manual exige motivo obligatorio (>= 5 chars)
        bad_bar = self.client.post(
            "/api/v2/barrera/manual",
            json={"barrera": "entrada", "accion": "abrir", "reason": "no"},
            headers={"Authorization": f"Bearer {tok_op}"},
        )
        self.assertEqual(bad_bar.status_code, 400)

        ok_bar = self.client.post(
            "/api/v2/barrera/manual",
            json={"barrera": "entrada", "accion": "abrir", "reason": "Paso de ambulancia"},
            headers={"Authorization": f"Bearer {tok_op}"},
        )
        self.assertEqual(ok_bar.status_code, 200)

        # Cierre de turno: esperado 204.0, declarado 204.0 -> diferencia 0.0
        sh_close = self.client.post(
            "/api/v2/shifts/close",
            json={"turno_id": turno_id, "efectivo_declarado": 204.0},
            headers={"Authorization": f"Bearer {tok_op}"},
        )
        self.assertEqual(sh_close.status_code, 200)
        self.assertEqual(sh_close.json()["turno"]["diferencia"], 0.0)

        # Finanzas ve recaudación y turnos, Admin ve auditoría de barrera manual
        fin = self.client.get("/api/v2/finanzas/resumen", headers={"Authorization": f"Bearer {tok_fin}"}).json()
        self.assertEqual(fin["vip_activos"], 1)
        self.assertEqual(fin["por_metodo"]["Efectivo"], 4.0)

        audit = self.client.get("/api/v2/admin/audit", headers={"Authorization": f"Bearer {tok_adm}"}).json()
        actions = [a["action"] for a in audit["audit_logs"]]
        self.assertIn("MANUAL_BARRIER", actions)
        self.assertIn("SHIFT_CLOSED", actions)


if __name__ == "__main__":
    unittest.main(verbosity=2)
