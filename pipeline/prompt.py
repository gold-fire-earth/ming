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
        "moment": data.get("moment"),
        "zi_alt": data.get("zi_alt"),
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
    palace_keys = (
        "palace", "name", "direction", "trigram", "element",
        "earth_stem", "sky_stem", "sky_stems", "stem_relation",
        "hosted_sky_stem", "hosted_stem_relation",
        "star", "hosted_star", "star_element", "star_palace_relation",
        "door", "door_element", "door_palace_relation", "god",
        "is_center", "hosts_center", "hosts_center_sky", "hosting_note",
    )
    palaces = [
        {key: palace.get(key) for key in palace_keys}
        for palace in chart.get("palaces") or []
    ]
    return {
        "normalized_input": data.get("normalized_input"),
        "ruleset": data.get("ruleset"),
        "calendar": data.get("calendar"),
        "ganzhi": data.get("ganzhi"),
        "chart": {
            "dun_type": chart.get("dun_type"),
            "yuan": chart.get("yuan"),
            "ju_number": chart.get("ju_number"),
            "xunshou": chart.get("xunshou"),
            "hidden_yi": chart.get("hidden_yi"),
            "kongwang": chart.get("kongwang"),
            "kongwang_palaces": chart.get("kongwang_palaces"),
            "day_kongwang": chart.get("day_kongwang"),
            "day_kongwang_palaces": chart.get("day_kongwang_palaces"),
            "time_stem_visible": chart.get("time_stem_visible"),
            "day_stem": chart.get("day_stem"),
            "year_stem": chart.get("year_stem"),
            "month_stem": chart.get("month_stem"),
            "hour_yima": chart.get("hour_yima"),
            "day_yima": chart.get("day_yima"),
            "zhifu": chart.get("zhifu"),
            "zhishi": chart.get("zhishi"),
            "center_hosting": chart.get("center_hosting"),
            "door_index": chart.get("door_index"),
            "star_index": chart.get("star_index"),
            "detected_patterns": chart.get("detected_patterns"),
            "palaces": palaces,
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


QIMEN_USE_GOD = {
    "事业": "主用神：开门；辅助：值符、日干。先看开门是否得力、日干与开门的关系、值符是否给到主导权。",
    "财运": "主用神：生门；辅助：戊、日干。先看生门是否受制、戊是否稳、日干能否接住财。",
    "学业": "主用神：景门、天辅；辅助：丁。先看文书/考试相关宫位是否受制。",
    "健康": "主用神：天芮、死门；辅助：日干。只谈趋势，必须附现实就医建议。",
    "出行": "主用神：目标方位所在宫；辅助：开门、生门、值符。先明确方位与目的。",
    "诉讼": "主用神：开门、惊门；辅助：天心、值符。先区分原告/被告与诉求。",
    "感情": "感情用神先看对象性别：男问女取乙，女问男取庚；同性关系优先取六合；辅助看日干与时干。对象性别未知时先声明未知，不得擅自假定。",
    "综合": "先以日干为求测者、时干为所问之事，再按最想判断的目标补主用神；不要一次堆很多用神。",
}


def _qimen_guidance(case: dict[str, Any]) -> str:
    question = case.get("question") or {}
    subject = case.get("subject") or {}
    qtype = str(question.get("type") or "综合")
    goal = str(question.get("goal") or "未填写")
    stage = str(question.get("stage") or "未填写")
    mode = "详细讲解" if question.get("mode") == "detail" else "直接结论"
    city = str(question.get("city") or "未填写")
    target = str(question.get("target_gender") or "未填写")
    use_god = QIMEN_USE_GOD.get(qtype, QIMEN_USE_GOD["综合"])
    return f"""## 奇门解盘工作协议（先走完，再下判断）

### 已确认
- 求测者性别：{subject.get("gender") or "未填写"}
- 所问：{question.get("text") or "未填写"}
- 事项类型：{qtype}
- 最想判断：{goal}
- 当前进展：{stage}
- 起局地点：{city}
- 对方性别：{target}
- 输出方式：{mode}

### 取用神
{use_god}

### 必查清单
1. 先核对 normalized_input / calendar / ganzhi / 局式；时间、时区、地点不一致时先声明。
2. 日干落宫 = 求测者；时干落宫 = 所问之事。先说明两者关系，再谈吉凶。
3. 值符、值使必须分别看落宫，不要默认同宫；中宫寄坤与天禽随天芮要说明。
4. 主用神所在宫：门、星、神、天地盘干、门宫关系、星宫关系逐项看；门迫/门受制要分清。
5. 空亡分时旬空与日旬空；驿马分时马与日马；反吟/伏吟/门反吟整盘合并说明。
6. 脚本 warnings 和 detected_patterns 必须逐条转成白话，不得省略凶格。
7. 输出前检查：是否引用了具体宫位与字段；是否把“空亡”误说成“必败”；是否给了现实边界。

### 输出结构（反馈）
1. 已确认信息与未知信息
2. 规则与默认项
3. 盘面摘要（局式、四柱、值符值使、空亡、驿马）
4. 主用神与取用理由
5. 关键依据（宫位、门星神、天地盘、格局）
6. 核心判断（能/不能/何时/哪边/避开什么）
7. 方位、时机、可执行动作
8. 边界声明；健康/法律/财务/重大决策必须附现实建议

如果访谈字段缺失，直接写明缺什么、会对结论造成什么限制；不要用模型猜测补齐。
"""


def _bazi_guidance(case: dict[str, Any]) -> str:
    birth = (case.get("subject") or {}).get("birth") or {}
    zi_rule = "23:00 换日" if birth.get("zi_rule", "next") == "next" else "00:00 换日"
    solar = "真太阳时" if birth.get("longitude") is not None else "北京时间"
    return f"""## 八字时间口径（先核对，再解盘）
- 出生钟表时间：{birth.get("date") or "—"} {birth.get("time") or "—"}
- 时柱口径：{solar}；子时：{zi_rule}
- 若 JSON 中有 zi_alt，说明生于 23 点后、换日两派并存；必须先说明本盘采用哪一派，再给另一派的日柱/时柱差异，不能只报一个。
- 出生时间不确定或位于时辰边界时，先声明“时柱可能不稳”，不要把时柱结论说死。
"""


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
    parts = [SYSTEM]
    if "bazi" in facts["charts"]:
        parts.append(_bazi_guidance(case))
    if "qimen" in facts["charts"]:
        parts.append(_qimen_guidance(case))
    parts.append("盘面 JSON（只读，不要修改）：\n" + body)
    parts.append("请按上述要求输出解读。")
    return "\n".join(parts)
