"""姻缘：可确定性计算的部分只有生肖层。

数据源：yinyuan-skills/references/zodiac-compatibility.md
- 第 7 节的 12x12 速查表提供合 / 冲 / 害 / 刑 / 破 / 普；
- 各节的具体配对解读按原文摘录，不重写。

生肖按农历年取（lunar_python 的 getYearShengXiao），与参考文献口径一致。
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
REFERENCE = ROOT / "yinyuan-skills/references/zodiac-compatibility.md"

ZODIACS = ["鼠", "牛", "虎", "兔", "龙", "蛇", "马", "羊", "猴", "鸡", "狗", "猪"]
BRANCHES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"]
BRANCH_TO_ZODIAC = dict(zip(BRANCHES, ZODIACS))

LIUHE = {
    frozenset(pair)
    for pair in [("子", "丑"), ("寅", "亥"), ("卯", "戌"), ("辰", "酉"), ("巳", "申"), ("午", "未")]
}
SANHE = [
    frozenset(["申", "子", "辰"]),
    frozenset(["寅", "午", "戌"]),
    frozenset(["巳", "酉", "丑"]),
    frozenset(["亥", "卯", "未"]),
]

SCORES = {"六合": 95, "三合": 85, "冲": 50, "害": 60}

_MATRIX_CACHE: dict[tuple[str, str], str] | None = None


def _matrix() -> dict[tuple[str, str], str]:
    """解析速查表，得到 (行生肖, 列生肖) -> 合/冲/害/刑/破/普。"""
    global _MATRIX_CACHE
    if _MATRIX_CACHE is not None:
        return _MATRIX_CACHE
    matrix: dict[tuple[str, str], str] = {}
    if not REFERENCE.exists():
        _MATRIX_CACHE = matrix
        return matrix
    for line in REFERENCE.read_text(encoding="utf-8").splitlines():
        match = re.match(r"^\|\s*\*\*(.)\*\*\s*\|(.+)\|\s*$", line)
        if not match:
            continue
        row = match.group(1)
        cells = [cell.strip().replace("**", "") for cell in match.group(2).split("|")]
        if len(cells) != len(ZODIACS):
            continue
        for column, cell in zip(ZODIACS, cells):
            matrix[(row, column)] = cell
    _MATRIX_CACHE = matrix
    return matrix


def zodiac_for_date(date_text: str) -> dict[str, Any]:
    """按农历年取生肖与地支；date_text 为 YYYY-MM-DD。"""
    from datetime import date

    parsed = date.fromisoformat(date_text)
    try:
        from lunar_python import Solar

        lunar = Solar.fromYmd(parsed.year, parsed.month, parsed.day).getLunar()
        branch = lunar.getYearInGanZhi()[1]
        zodiac = lunar.getYearShengXiao()
        lunar_text = lunar.toString()
        approximate = False
    except ImportError:
        branch = BRANCHES[(parsed.year - 4) % 12]
        zodiac = BRANCH_TO_ZODIAC[branch]
        lunar_text = ""
        approximate = True
    return {
        "date": parsed.isoformat(),
        "branch": branch,
        "zodiac": zodiac,
        "lunar_year_text": lunar_text,
        "approximate": approximate,
    }


def relation_label(subject_zodiac: str, partner_zodiac: str) -> str:
    label = _matrix().get((subject_zodiac, partner_zodiac), "普")
    return "普" if label in ("-", "") else label


def relation_detail(subject_branch: str, partner_branch: str, label: str) -> dict[str, Any]:
    pair = frozenset([subject_branch, partner_branch])
    subtype = ""
    if label == "合":
        subtype = "六合" if pair in LIUHE else "三合"
    score = SCORES.get(subtype) if subtype else SCORES.get(label)
    return {"label": label, "subtype": subtype, "score": score}


def pair_notes(subject_zodiac: str, partner_zodiac: str) -> list[dict[str, str]]:
    """从 references 里摘录这对生肖的原文解读。"""
    notes: list[dict[str, str]] = []
    if not REFERENCE.exists():
        return notes
    wanted = {subject_zodiac + " + " + partner_zodiac, partner_zodiac + " + " + subject_zodiac}
    for line in REFERENCE.read_text(encoding="utf-8").splitlines():
        if not line.startswith("|"):
            continue
        cells = [cell.strip() for cell in line.strip().strip("|").split("|")]
        if not cells or cells[0] not in wanted:
            continue
        text = cells[1] if len(cells) > 1 else ""
        notes.append({"pair": cells[0], "text": text})
    return notes


def analyze(case: dict[str, Any]) -> dict[str, Any]:
    subject = case["subject"]
    partner = case.get("partner")
    if not partner:
        raise ValueError("案例未提供 partner，无法做生肖配对")
    subject_info = zodiac_for_date(subject["birth"]["date"])
    partner_info = zodiac_for_date(partner["birth"]["date"])
    label = relation_label(subject_info["zodiac"], partner_info["zodiac"])
    detail = relation_detail(subject_info["branch"], partner_info["branch"], label)
    notes = pair_notes(subject_info["zodiac"], partner_info["zodiac"])
    return {
        "mode": "zodiac-only",
        "source": "yinyuan-skills/references/zodiac-compatibility.md",
        "subject": subject_info,
        "partner": partner_info,
        "relation": {**detail, "cell": label},
        "notes": notes,
        "disclaimer": (
            "生肖配对是八字合婚的简化层，只看出生年份；不代表关系结论。"
            "紫微夫妻宫、八字合婚需另跑对应引擎与 references。"
        ),
    }
