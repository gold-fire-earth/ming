"""中国地名 → 经纬度（离线，GeoNames CC BY 4.0）。

数据只用于排盘时自动补出生地经度；匹配不到就返回 None，由调用方明确提示“未自动补经度”。
"""

from __future__ import annotations

import gzip
import json
import re
from functools import lru_cache
from pathlib import Path
from typing import Any

DATA = Path(__file__).resolve().parent / "data" / "china_places.json.gz"
SOURCE = "GeoNames CN (CC BY 4.0)"


@lru_cache(maxsize=1)
def _places() -> dict[str, dict[str, Any]]:
    with gzip.open(DATA, "rt", encoding="utf-8") as handle:
        payload = json.load(handle)
    return payload.get("places") or {}


def resolve_place(place: str | None) -> dict[str, Any] | None:
    """从自由文本里取最靠后的县级/市级地名，返回经纬度。"""
    text = str(place or "").strip()
    if not text:
        return None
    places = _places()
    best: tuple[int, int, int, int, dict[str, Any]] | None = None
    for run_match in re.finditer(r"[\u4e00-\u9fff]{2,}", text):
        run = run_match.group(0)
        for start in range(len(run)):
            for end in range(start + 2, min(len(run), start + 10) + 1):
                name = run[start:end]
                item = places.get(name)
                if not item:
                    continue
                # 地名越靠后越具体；同位置再比长度、行政层级、人口。
                score = (
                    run_match.start() + end,
                    end - start,
                    int(item.get("level") or 0),
                    int(item.get("pop") or 0),
                )
                if best is None or score > best[:4]:
                    best = (*score, item)
    if best is None:
        return None
    item = best[4]
    return {
        "query": text,
        "name": item.get("name"),
        "longitude": item.get("lng"),
        "latitude": item.get("lat"),
        "level": item.get("level"),
        "source": SOURCE,
    }
