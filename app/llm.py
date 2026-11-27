"""可配置的解读 LLM 适配层。

只有一种后端：任意 OpenAI 兼容的 ``/chat/completions``（DeepSeek 等）。

配置来自项目根目录的 ``config.env``（见 config.example.env），
进程环境变量优先。Key 不会出现在响应、日志或 /api/health 里：

  MING_LLM_PROVIDER=http
  MING_LLM_BASE_URL=https://api.deepseek.com
  MING_LLM_API_KEY=sk-...
  MING_LLM_MODEL=deepseek-chat
  MING_LLM_TIMEOUT=120
"""

from __future__ import annotations

import json
import urllib.error
import urllib.request
from dataclasses import dataclass
from pathlib import Path

from .settings import config_path, load_env

DEFAULT_MODEL = "deepseek-chat"
MAX_PROMPT_CHARS = 200_000

_PLACEHOLDERS = ("在这里填", "your-api-key", "your_key", "sk-xxx", "sk-...")


class LLMError(RuntimeError):
    """上游模型调用失败，消息会直接返回给前端（不含 Key）。"""


@dataclass(frozen=True)
class LLMConfig:
    provider: str = "none"
    base_url: str = ""
    api_key: str = ""
    model: str = ""
    timeout: int = 120
    source: str = "none"
    error: str = ""

    @property
    def configured(self) -> bool:
        return self.provider == "http" and not self.error and bool(self.base_url and self.api_key)

    def public(self) -> dict[str, str | bool | None]:
        """给前端看的摘要：永远不含 api_key。"""
        return {
            "configured": self.configured,
            "provider": self.provider,
            "model": (self.model or DEFAULT_MODEL) if self.provider == "http" else None,
            "source": self.source,
            "error": self.error,
            "config_file": config_path().name,
        }


def _invalid(base_url: str, api_key: str, model: str, timeout: int, source: str, error: str) -> LLMConfig:
    return LLMConfig("none", base_url, api_key, model, timeout, source, error)


def load_config(path: Path | None = None) -> LLMConfig:
    values, source, errors = load_env(path)

    provider = values.get("MING_LLM_PROVIDER", "").strip().lower()
    base_url = values.get("MING_LLM_BASE_URL", "").strip().rstrip("/")
    api_key = values.get("MING_LLM_API_KEY", "").strip()
    model = values.get("MING_LLM_MODEL", "").strip()

    try:
        timeout = int(values.get("MING_LLM_TIMEOUT", "120"))
    except ValueError:
        timeout = 120
    timeout = max(5, min(timeout, 600))

    if errors:
        return _invalid(base_url, api_key, model, timeout, source, errors[0])

    if provider == "command":
        return _invalid(
            base_url,
            api_key,
            model,
            timeout,
            source,
            "command 后端已移除：把 config.env 的 MING_LLM_PROVIDER 改为 http",
        )
    if provider not in ("", "http", "none"):
        return _invalid(base_url, api_key, model, timeout, source, f"不支持的 MING_LLM_PROVIDER：{provider[:32]}")
    if provider == "none":
        return _invalid(base_url, api_key, model, timeout, source, "")

    if not provider:
        if not (base_url and api_key):
            return _invalid(base_url, api_key, model, timeout, source, "")
        provider = "http"

    if not base_url:
        return _invalid(base_url, api_key, model, timeout, source, "config.env 缺少 MING_LLM_BASE_URL")
    if not base_url.startswith(("http://", "https://")):
        return _invalid(base_url, api_key, model, timeout, source, "MING_LLM_BASE_URL 必须以 http:// 或 https:// 开头")
    if not api_key:
        return _invalid(base_url, api_key, model, timeout, source, "config.env 缺少 MING_LLM_API_KEY")
    if any(marker in api_key for marker in _PLACEHOLDERS):
        return _invalid(base_url, api_key, model, timeout, source, "MING_LLM_API_KEY 仍是占位符，请填真实 key")

    return LLMConfig("http", base_url, api_key, model, timeout, source, "")


def _http_generate(prompt: str, config: LLMConfig) -> str:
    if not config.base_url or not config.api_key:
        raise LLMError("解读模型配置不完整：检查 config.env 的 MING_LLM_BASE_URL 与 MING_LLM_API_KEY")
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
        hint = "（检查 config.env 的 KEY 与模型名）" if exc.code in (401, 403, 404) else ""
        raise LLMError(f"模型接口返回 HTTP {exc.code}{hint}：{detail}") from exc
    except urllib.error.URLError as exc:
        raise LLMError(f"连接模型接口失败：{exc.reason}") from exc
    except TimeoutError as exc:
        raise LLMError("模型接口超时：可调大 config.env 的 MING_LLM_TIMEOUT") from exc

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


def generate(prompt: str, config: LLMConfig | None = None) -> str:
    config = config or load_config()
    if not prompt or not prompt.strip():
        raise LLMError("提示词为空")
    if len(prompt) > MAX_PROMPT_CHARS:
        raise LLMError("提示词过长")
    if config.error:
        raise LLMError(config.error)
    if config.provider == "http":
        return _http_generate(prompt, config)
    raise LLMError("未配置解读模型：在项目根目录创建 config.env（可复制 config.example.env），填入 MING_LLM_API_KEY")
