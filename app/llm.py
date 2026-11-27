"""可配置的解读 LLM 适配层。

支持两种后端：
- http：任意 OpenAI 兼容的 /chat/completions（DeepSeek、opencode serve 等）
- command：把提示词从 stdin 喂给本地 CLI，stdout 即回答（dsh / opencode run 的包装）

配置全部来自环境变量，Key 不出现在响应或日志里：
  MING_LLM_PROVIDER=http|command|none
  MING_LLM_BASE_URL=https://api.deepseek.com
  MING_LLM_API_KEY=sk-...
  MING_LLM_MODEL=deepseek-chat
  MING_LLM_TIMEOUT=120
  MING_LLM_COMMAND="opencode run --model ..."
"""

from __future__ import annotations

import json
import os
import shlex
import subprocess
import urllib.error
import urllib.request
from dataclasses import dataclass

DEFAULT_MODEL = "deepseek-chat"
MAX_PROMPT_CHARS = 200_000


class LLMError(RuntimeError):
    """上游模型调用失败，消息会直接返回给前端（不含 Key）。"""


@dataclass(frozen=True)
class LLMConfig:
    provider: str
    base_url: str = ""
    api_key: str = ""
    model: str = ""
    command: str = ""
    timeout: int = 120

    @property
    def configured(self) -> bool:
        if self.provider == "http":
            return bool(self.base_url and self.api_key)
        if self.provider == "command":
            return bool(self.command)
        return False

    def public(self) -> dict[str, str | bool | None]:
        return {
            "configured": self.configured,
            "provider": self.provider,
            "model": (self.model or DEFAULT_MODEL) if self.provider == "http" else None,
        }


def load_config() -> LLMConfig:
    provider = os.environ.get("MING_LLM_PROVIDER", "").strip().lower()
    base_url = os.environ.get("MING_LLM_BASE_URL", "").strip().rstrip("/")
    api_key = os.environ.get("MING_LLM_API_KEY", "").strip()
    model = os.environ.get("MING_LLM_MODEL", "").strip()
    command = os.environ.get("MING_LLM_COMMAND", "").strip()

    if provider not in ("http", "command", "none"):
        if command:
            provider = "command"
        elif base_url and api_key:
            provider = "http"
        else:
            provider = "none"

    try:
        timeout = int(os.environ.get("MING_LLM_TIMEOUT", "120"))
    except ValueError:
        timeout = 120
    timeout = max(5, min(timeout, 600))

    return LLMConfig(
        provider=provider,
        base_url=base_url,
        api_key=api_key,
        model=model,
        command=command,
        timeout=timeout,
    )


def _http_generate(prompt: str, config: LLMConfig) -> str:
    if not config.base_url or not config.api_key:
        raise LLMError("LLM 配置不完整：需要 MING_LLM_BASE_URL 与 MING_LLM_API_KEY")
    url = config.base_url
    if not url.endswith("/chat/completions"):
        url += "/chat/completions"
    payload = {
        "model": config.model or DEFAULT_MODEL,
        "messages": [{"role": "user", "content": prompt}],
        "temperature": 0.7,
        "max_tokens": 4000,
        "stream": False,
    }
    request = urllib.request.Request(
        url,
        data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": "Bearer " + config.api_key,
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=config.timeout) as response:
            raw = response.read().decode("utf-8", errors="replace")
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")[:800]
        raise LLMError(f"模型接口返回 HTTP {exc.code}：{detail}") from exc
    except urllib.error.URLError as exc:
        raise LLMError(f"连接模型接口失败：{exc.reason}") from exc
    except TimeoutError as exc:
        raise LLMError("模型接口超时") from exc

    try:
        data = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise LLMError(f"模型返回不是 JSON：{raw[:300]}") from exc
    if isinstance(data, dict) and data.get("error"):
        raise LLMError(f"模型返回错误：{str(data['error'])[:600]}")
    choices = data.get("choices") if isinstance(data, dict) else None
    if not choices:
        raise LLMError(f"模型返回缺少 choices：{raw[:300]}")
    message = choices[0].get("message") or {}
    text = message.get("content") or choices[0].get("text")
    if not text:
        raise LLMError("模型返回空内容")
    return str(text).strip()


def _command_generate(prompt: str, config: LLMConfig) -> str:
    if not config.command:
        raise LLMError("LLM 配置不完整：command 模式需要 MING_LLM_COMMAND")
    try:
        args = shlex.split(config.command)
    except ValueError as exc:
        raise LLMError(f"MING_LLM_COMMAND 解析失败：{exc}") from exc
    if not args:
        raise LLMError("MING_LLM_COMMAND 为空")
    try:
        proc = subprocess.run(
            args,
            input=prompt,
            capture_output=True,
            text=True,
            timeout=config.timeout,
        )
    except FileNotFoundError as exc:
        raise LLMError(f"找不到命令：{args[0]}") from exc
    except subprocess.TimeoutExpired as exc:
        raise LLMError("本地模型命令超时") from exc
    if proc.returncode != 0:
        detail = (proc.stderr or proc.stdout or "").strip()[-800:]
        raise LLMError(f"本地模型命令失败（exit {proc.returncode}）：{detail}")
    text = (proc.stdout or "").strip()
    if not text:
        raise LLMError("本地模型命令没有输出")
    return text


def generate(prompt: str, config: LLMConfig | None = None) -> str:
    config = config or load_config()
    if not prompt or not prompt.strip():
        raise LLMError("提示词为空")
    if len(prompt) > MAX_PROMPT_CHARS:
        raise LLMError("提示词过长")
    if config.provider == "http":
        return _http_generate(prompt, config)
    if config.provider == "command":
        return _command_generate(prompt, config)
    raise LLMError("未配置 LLM：请设置 MING_LLM_PROVIDER 或 MING_LLM_COMMAND")
