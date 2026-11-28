#!/usr/bin/env python3
"""跑完一个案例的闭环：确定性排盘 -> 输出归档 -> Markdown 报告。

用法：
    ./.venv/bin/python pipeline/run_case.py cases/demo-003/case.json
    ./.venv/bin/python pipeline/run_case.py cases/demo-003/case.json --skip feixing
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from pipeline.engines import run_engines  # noqa: E402
from pipeline.prompt import build_prompt  # noqa: E402
from pipeline.report import render_report  # noqa: E402


class CaseError(ValueError):
    pass


def load_case(path: Path) -> dict[str, Any]:
    try:
        case = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError as exc:
        raise CaseError(f"案例文件不存在：{path}") from exc
    except json.JSONDecodeError as exc:
        raise CaseError(f"案例文件不是合法 JSON：{path}\n{exc}") from exc
    validate_case(case)
    return case


def validate_case(case: dict[str, Any]) -> None:
    if not case.get("id"):
        raise CaseError("案例缺少 id")
    subject = case.get("subject") or {}
    birth = subject.get("birth") or {}
    if subject.get("gender") not in ("男", "女"):
        raise CaseError("subject.gender 必须是 男 或 女")

    engines = case.get("engines")
    birth_engines = {"bazi", "bazi_classic", "ziwei", "yinyuan"}
    needs_birth = not engines or bool(birth_engines.intersection(engines))
    if needs_birth and not birth.get("date"):
        raise CaseError("当前流派需要 subject.birth.date（YYYY-MM-DD）")
    if birth.get("date"):
        try:
            from datetime import date

            date.fromisoformat(birth["date"])
        except ValueError as exc:
            raise CaseError(f"subject.birth.date 不是 YYYY-MM-DD：{birth['date']}") from exc
    if not (case.get("question") or {}).get("text"):
        raise CaseError("question.text 必填（没有问题的盘只能算半成品）")
    if case.get("partner"):
        partner = case["partner"]
        if partner.get("gender") not in ("男", "女"):
            raise CaseError("partner.gender 必须是 男 或 女")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="跑完一个术数案例的本地闭环")
    parser.add_argument("case", type=Path, help="案例 JSON 路径，如 cases/demo-003/case.json")
    parser.add_argument(
        "--skip",
        default="",
        help="逗号分隔的引擎名，跳过不跑：bazi,bazi_classic,qimen,ziwei,tarot,feixing",
    )
    parser.add_argument(
        "--interpretation",
        type=Path,
        default=None,
        help="解读 Markdown；默认读案例目录下的 interpretation.md",
    )
    parser.add_argument("--quiet", action="store_true", help="只输出结果摘要 JSON")
    args = parser.parse_args(argv)

    case_path: Path = args.case.resolve()
    case = load_case(case_path)
    case_dir = case_path.parent
    outdir = case_dir / "outputs"
    skip = {s.strip() for s in args.skip.split(",") if s.strip()}

    results = run_engines(case, outdir, skip)
    outdir.mkdir(parents=True, exist_ok=True)
    # 每个引擎的原始输出单独落盘，报告里的每一节都能回溯。
    for name, item in results.items():
        if not item.get("ok"):
            continue
        data = item.get("data")
        if isinstance(data, str):
            (outdir / (name + ".md")).write_text(data, encoding="utf-8")
        else:
            (outdir / (name + ".json")).write_text(
                json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8"
            )
    # 命令里的仓库根路径替换成相对路径，方便提交与换机复跑。
    portable = json.dumps(results, ensure_ascii=False, indent=2).replace(str(ROOT) + "/", "")
    (outdir / "results.json").write_text(portable, encoding="utf-8")

    interpretation_path = args.interpretation or (case_dir / "interpretation.md")
    interpretation = None
    if interpretation_path.exists():
        interpretation = interpretation_path.read_text(encoding="utf-8")

    report = render_report(case, results, interpretation)
    report_path = case_dir / "report.md"
    report_path.write_text(report, encoding="utf-8")

    prompt_path = case_dir / "prompt.md"
    prompt_path.write_text(build_prompt(case, results), encoding="utf-8")

    summary = {
        "case": case["id"],
        "report": str(report_path.relative_to(ROOT)),
        "prompt": str(prompt_path.relative_to(ROOT)),
        "engines": {
            name: {
                "ok": item.get("ok", False),
                "skipped": item.get("skipped", False),
                "duration_ms": item.get("duration_ms", 0),
                "error": item.get("error"),
            }
            for name, item in results.items()
        },
    }
    if args.quiet:
        print(json.dumps(summary, ensure_ascii=False))
    else:
        for name, item in results.items():
            if item.get("skipped"):
                status = "SKIP"
            elif item.get("ok"):
                status = "OK"
            else:
                status = "FAIL"
            line = f"[{status:4}] {name:13} {item.get('duration_ms', 0):>6} ms"
            if item.get("error"):
                line += "  " + item["error"].splitlines()[0][:160]
            print(line)
        print(f"\n报告：{report_path}")
        print(f"原始输出：{outdir}")
    return 0 if all(item.get("ok") or item.get("skipped") for item in results.values()) else 1


if __name__ == "__main__":
    raise SystemExit(main())
