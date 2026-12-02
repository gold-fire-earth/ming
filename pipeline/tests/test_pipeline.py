"""pipeline 的最小回归：案例校验、报告结构、抽牌可复现。"""

from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(ROOT))

from pipeline.engines import qimen_payload, run_bazi, run_liuyao, run_tarot, run_yinyuan, tarot_seed, tarot_time_factor  # noqa: E402
from pipeline.geo import resolve_place  # noqa: E402
from pipeline.prompt import build_prompt  # noqa: E402
from pipeline.report import render_report  # noqa: E402
from pipeline.run_case import CaseError, load_case, validate_case  # noqa: E402
from pipeline.yinyuan import analyze, pair_notes, relation_detail, relation_label, zodiac_for_date  # noqa: E402

DEMO = ROOT / "cases" / "demo-003" / "case.json"
DEMO2 = ROOT / "cases" / "demo-002" / "case.json"


class TestCaseLoading(unittest.TestCase):
    def test_demo_case_loads(self):
        case = load_case(DEMO)
        self.assertEqual(case["id"], "demo-003")
        self.assertEqual(case["subject"]["gender"], "男")

    def test_qimen_only_case_can_skip_birth(self):
        case = load_case(DEMO)
        case["engines"] = ["qimen"]
        case["subject"]["birth"]["date"] = None
        validate_case(case)

    def test_bazi_case_still_needs_birth(self):
        case = load_case(DEMO)
        case["engines"] = ["bazi"]
        case["subject"]["birth"]["date"] = None
        with self.assertRaises(CaseError):
            validate_case(case)

    def test_missing_question_is_rejected(self):
        case = json.loads(DEMO.read_text(encoding="utf-8"))
        case["question"]["text"] = ""
        with self.assertRaises(CaseError):
            validate_case(case)

    def test_bad_gender_is_rejected(self):
        case = json.loads(DEMO.read_text(encoding="utf-8"))
        case["subject"]["gender"] = "男男"
        with self.assertRaises(CaseError):
            validate_case(case)


class TestEngines(unittest.TestCase):
    def test_place_resolves_to_county_longitude(self):
        hit = resolve_place("广西壮族自治区南宁市宾阳县")
        self.assertIsNotNone(hit)
        self.assertAlmostEqual(hit["longitude"], 108.9343, places=2)
        self.assertEqual(hit["name"], "宾阳县")

    def test_qimen_payload_uses_location_and_interview(self):
        case = load_case(DEMO)
        case["question"].update({
            "city": "杭州",
            "goal": "能不能成",
            "stage": "进行中",
            "mode": "detail",
        })
        payload = qimen_payload(case)
        self.assertEqual(payload["location"]["city"], "杭州")
        self.assertEqual(payload["location"]["timezone"], "Asia/Shanghai")
        self.assertEqual(payload["calendar_type"], "solar")
        self.assertEqual(payload["question_type"], case["question"]["type"])

    def test_bazi_true_solar_and_zi_rule_change_day_hour(self):
        # 上游 same 口径：晚子不换日，时干按次日；这是流派口径，不是手算的甲子。
        case = load_case(DEMO)
        case["subject"]["birth"].update({
            "date": "1995-06-15",
            "time": "00:05",
            "longitude": 108.93,
            "zi_rule": "same",
        })
        _, solar = run_bazi(case)
        self.assertEqual([p["ganzhi"] for p in solar["pillars"]], ["乙亥", "壬午", "丙子", "庚子"])
        self.assertIsNotNone(solar["moment"]["solar"])
        self.assertEqual(solar["zi_alt"]["day"], "丁丑")
        self.assertEqual(solar["zi_alt"]["time"], "庚子")

        case["subject"]["birth"]["longitude"] = None
        case["subject"]["birth"]["zi_rule"] = "next"
        _, standard = run_bazi(case)
        self.assertEqual([p["ganzhi"] for p in standard["pillars"]], ["乙亥", "壬午", "丁丑", "庚子"])

    def test_bazi_pillars_match_zero_dep_engine(self):
        case = load_case(DEMO)
        _, data = run_bazi(case)
        pillars = [p["ganzhi"] for p in data["pillars"]]
        self.assertEqual(pillars, ["戊寅", "甲寅", "庚戌", "庚辰"])

    def test_tarot_is_reproducible(self):
        case = load_case(DEMO)
        _, first = run_tarot(case)
        _, second = run_tarot(case)
        self.assertEqual(first, second)
        self.assertEqual(first["seed"], tarot_seed(case))

    def test_time_factor_from_asked_at(self):
        case = load_case(DEMO)
        self.assertEqual(tarot_time_factor(case), "morning")


class TestLiuyao(unittest.TestCase):
    def test_cast_is_reproducible(self):
        case = load_case(DEMO)
        _, first = run_liuyao(case)
        _, second = run_liuyao(case)
        self.assertEqual(first["lines"], second["lines"])
        self.assertEqual(first["chart"]["primary"]["name"], second["chart"]["primary"]["name"])
        self.assertEqual(len(first["lines"]), 6)
        self.assertIn(first["chart"]["primary"]["name"], first["text"])

    def test_manual_lines_are_used(self):
        case = load_case(DEMO)
        case["liuyao"] = {"lines": [7, 8, 9, 7, 6, 8]}
        _, data = run_liuyao(case)
        self.assertEqual(data["lines"], [7, 8, 9, 7, 6, 8])
        self.assertEqual(data["method"], "手动爻值")
        self.assertEqual(data["chart"]["primary"]["name"], "雷火丰")


class TestYinyuan(unittest.TestCase):
    def test_zodiac_uses_lunar_year(self):
        self.assertEqual(zodiac_for_date("2000-02-10")["zodiac"], "龙")
        # 1990-01-20 仍在己巳农历年内，不能按公历年直接减 4。
        self.assertEqual(zodiac_for_date("1990-01-20")["zodiac"], "蛇")

    def test_matrix_labels_and_subtypes(self):
        self.assertEqual(relation_label("鼠", "牛"), "合")
        self.assertEqual(relation_detail("子", "丑", "合")["subtype"], "六合")
        self.assertEqual(relation_label("鼠", "龙"), "合")
        self.assertEqual(relation_detail("子", "辰", "合")["subtype"], "三合")
        self.assertEqual(relation_label("鼠", "马"), "冲")
        self.assertEqual(relation_label("鼠", "羊"), "害")
        self.assertEqual(relation_label("鼠", "兔"), "刑")
        self.assertEqual(relation_label("龙", "龙"), "普")

    def test_reference_note_is_extracted(self):
        notes = pair_notes("鼠", "牛")
        self.assertTrue(notes)
        self.assertIn("子丑合化土", notes[0]["text"])

    def test_demo2_pair_is_sanhe(self):
        case = load_case(DEMO2)
        _, data = run_yinyuan(case)
        self.assertEqual(data["relation"]["subtype"], "三合")
        self.assertEqual(data["relation"]["score"], 85)
        self.assertEqual(data["subject"]["zodiac"], "龙")
        self.assertEqual(data["partner"]["zodiac"], "鼠")

    def test_analyze_requires_partner(self):
        case = load_case(DEMO)
        with self.assertRaises(ValueError):
            analyze(case)


class TestPrompt(unittest.TestCase):
    def test_prompt_has_boundaries_and_facts(self):
        case = load_case(DEMO)
        _, bazi = run_bazi(case)
        _, tarot = run_tarot(case)
        results = {
            "bazi": {"ok": True, "data": bazi},
            "tarot": {"ok": True, "data": tarot},
            "ziwei": {"ok": False, "skipped": True},
        }
        prompt = build_prompt(case, results)
        self.assertIn("不要重新排盘", prompt)
        self.assertIn("健康、法律、财务、求职", prompt)
        self.assertIn("戊寅", prompt)
        self.assertIn("八字时间口径", prompt)
        self.assertIn("时柱口径", prompt)
        self.assertIn("硬性规则", prompt)
        self.assertNotIn("/Users/", prompt)
        self.assertNotIn("duration_ms", prompt)


class TestQimenPrompt(unittest.TestCase):
    def test_qimen_prompt_has_workflow_and_checks(self):
        case = load_case(DEMO)
        case["question"].update({
            "type": "事业",
            "city": "杭州",
            "goal": "能不能成",
            "stage": "进行中",
            "mode": "detail",
        })
        prompt = build_prompt(case, {"qimen": {"ok": True, "data": {"chart": {}}}})
        self.assertIn("奇门解盘工作协议", prompt)
        self.assertIn("主用神：开门", prompt)
        self.assertIn("能不能成", prompt)
        self.assertIn("门迫", prompt)
        self.assertIn("已确认信息与未知信息", prompt)
        self.assertIn("杭州", prompt)


class TestReport(unittest.TestCase):
    def test_report_has_all_sections_and_disclaimer(self):
        case = load_case(DEMO)
        _, bazi = run_bazi(case)
        _, tarot = run_tarot(case)
        _, liuyao = run_liuyao(case)
        results = {
            "bazi": {"ok": True, "duration_ms": 1, "data": bazi},
            "tarot": {"ok": True, "duration_ms": 1, "data": tarot},
            "liuyao": {"ok": True, "duration_ms": 1, "data": liuyao},
            "qimen": {"ok": False, "skipped": True, "error": "test"},
            "ziwei": {"ok": False, "skipped": True, "error": "test"},
            "bazi_classic": {"ok": False, "skipped": True, "error": "test"},
            "feixing": {"ok": False, "skipped": True, "error": "test"},
        }
        report = render_report(case, results, interpretation="测试解读。")
        for heading in ("## 二、八字", "## 三、紫微斗数", "## 四、奇门遁甲", "## 五、六爻（纳甲）", "## 六、塔罗", "## 九、综合解读"):
            self.assertIn(heading, report)
        self.assertIn("测试解读。", report)
        self.assertIn("不构成医疗、法律、财务", report)
        self.assertIn("戊寅", report)


if __name__ == "__main__":
    unittest.main()
