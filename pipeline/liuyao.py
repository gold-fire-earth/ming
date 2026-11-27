"""六爻：确定性的铜钱起卦 + 纳甲排盘。

引擎来自 PyPI 包 liuyao-chart 0.1.0（Apache-2.0），它负责：
- 三枚铜钱爻值（6/7/8/9）到本卦 / 变卦
- 纳甲、六亲、六神、世应、伏神、旬空
我们只做三件事：可复现的种子起卦、把问题时间传进去、统一成 pipeline 的 JSON。
"""

from __future__ import annotations

import hashlib
import random
from datetime import datetime
from typing import Any
from zoneinfo import ZoneInfo

from liuyao_chart import cast as liuyao_cast

from .engines import asked_at

CST = ZoneInfo("Asia/Shanghai")
SOURCE = "liuyao-chart 0.1.0（Apache-2.0，规则改编自 yaomancy/liuyao-engine）"


def cast_seed(case: dict[str, Any]) -> int:
    configured = (case.get("liuyao") or {}).get("seed")
    if configured is not None:
        return int(configured)
    raw = "liuyao|" + str(case.get("id")) + "|" + str((case.get("question") or {}).get("text", ""))
    return int(hashlib.sha256(raw.encode("utf-8")).hexdigest()[:8], 16) % 1_000_000


def lines_from_seed(seed: int) -> list[int]:
    rng = random.Random(seed)
    return [6 + sum(rng.randrange(2) for _ in range(3)) for _ in range(6)]


def _manual_lines(case: dict[str, Any]) -> list[int] | None:
    configured = (case.get("liuyao") or {}).get("lines")
    if configured is None:
        return None
    lines = [int(value) for value in configured]
    if len(lines) != 6 or any(value not in (6, 7, 8, 9) for value in lines):
        raise ValueError("liuyao.lines 必须是 6 个 6/7/8/9 的爻值（初爻到上爻）")
    return lines


def cast_case(case: dict[str, Any]) -> dict[str, Any]:
    manual = _manual_lines(case)
    seed = cast_seed(case)
    lines = manual if manual is not None else lines_from_seed(seed)

    at = asked_at(case)
    if at.tzinfo is None:
        at = at.replace(tzinfo=CST)

    chart = liuyao_cast(lines=lines, at=at, timezone="Asia/Shanghai")
    return {
        "method": "手动爻值" if manual is not None else "三枚铜钱（种子可复现）",
        "seed": seed,
        "lines": lines,
        "cast_at": at.isoformat(timespec="seconds"),
        "chart": chart.model_dump(mode="json"),
        "text": chart.to_text(),
        "source": SOURCE,
    }
