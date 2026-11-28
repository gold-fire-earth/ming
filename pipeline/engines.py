"""统一调用各仓库里的确定性排盘脚本。

本模块刻意不重新实现任何术数规则：只负责拼命令行、收集 JSON / 文本，
并把上游的 ruleset / warnings 原样带回。结论必须由脚本输出驱动。
"""

from __future__ import annotations

import hashlib
import json
import os
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path
from typing import Any

from .geo import resolve_place

ROOT = Path(__file__).resolve().parent.parent
VENV_PYTHON = ROOT / ".venv" / "bin" / "python"
PYTHON = os.environ.get("MING_PYTHON") or (
    str(VENV_PYTHON) if VENV_PYTHON.exists() else sys.executable
)

TIMEOUT = 180


class EngineError(RuntimeError):
    """排盘脚本返回非零退出码，或输出无法解析。"""


def _run(cmd: list[str], timeout: int = TIMEOUT) -> str:
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "TZ": "Asia/Shanghai"}
    proc = subprocess.run(
        cmd, cwd=str(ROOT), capture_output=True, text=True, timeout=timeout, env=env
    )
    if proc.returncode != 0:
        detail = (proc.stderr or proc.stdout or "").strip()
        if len(detail) > 1600:
            detail = "…" + detail[-1600:]
        raise EngineError(f"命令失败（exit {proc.returncode}）：{' '.join(cmd)}\n{detail}")
    return proc.stdout


def _run_json(cmd: list[str]) -> Any:
    out = _run(cmd)
    try:
        return json.loads(out)
    except json.JSONDecodeError as exc:  # pragma: no cover - 上游输出异常时才会触发
        raise EngineError(f"输出不是合法 JSON：{exc}\n{out[:800]}") from exc


def _finish(fn: Any) -> dict[str, Any]:
    """执行一个引擎函数，把结果规范成 {ok, data/cmd/duration_ms}。"""
    started = time.monotonic()
    cmd: list[str] = []
    try:
        cmd, data = fn()
        return {
            "ok": True,
            "cmd": cmd,
            "duration_ms": int((time.monotonic() - started) * 1000),
            "data": data,
        }
    except Exception as exc:  # noqa: BLE001 - 引擎失败不应中断整个案例
        return {
            "ok": False,
            "cmd": cmd,
            "duration_ms": int((time.monotonic() - started) * 1000),
            "error": str(exc),
        }


def question_year(case: dict[str, Any]) -> int | None:
    asked = case.get("question", {}).get("asked_at")
    if asked:
        try:
            return datetime.fromisoformat(asked).year
        except ValueError:
            pass
    return case.get("year")


def asked_at(case: dict[str, Any]) -> datetime:
    asked = case.get("question", {}).get("asked_at")
    if asked:
        try:
            return datetime.fromisoformat(asked)
        except ValueError:
            pass
    return datetime.now().astimezone()


def _birth_text(case: dict[str, Any], with_time: bool = True) -> str:
    birth = case["subject"]["birth"]
    text = birth["date"]
    if with_time and birth.get("time"):
        text += " " + birth["time"]
    return text


def _gender_flag(case: dict[str, Any]) -> str:
    return "m" if case["subject"]["gender"] == "男" else "f"


def run_bazi(case: dict[str, Any]) -> tuple[list[str], Any]:
    """堪舆子 bazi-mingli：结构化四柱 / 大运 / 流年 / 神煞 / 调候。"""
    birth = case["subject"]["birth"]
    if birth.get("calendar", "solar") != "solar":
        raise EngineError("pipeline v1 仅支持阳历输入；农历请先换算")
    cmd = [
        PYTHON,
        str(ROOT / "fengshui.skill/skills/bazi-mingli/scripts/bazi.py"),
        "--birth",
        _birth_text(case),
        "--gender",
        _gender_flag(case),
        "--json",
    ]
    longitude = birth.get("longitude")
    if longitude is None and birth.get("place"):
        hit = resolve_place(birth.get("place"))
        if hit:
            longitude = hit["longitude"]
    if longitude is not None:
        cmd += ["--longitude", str(longitude)]
    if birth.get("zi_rule") in ("next", "same"):
        cmd += ["--zi", birth["zi_rule"]]
    if question_year(case):
        cmd += ["--year", str(question_year(case))]
    return cmd, _run_json(cmd)


def run_bazi_classic(case: dict[str, Any]) -> tuple[list[str], str]:
    """bazi-skill 的零依赖排盘，作为交叉校验（Markdown 文本）。"""
    birth = case["subject"]["birth"]
    cmd = [
        PYTHON,
        str(ROOT / "bazi-skill/scripts/pai_pan.py"),
        "--solar",
        birth["date"],
        "--sex",
        case["subject"]["gender"],
    ]
    if birth.get("time"):
        cmd += ["--hour", birth["time"]]
    if birth.get("place"):
        cmd += ["--place", birth["place"]]
    if case.get("subject", {}).get("deceased_year"):
        cmd += ["--deceased-year", str(case["subject"]["deceased_year"])]
    return cmd, _run(cmd)


def qimen_payload(case: dict[str, Any]) -> dict[str, Any]:
    """把访谈结果整理成上游 qimen_cli 的输入。

    上游要求 location 是对象；只写平铺 city 会被忽略。
    访谈里的 goal/stage/mode 不进排盘脚本，留给提示词编译器使用。
    """
    q = case.get("question", {})
    asked = asked_at(case)
    return {
        "time_input": {
            "year": asked.year,
            "month": asked.month,
            "day": asked.day,
            "hour": asked.hour,
            "minute": asked.minute,
        },
        "calendar_type": "solar",
        "question_type": q.get("type", ""),
        "question_goal": q.get("text", ""),
        "location": {
            "country": q.get("country") or "中国",
            "city": q.get("city") or "",
            "timezone": q.get("timezone") or "Asia/Shanghai",
        },
    }


def run_qimen(case: dict[str, Any], outdir: Path) -> tuple[list[str], Any]:
    """奇门遁甲：先用脚本排盘，JSON 内含 ruleset 口径块。"""
    payload = qimen_payload(case)
    inp = outdir / "qimen_input.json"
    out = outdir / "qimen.json"
    inp.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    cmd = [
        PYTHON,
        str(ROOT / "Numerologist_skills/qimen-dunjia/scripts/qimen_cli.py"),
        "--input",
        str(inp),
        "--output",
        str(out),
    ]
    _run(cmd)
    return cmd, json.loads(out.read_text(encoding="utf-8"))


def run_ziwei(case: dict[str, Any], outdir: Path) -> tuple[list[str], Any]:
    """紫微斗数：三合派排盘 + 大限 / 流年。"""
    qyear = question_year(case) or asked_at(case).year
    payload = {
        "birth_time": _birth_text(case),
        "gender": case["subject"]["gender"],
        "query_year": qyear,
    }
    inp = outdir / "ziwei_input.json"
    out = outdir / "ziwei.json"
    inp.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    cmd = [
        PYTHON,
        str(ROOT / "Numerologist_skills/ziwei-doushu/scripts/ziwei_cli.py"),
        "--input",
        str(inp),
        "--output",
        str(out),
    ]
    _run(cmd)
    return cmd, json.loads(out.read_text(encoding="utf-8"))


def tarot_seed(case: dict[str, Any]) -> int:
    configured = case.get("tarot", {}).get("seed")
    if configured is not None:
        return int(configured)
    raw = f'{case["id"]}|{case.get("question", {}).get("text", "")}'
    return int(hashlib.sha256(raw.encode("utf-8")).hexdigest()[:8], 16) % 1_000_000


def tarot_time_factor(case: dict[str, Any]) -> str:
    configured = case.get("tarot", {}).get("time_factor")
    if configured:
        return str(configured)
    hour = asked_at(case).hour
    if hour < 12:
        return "morning"
    if hour < 18:
        return "afternoon"
    return "night"


def run_tarot(case: dict[str, Any]) -> tuple[list[str], Any]:
    """塔罗：seed + time_factor 固定，可复现同一次抽牌。"""
    q = case.get("question", {})
    cmd = [
        PYTHON,
        str(ROOT / "tarot-skill/scripts/draw.py"),
        "--spread",
        str(case.get("tarot", {}).get("spread", "three")),
        "--seed",
        str(tarot_seed(case)),
        "--time-factor",
        tarot_time_factor(case),
    ]
    if q.get("text"):
        cmd += ["--question", q["text"]]
    return cmd, _run_json(cmd)


def run_feixing(case: dict[str, Any]) -> tuple[list[str], Any]:
    """玄空飞星：仅在案例提供住宅朝向时运行。"""
    house = case.get("house")
    if not house:
        raise EngineError("案例未提供 house（朝向 / 入住年份），跳过飞星")
    cmd = [
        PYTHON,
        str(ROOT / "fengshui.skill/skills/fengshui-master/scripts/fengshui.py"),
        "feixing",
        "--facing",
        str(house["facing"]),
        "--year",
        str(house["move_in_year"]),
        "--json",
    ]
    if house.get("annual"):
        cmd += ["--annual", str(house["annual"])]
    if house.get("tigua"):
        cmd += ["--tigua"]
    return cmd, _run_json(cmd)


def run_liuyao(case: dict[str, Any]) -> tuple[list[str], Any]:
    """六爻：三枚铜钱起卦 + 纳甲排盘，seed 固定可复现。"""
    from .liuyao import cast_case

    return [], cast_case(case)


def run_yinyuan(case: dict[str, Any]) -> tuple[list[str], Any]:
    """姻缘：只跑可确定性的生肖层，具体解读交给 references + 模型。"""
    if not case.get("partner"):
        raise EngineError("案例未提供 partner，无法做生肖配对")
    from .yinyuan import analyze

    return [], analyze(case)


ENGINE_LABELS = {
    "bazi": "八字（堪舆子）",
    "bazi_classic": "八字（bazi-skill 零依赖交叉校验）",
    "qimen": "奇门遁甲",
    "ziwei": "紫微斗数",
    "tarot": "塔罗",
    "liuyao": "六爻（纳甲）",
    "feixing": "玄空飞星",
    "yinyuan": "姻缘（生肖层）",
}


def run_engines(
    case: dict[str, Any], outdir: Path, skip: set[str] | None = None
) -> dict[str, Any]:
    """跑完一个案例的全部引擎，失败只记录不抛错。"""
    skip = skip or set()
    outdir.mkdir(parents=True, exist_ok=True)
    runners = {
        "bazi": lambda: run_bazi(case),
        "bazi_classic": lambda: run_bazi_classic(case),
        "qimen": lambda: run_qimen(case, outdir),
        "ziwei": lambda: run_ziwei(case, outdir),
        "tarot": lambda: run_tarot(case),
        "liuyao": lambda: run_liuyao(case),
        "feixing": lambda: run_feixing(case),
        "yinyuan": lambda: run_yinyuan(case),
    }
    results: dict[str, Any] = {}
    for name, fn in runners.items():
        if name in skip:
            results[name] = {"ok": False, "skipped": True, "error": "按参数跳过"}
            continue
        if name == "feixing" and not case.get("house"):
            results[name] = {"ok": False, "skipped": True, "error": "案例未提供 house（朝向 / 入住年份）"}
            continue
        if name == "yinyuan" and not case.get("partner"):
            results[name] = {"ok": False, "skipped": True, "error": "案例未提供 partner（对象数据）"}
            continue
        results[name] = _finish(fn)
    return results
