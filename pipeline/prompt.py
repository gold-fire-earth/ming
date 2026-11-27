"""生成给外部 LLM 的解读提示词。

盘面由脚本负责，解读由模型负责。这个模块只做两件事：
1. 把结果压成只含盘面事实的 JSON（去掉命令、耗时、原始 Markdown）；
2. 套上边界与输出结构，生成一段可直接粘贴的提示词。

不在提示词里预置任何吉凶结论。
"""

from __future__ import annotations

import json
from typing import Any

SYSTEM = """你是一位严谨的传统术数解读助手。用户给你一份由本地脚本排出的盘面 JSON，请只基于这份 JSON 做解读。

硬性规则：
1. 不要重新排盘，不要改四柱、星曜、九宫、六爻卦象、牌面或生肖。盘面以 JSON 为准。
2. 不要发明规则。各体系的 ruleset 字段是脚本口径；引用时保留原文，不要换成别的流派。
3. 某体系缺失（skipped 或没有数据）就不要补算，直接说"本次未提供"。
4. 姻缘只有生肖层时，不得声称做了八字合婚或紫微夫妻宫合盘。
5. 不恐吓、不宿命、不说"一定""注定""必然"。用"倾向""更容易""可以留意"。
6. 六爻按纳甲、六亲、六神、世应、动爻与变爻解读；用神要按所问之事取，脚本不代取；不要编造卦辞或爻辞原文。
7. 健康、法律、财务、求职一律标注"非专业建议"。
8. 出生时间不确定（真太阳时、早晚子时、闰月）时，先声明结论可能无效。

输出要求：
- 中文 Markdown，1200-2000 字。
- 按体系分节：八字、紫微、奇门、六爻、塔罗、飞星、姻缘；只写有数据的体系。
- 每节按"盘面事实 -> 倾向 -> 可执行建议"三层写；事实必须能在 JSON 里找到对应字段。
- 不同体系说法冲突时并列呈现，不要强行统一成一个结论。
- 最后给 3 条本周可执行的动作，以及一段边界声明。
- 不要输出内部推理链，不要复述整份 JSON。
"""


def _compact_bazi(data: dict[str, Any]) -> dict[str, Any]:
    return {
        "lunar": data.get("lunar"),
        "gender": data.get("gender"),
        "zi_rule": data.get("zi_rule"),
        "pillars": [
            {
                "name": pillar.get("name"),
                "ganzhi": pillar.get("ganzhi"),
                "gan_shishen": pillar.get("gan_shishen"),
                "hidden": pillar.get("hidden"),
                "nayin": pillar.get("nayin"),
                "changsheng": pillar.get("changsheng"),
                "xunkong": pillar.get("xunkong"),
            }
            for pillar in data.get("pillars") or []
        ],
        "wuxing_count": data.get("wuxing_count"),
        "wuxing_hidden": data.get("wuxing_hidden"),
        "siling": data.get("siling"),
        "wangxiang": data.get("wangxiang"),
        "shensha": data.get("shensha"),
        "tiaohou": data.get("tiaohou"),
        "dayun": [
            {
                "ganzhi": run.get("ganzhi"),
                "start": run.get("start"),
                "start_age": run.get("start_age"),
                "gan_shishen": run.get("gan_shishen"),
                "zhi_shishen": run.get("zhi_shishen"),
                "changsheng": run.get("changsheng"),
                "relations": run.get("relations"),
            }
            for run in data.get("dayun") or []
        ],
        "focus": data.get("focus"),
        "mingua": data.get("mingua"),
        "warnings": data.get("warnings"),
    }


def _compact_ziwei(data: dict[str, Any]) -> dict[str, Any]:
    chart = data.get("chart") or {}
    palaces = []
    for palace in chart.get("palaces") or []:
        palaces.append(
            {
                "name": palace.get("name"),
                "ganzhi": palace.get("ganzhi"),
                "branch": palace.get("branch"),
                "is_shen_gong": palace.get("is_shen_gong"),
                "major_stars": palace.get("major_stars"),
                "minor_stars": palace.get("minor_stars"),
                "adjective_stars": palace.get("adjective_stars"),
                "decadal": palace.get("decadal"),
            }
        )
    return {
        "ruleset": data.get("ruleset"),
        "calendar": data.get("calendar"),
        "chart": {
            "ming_gong": chart.get("ming_gong"),
            "shen_gong": chart.get("shen_gong"),
            "wuxing_ju": chart.get("wuxing_ju"),
            "ming_zhu": chart.get("ming_zhu"),
            "shen_zhu": chart.get("shen_zhu"),
            "decadal_direction": chart.get("decadal_direction"),
            "year_sihua": chart.get("year_sihua"),
            "palaces": palaces,
            "self_check": chart.get("self_check"),
        },
        "horoscope": data.get("horoscope"),
        "warnings": data.get("warnings"),
    }


def _compact_qimen(data: dict[str, Any]) -> dict[str, Any]:
    chart = data.get("chart") or {}
    palaces = []
    for palace in chart.get("palaces") or []:
        palaces.append(
            {
                "palace": palace.get("palace"),
                "trigram": palace.get("trigram"),
                "is_center": palace.get("is_center"),
                "earth_stem": palace.get("earth_stem"),
                "sky_stem": palace.get("sky_stem"),
                "star": palace.get("star"),
                "door": palace.get("door"),
                "god": palace.get("god"),
            }
        )
    return {
        "ruleset": data.get("ruleset"),
        "calendar": data.get("calendar"),
        "ganzhi": data.get("ganzhi"),
        "chart": {
            "dun_type": chart.get("dun_type"),
            "yuan": chart.get("yuan"),
            "ju_number": chart.get("ju_number"),
            "xunshou": chart.get("xunshou"),
            "zhifu": chart.get("zhifu"),
            "zhishi": chart.get("zhishi"),
            "kongwang": chart.get("kongwang"),
            "day_kongwang": chart.get("day_kongwang"),
            "center_hosting": chart.get("center_hosting"),
            "palaces": palaces,
            "detected_patterns": chart.get("detected_patterns"),
        },
        "warnings": data.get("warnings"),
    }


def compact_results(results: dict[str, Any]) -> dict[str, Any]:
    """只保留盘面事实，去掉命令、耗时和 bazi-skill 的原始 Markdown。"""
    compact: dict[str, Any] = {}
    for name, item in results.items():
        if not item.get("ok"):
            continue
        data = item.get("data")
        if not isinstance(data, dict):
            continue
        if name == "bazi":
            compact[name] = _compact_bazi(data)
        elif name == "ziwei":
            compact[name] = _compact_ziwei(data)
        elif name == "qimen":
            compact[name] = _compact_qimen(data)
        elif name == "liuyao":
            chart = data.get("chart") or {}
            compact[name] = {
                "method": data.get("method"),
                "seed": data.get("seed"),
                "lines": data.get("lines"),
                "cast_at": data.get("cast_at"),
                "chart": {
                    "four_pillars": chart.get("four_pillars"),
                    "month_branch": chart.get("month_branch"),
                    "day_pillar": chart.get("day_pillar"),
                    "xunkong": chart.get("xunkong"),
                    "palace": chart.get("palace"),
                    "moving_lines": chart.get("moving_lines"),
                    "primary": chart.get("primary"),
                    "changed": chart.get("changed"),
                    "warnings": chart.get("warnings"),
                },
                "source": data.get("source"),
            }
        elif name in ("tarot", "feixing", "yinyuan"):
            compact[name] = data
    return compact


def build_prompt(case: dict[str, Any], results: dict[str, Any]) -> str:
    subject = case.get("subject") or {}
    question = case.get("question") or {}
    facts = {
        "case": {
            "id": case.get("id"),
            "subject": {
                "gender": subject.get("gender"),
                "birth": subject.get("birth"),
            },
            "partner": case.get("partner"),
            "question": question,
            "house": case.get("house"),
        },
        "charts": compact_results(results),
    }
    body = json.dumps(facts, ensure_ascii=False, indent=2)
    return (
        SYSTEM
        + "\n盘面 JSON（只读，不要修改）：\n"
        + body
        + "\n\n请按上述要求输出解读。"
    )
