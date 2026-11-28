"""ming · 术数可视化界面的后端。

只做三件事：校验输入、调用 pipeline 引擎、把结构化结果交给前端。
不在这里重写任何术数规则，也不生成吉凶结论。

启动（必须在项目根目录，用仓库里的 .venv）：
  ./dev.sh
  ./.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8080 --reload
  ./.venv/bin/python -m app.main --port 8080
不要 `python app/main.py`：本文件用包内相对导入，不能当脚本跑。
"""

from __future__ import annotations

import importlib.util
import shutil
import tempfile
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import Any, Literal

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator

from pipeline.engines import run_engines
from pipeline.geo import resolve_place
from pipeline.prompt import build_prompt
from pipeline.report import render_report

from .llm import DEFAULT_MODEL, LLMError, generate, load_config
from pipeline.run_case import CaseError, validate_case

ROOT = Path(__file__).resolve().parent.parent
APP_DIR = Path(__file__).resolve().parent
STATIC_DIR = APP_DIR / "static"

CST = timezone(timedelta(hours=8))

app = FastAPI(
    title="ming · 术数排盘",
    version="0.2.0",
    description="七种传统术数的确定性排盘与可视化。排盘由脚本完成，解读由模型负责。",
)


# --------------------------------------------------------------------------- #
# 请求模型
# --------------------------------------------------------------------------- #


class Birth(BaseModel):
    calendar: Literal["solar"] = "solar"
    date: str | None = Field(default=None, description="阳历 YYYY-MM-DD；不排八字/紫微时可留空")
    time: str | None = Field(default=None, description="出生钟点 HH:MM；不确定可留空")
    place: str | None = None
    longitude: float | None = Field(default=None, description="东经为正；给出后按真太阳时排时柱")
    zi_rule: Literal["next", "same"] = Field(default="next", description="子时换日：next=23:00 起换日；same=00:00 换日")

    @field_validator("date")
    @classmethod
    def _date_format(cls, value: str | None) -> str | None:
        if value in (None, ""):
            return None
        try:
            datetime.strptime(value, "%Y-%m-%d")
        except ValueError as exc:
            raise ValueError("日期格式应为 YYYY-MM-DD") from exc
        return value

    @field_validator("time")
    @classmethod
    def _time_format(cls, value: str | None) -> str | None:
        if value in (None, ""):
            return None
        try:
            datetime.strptime(value, "%H:%M")
        except ValueError as exc:
            raise ValueError("时间格式应为 HH:MM") from exc
        return value


class Subject(BaseModel):
    name: str | None = None
    gender: Literal["男", "女"]
    birth: Birth
    deceased_year: int | None = None


class Partner(BaseModel):
    name: str | None = None
    gender: Literal["男", "女"]
    birth: Birth


class Question(BaseModel):
    text: str = Field(min_length=1, max_length=500)
    type: str = "综合"
    asked_at: str | None = Field(default=None, description="ISO 时间；不带时区按东八区处理")
    city: str | None = None
    country: str | None = None
    timezone: str | None = None
    goal: str | None = Field(default=None, max_length=120, description="访谈：最想判断什么")
    stage: str | None = Field(default=None, max_length=120, description="访谈：事情进展到哪一步")
    mode: Literal["brief", "detail"] = "brief"
    target_gender: Literal["男", "女"] | None = None


class Tarot(BaseModel):
    spread: Literal["single", "three", "diamond", "moon", "horseshoe", "celtic"] = "three"
    seed: int | None = None
    time_factor: Literal["morning", "afternoon", "night"] | None = None


class House(BaseModel):
    facing: str | int = Field(description="向首度数或山名，如 187 或 午")
    move_in_year: int
    annual: int | None = None
    tigua: bool = False


class InterpretRequest(BaseModel):
    prompt: str = Field(min_length=1, max_length=200_000)


class CasePayload(BaseModel):
    id: str | None = None
    title: str | None = None
    subject: Subject
    partner: Partner | None = None
    question: Question
    tarot: Tarot = Field(default_factory=Tarot)
    house: House | None = None
    engines: list[str] | None = Field(
        default=None,
        description="要运行的引擎；省略表示全部。可选 bazi/bazi_classic/qimen/ziwei/liuyao/tarot/feixing/yinyuan",
    )


ALL_ENGINES = ("bazi", "bazi_classic", "qimen", "ziwei", "liuyao", "tarot", "feixing", "yinyuan")


def _normalize_asked_at(value: str | None) -> str:
    if not value:
        return datetime.now(CST).isoformat(timespec="seconds")
    try:
        parsed = datetime.fromisoformat(value)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail="asked_at 不是合法 ISO 时间") from exc
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=CST)
    return parsed.isoformat(timespec="seconds")


def build_case(payload: CasePayload) -> dict[str, Any]:
    now = datetime.now(CST)
    case_id = payload.id or f"web-{now:%Y%m%d-%H%M%S}"
    subject = payload.subject.model_dump()
    engines = payload.engines or []
    birth = subject.get("birth") or {}
    if (not engines or "bazi" in engines) and birth.get("longitude") is None and birth.get("place"):
        hit = resolve_place(birth.get("place"))
        if hit:
            subject["birth"]["longitude"] = hit["longitude"]
    case: dict[str, Any] = {
        "id": case_id,
        "title": payload.title or f'{subject.get("name") or "求测者"} · {payload.question.text[:24]}',
        "subject": subject,
        "partner": payload.partner.model_dump() if payload.partner else None,
        "question": {
            **payload.question.model_dump(),
            "asked_at": _normalize_asked_at(payload.question.asked_at),
        },
        "tarot": payload.tarot.model_dump(),
        "house": payload.house.model_dump() if payload.house else None,
        "engines": payload.engines,
    }
    if payload.subject.deceased_year:
        case["subject"]["deceased_year"] = payload.subject.deceased_year
    return case


def _public_results(results: dict[str, Any]) -> dict[str, Any]:
    """去掉命令行的绝对路径，只保留状态和结构化输出。"""
    public: dict[str, Any] = {}
    for name, item in results.items():
        public[name] = {k: v for k, v in item.items() if k != "cmd"}
    return public


# --------------------------------------------------------------------------- #
# 路由
# --------------------------------------------------------------------------- #


REQUIRED_SCRIPTS = {
    "bazi_classic": "bazi-skill/scripts/pai_pan.py",
    "bazi": "fengshui.skill/skills/bazi-mingli/scripts/bazi.py",
    "feixing": "fengshui.skill/skills/fengshui-master/scripts/fengshui.py",
    "qimen": "Numerologist_skills/qimen-dunjia/scripts/qimen_cli.py",
    "ziwei": "Numerologist_skills/ziwei-doushu/scripts/ziwei_cli.py",
    "tarot": "tarot-skill/scripts/draw.py",
    "yinyuan_ref": "yinyuan-skills/references/zodiac-compatibility.md",
}


@app.get("/api/health")
def health() -> dict[str, Any]:
    checks = {
        name: (ROOT / relative).exists()
        for name, relative in REQUIRED_SCRIPTS.items()
    }
    checks["liuyao_pkg"] = importlib.util.find_spec("liuyao_chart") is not None
    return {
        "ok": True,
        "ready": all(checks.values()),
        "checks": checks,
        "app": "ming",
        "version": app.version,
        "engines": list(ALL_ENGINES),
        "llm": load_config().public(),
        "time": datetime.now(CST).isoformat(timespec="seconds"),
    }


@app.get("/api/geo")
def geo(q: str) -> dict[str, Any]:
    hit = resolve_place(q)
    if not hit:
        raise HTTPException(status_code=404, detail="未匹配到中国地名；请手动填经度")
    return hit


@app.get("/api/demo")
def demo(case: str = "demo-003") -> dict[str, Any]:
    import json
    import re

    if not re.fullmatch(r"[A-Za-z0-9_-]{1,64}", case):
        raise HTTPException(status_code=400, detail="案例 ID 不合法")
    path = ROOT / "cases" / case / "case.json"
    if not path.exists():
        raise HTTPException(status_code=404, detail="示例案例不存在")
    return json.loads(path.read_text(encoding="utf-8"))


@app.post("/api/run")
def run_case(payload: CasePayload) -> dict[str, Any]:
    case = build_case(payload)
    try:
        validate_case(case)
    except CaseError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    skip = set(ALL_ENGINES) - set(payload.engines or ALL_ENGINES)
    workdir = Path(tempfile.mkdtemp(prefix="ming-web-"))
    try:
        results = run_engines(case, workdir, skip=skip)
    finally:
        shutil.rmtree(workdir, ignore_errors=True)

    report = render_report(case, results)
    return {
        "case": case,
        "results": _public_results(results),
        "report": report,
        "prompt": build_prompt(case, results),
        "generated_at": datetime.now(CST).isoformat(timespec="seconds"),
    }


@app.post("/api/interpret")
def interpret(request: InterpretRequest) -> dict[str, Any]:
    config = load_config()
    if not config.configured:
        detail = config.error or (
            "未配置解读模型：在项目根目录创建 config.env（可复制 config.example.env），"
            "填入 MING_LLM_API_KEY 后重启服务。"
        )
        raise HTTPException(status_code=503, detail=detail)
    try:
        text = generate(request.prompt, config)
    except LLMError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    return {
        "text": text,
        "provider": config.provider,
        "model": config.model or DEFAULT_MODEL,
    }


@app.get("/")
def index() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


if __name__ == "__main__":
    # 在项目根目录运行：./.venv/bin/python -m app.main --port 8080
    # 注意：不要用 python app/main.py，包内相对导入会失败。
    import argparse
    import os

    import uvicorn

    parser = argparse.ArgumentParser(description="ming 本地服务")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=int(os.environ.get("PORT", "8765")))
    parser.add_argument("--reload", action="store_true", help="改代码自动重载")
    args = parser.parse_args()

    uvicorn.run("app.main:app", host=args.host, port=args.port, reload=args.reload)
