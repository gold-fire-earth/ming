"""Web API 的最小回归。

只跑 bazi + tarot，避免测试依赖六个引擎的完整链路；
完整链路另有 pipeline/tests 与 deploy/smoke.sh。
"""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from fastapi.testclient import TestClient  # noqa: E402

from app.main import CasePayload, app, build_case  # noqa: E402

CLIENT = TestClient(app)

PAYLOAD = {
    "subject": {
        "name": "测试对象",
        "gender": "男",
        "birth": {"date": "2000-02-10", "time": "08:30", "place": "湖北"},
    },
    "question": {
        "text": "测试问题：是否转向",
        "type": "事业",
        "asked_at": "2026-11-27T10:20",
    },
    "engines": ["bazi", "tarot"],
}


class TestHealthAndDemo(unittest.TestCase):
    def test_health(self):
        response = CLIENT.get("/api/health")
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertTrue(body["ok"])
        self.assertTrue(body["ready"])
        self.assertTrue(body["checks"]["bazi"])
        self.assertTrue(body["checks"]["liuyao_pkg"])
        self.assertIn("liuyao", body["engines"])
        self.assertIn("yinyuan", body["engines"])

    def test_geo_lookup(self):
        response = CLIENT.get("/api/geo", params={"q": "浙江杭州"})
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertAlmostEqual(body["longitude"], 120.16, places=1)
        self.assertEqual(body["source"], "GeoNames CN (CC BY 4.0)")

    def test_demo_case(self):
        response = CLIENT.get("/api/demo", params={"case": "demo-002"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["id"], "demo-002")

    def test_demo_rejects_path_traversal(self):
        response = CLIENT.get("/api/demo", params={"case": "../etc/passwd"})
        self.assertEqual(response.status_code, 400)

    def test_demo_missing(self):
        response = CLIENT.get("/api/demo", params={"case": "nope"})
        self.assertEqual(response.status_code, 404)


class TestRun(unittest.TestCase):
    def test_run_bazi_and_tarot(self):
        response = CLIENT.post("/api/run", json=PAYLOAD)
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertTrue(body["results"]["bazi"]["ok"])
        self.assertTrue(body["results"]["tarot"]["ok"])
        self.assertTrue(body["results"]["bazi_classic"]["skipped"])
        pillars = [p["ganzhi"] for p in body["results"]["bazi"]["data"]["pillars"]]
        self.assertEqual(pillars, ["庚辰", "戊寅", "戊戌", "丙辰"])
        self.assertIn("不要重新排盘", body["prompt"])
        self.assertIn("庚辰", body["report"])
        self.assertEqual(body["case"]["question"]["asked_at"][-6:], "+08:00")

    def test_qimen_only_without_birth_runs(self):
        payload = {
            "subject": {"gender": "男", "birth": {"date": None, "time": None, "place": None}},
            "question": {
                "text": "明天会更好吗",
                "type": "事业",
                "asked_at": "2026-11-28T12:20:00+08:00",
                "city": "杭州",
                "goal": "能不能成",
                "stage": "进行中",
                "mode": "detail",
            },
            "engines": ["qimen"],
        }
        response = CLIENT.post("/api/run", json=payload)
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertTrue(body["results"]["qimen"]["ok"])
        self.assertEqual(body["results"]["qimen"]["data"]["normalized_input"]["city"], "杭州")
        self.assertIn("奇门解盘工作协议", body["prompt"])
        self.assertEqual(body["case"]["subject"]["birth"]["date"], None)

    def test_bad_date_is_rejected(self):
        payload = dict(PAYLOAD)
        payload["subject"] = {**PAYLOAD["subject"], "birth": {"date": "2000-13-01"}}
        response = CLIENT.post("/api/run", json=payload)
        self.assertEqual(response.status_code, 422)

    def test_empty_question_is_rejected(self):
        payload = dict(PAYLOAD)
        payload["question"] = {**PAYLOAD["question"], "text": ""}
        response = CLIENT.post("/api/run", json=payload)
        self.assertEqual(response.status_code, 422)

    def test_build_case_auto_fills_bazi_longitude(self):
        payload = dict(PAYLOAD)
        payload["engines"] = ["bazi"]
        payload["subject"] = {
            "gender": "男",
            "birth": {"date": "1998-03-04", "time": "08:30", "place": "浙江杭州"},
        }
        case = build_case(CasePayload.model_validate(payload))
        self.assertIsNotNone(case["subject"]["birth"]["longitude"])

    def test_build_case_normalizes_naive_time_to_cst(self):
        case = build_case(CasePayload.model_validate(PAYLOAD))
        self.assertTrue(case["question"]["asked_at"].endswith("+08:00"))
        self.assertTrue(case["id"].startswith("web-"))


if __name__ == "__main__":
    unittest.main()
