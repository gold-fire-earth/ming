#!/usr/bin/env python3
"""配置（或检查）解读模型。

用法：
    ./configure                 # 交互式填写 DeepSeek key，测试连接后写入 config.env
    ./configure --show          # 只显示当前配置（key 打码）
    ./configure --no-test       # 跳过连接测试
    ./configure --key-stdin     # 从 stdin 读 key，方便脚本/agent 使用

只写项目根目录的 config.env（权限 600），不打印完整 key。
"""

from __future__ import annotations

import argparse
import getpass
import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONFIG = Path(os.environ.get("MING_CONFIG_FILE", str(ROOT / "config.env"))).expanduser()
DEFAULT_BASE = "https://api.deepseek.com"
DEFAULT_MODEL = "deepseek-chat"
PLACEHOLDERS = ("在这里填", "your-api-key", "your_key", "sk-xxx", "sk-...")


def mask(key: str) -> str:
    if not key:
        return "（未填写）"
    if is_placeholder(key):
        return "（占位符）"
    if len(key) <= 10:
        return "*" * len(key)
    return key[:4] + "*" * (len(key) - 8) + key[-4:]


def read_current() -> dict[str, str]:
    values: dict[str, str] = {}
    if not CONFIG.exists():
        return values
    for raw in CONFIG.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        values[key.strip()] = value.strip().strip("'").strip('"')
    return values


def is_placeholder(key: str) -> bool:
    return not key or any(marker in key for marker in PLACEHOLDERS)


def test_connection(base_url: str, key: str, model: str, timeout: int = 20) -> str:
    url = base_url.rstrip("/")
    if not url.endswith("/chat/completions"):
        url += "/chat/completions"
    payload = {
        "model": model,
        "messages": [{"role": "user", "content": "只回复 OK"}],
        "max_tokens": 8,
        "temperature": 0,
        "stream": False,
    }
    request = urllib.request.Request(
        url,
        data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": "Bearer " + key,
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            raw = response.read().decode("utf-8", errors="replace")
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")[:500]
        raise RuntimeError(f"HTTP {exc.code}：{detail}") from exc
    except urllib.error.URLError as exc:
        raise RuntimeError(f"连接失败：{exc.reason}") from exc
    except TimeoutError as exc:
        raise RuntimeError("连接超时") from exc
    try:
        data = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise RuntimeError("返回不是 JSON：" + raw[:200]) from exc
    if isinstance(data, dict) and data.get("error"):
        raise RuntimeError("接口返回错误：" + str(data["error"])[:300])
    choices = data.get("choices") if isinstance(data, dict) else None
    if not choices:
        raise RuntimeError("返回缺少 choices：" + raw[:200])
    message = choices[0].get("message") or {}
    text = message.get("content") or choices[0].get("text") or ""
    return str(text).strip() or "（空返回）"


def write_config(base_url: str, key: str, model: str, timeout: int) -> None:
    text = (
        "# ming 解读模型配置（由 ./configure 生成）\n"
        "# 本文件已在 .gitignore；只在本机与服务端使用。\n"
        "MING_LLM_PROVIDER=http\n"
        f"MING_LLM_BASE_URL={base_url}\n"
        f"MING_LLM_API_KEY={key}\n"
        f"MING_LLM_MODEL={model}\n"
        f"MING_LLM_TIMEOUT={timeout}\n"
    )
    temp = CONFIG.with_suffix(".env.tmp")
    fd = os.open(temp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as handle:
        handle.write(text)
    os.replace(temp, CONFIG)
    os.chmod(CONFIG, 0o600)


def main() -> int:
    parser = argparse.ArgumentParser(description="配置 ming 的解读模型（DeepSeek 等 OpenAI 兼容接口）")
    parser.add_argument("--show", action="store_true", help="只显示当前配置，不写入")
    parser.add_argument("--no-test", action="store_true", help="保存前不测试连接")
    parser.add_argument("--key-stdin", action="store_true", help="从 stdin 读 key（适合脚本）")
    parser.add_argument("--base-url", default=None)
    parser.add_argument("--model", default=None)
    parser.add_argument("--timeout", type=int, default=120)
    args = parser.parse_args()

    current = read_current()
    current_key = current.get("MING_LLM_API_KEY", "")
    current_base = current.get("MING_LLM_BASE_URL", DEFAULT_BASE)
    current_model = current.get("MING_LLM_MODEL", DEFAULT_MODEL)

    if args.show:
        print("配置文件：", CONFIG)
        print("BASE_URL：", current_base)
        print("MODEL   ：", current_model)
        print("API_KEY ：", mask(current_key))
        print("状态    ：", "未配置/占位符" if is_placeholder(current_key) else "已配置")
        return 0

    if not sys.stdin.isatty() and not args.key_stdin:
        print("非交互环境：请用 --key-stdin，或直接在编辑器里改 config.env。", file=sys.stderr)
        return 2

    print("ming 解读模型配置")
    print("当前：", CONFIG)
    print("API_KEY：", mask(current_key))
    print()

    if args.key_stdin:
        base_url = (args.base_url or current_base).rstrip("/")
        model = args.model or current_model
        key = sys.stdin.readline().strip()
    else:
        base_url = (args.base_url or input(f"BASE_URL [{current_base}]：").strip() or current_base).rstrip("/")
        model = args.model or input(f"模型 [{current_model}]：").strip() or current_model
        key = getpass.getpass("DeepSeek API Key（输入不显示）：").strip()

    if is_placeholder(key):
        print("Key 为空或仍是占位符，未写入。", file=sys.stderr)
        return 1
    if not key.startswith("sk-"):
        print("提示：这不是常见的 sk- 开头 key，仍会尝试。", file=sys.stderr)

    if not args.no_test:
        print("\n正在测试连接（只发 8 个 token）……")
        try:
            reply = test_connection(base_url, key, model)
            print("连接成功，模型回复：", reply[:40])
        except RuntimeError as exc:
            print("连接失败：", exc, file=sys.stderr)
            answer = input("仍然写入配置？[y/N]：").strip().lower()
            if answer != "y":
                print("已取消，未写入。", file=sys.stderr)
                return 1

    timeout = max(5, min(int(args.timeout), 600))
    write_config(base_url, key, model, timeout)
    print(f"\n已写入 {CONFIG}（权限 600）")
    print("启动：./dev.sh")
    print("然后刷新页面；右上角变为「引擎就绪 · 可生成解读」。")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
