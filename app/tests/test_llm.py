"""LLM 配置、适配层与 /api/interpret 的回归（不连真实模型）。"""

from __future__ import annotations

import json
import os
import sys
import tempfile
import threading
import unittest
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from fastapi.testclient import TestClient  # noqa: E402

from app.llm import LLMError, generate, load_config  # noqa: E402
from app.main import app  # noqa: E402
from app.settings import read_config_file  # noqa: E402

CLIENT = TestClient(app)

_ENV_KEYS = ("MING_LLM", "MING_CONFIG_FILE")


def _is_ours(key: str) -> bool:
    return key.startswith("MING_LLM") or key == "MING_CONFIG_FILE"


@contextmanager
def llm_env(**values):
    """清空 MING_LLM*，把 config.env 指向一个临时空目录，yield 出该文件路径。

    必须隔离配置文件：否则开发者本地真实的 config.env 会污染用例。
    """
    saved = {key: value for key, value in os.environ.items() if _is_ours(key)}
    for key in [key for key in os.environ if _is_ours(key)]:
        del os.environ[key]
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "config.env"
        os.environ["MING_CONFIG_FILE"] = str(path)
        os.environ.update(values)
        try:
            yield path
        finally:
            for key in [key for key in os.environ if _is_ours(key)]:
                del os.environ[key]
            os.environ.update(saved)


@contextmanager
def mock_server(status=200, payload=None):
    """本地 OpenAI 兼容假接口，yield base_url。"""
    body_bytes = json.dumps(
        payload if payload is not None else {"choices": [{"message": {"content": "HTTP MOCK"}}]},
        ensure_ascii=False,
    ).encode("utf-8")

    class Handler(BaseHTTPRequestHandler):
        seen_payload: dict = {}

        def do_POST(self):  # noqa: N802
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length)
            try:
                Handler.seen_payload = json.loads(raw.decode("utf-8"))
            except ValueError:
                Handler.seen_payload = {}
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body_bytes)))
            self.end_headers()
            self.wfile.write(body_bytes)

        def log_message(self, *args):
            return

    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        yield "http://127.0.0.1:" + str(server.server_port), Handler
    finally:
        server.shutdown()


class TestConfig(unittest.TestCase):
    def test_unconfigured(self):
        with llm_env():
            config = load_config()
            self.assertFalse(config.configured)
            self.assertEqual(config.provider, "none")
            self.assertEqual(config.source, "none")
            self.assertEqual(config.error, "")

    def test_auto_detect_http(self):
        with llm_env(MING_LLM_BASE_URL="https://api.deepseek.com/", MING_LLM_API_KEY="sk-test"):
            config = load_config()
            self.assertEqual(config.provider, "http")
            self.assertTrue(config.configured)
            self.assertEqual(config.base_url, "https://api.deepseek.com")
            self.assertEqual(config.source, "env")

    def test_http_without_key_reports_error(self):
        with llm_env(MING_LLM_PROVIDER="http", MING_LLM_BASE_URL="https://api.deepseek.com"):
            config = load_config()
            self.assertFalse(config.configured)
            self.assertIn("MING_LLM_API_KEY", config.error)

    def test_invalid_base_url(self):
        with llm_env(MING_LLM_BASE_URL="api.deepseek.com", MING_LLM_API_KEY="sk-test"):
            config = load_config()
            self.assertFalse(config.configured)
            self.assertIn("http", config.error)

    def test_placeholder_key_is_not_configured(self):
        with llm_env(
            MING_LLM_BASE_URL="https://api.deepseek.com",
            MING_LLM_API_KEY="sk-在这里填你的key",
        ):
            config = load_config()
            self.assertFalse(config.configured)
            self.assertIn("占位符", config.error)

    def test_command_provider_is_rejected(self):
        with llm_env(MING_LLM_PROVIDER="command", MING_LLM_COMMAND="cat"):
            config = load_config()
            self.assertFalse(config.configured)
            self.assertIn("已移除", config.error)

    def test_timeout_is_clamped(self):
        with llm_env(
            MING_LLM_BASE_URL="https://api.deepseek.com",
            MING_LLM_API_KEY="sk-test",
            MING_LLM_TIMEOUT="9999",
        ):
            self.assertEqual(load_config().timeout, 600)
        with llm_env(
            MING_LLM_BASE_URL="https://api.deepseek.com",
            MING_LLM_API_KEY="sk-test",
            MING_LLM_TIMEOUT="oops",
        ):
            self.assertEqual(load_config().timeout, 120)

    def test_public_never_leaks_key(self):
        with llm_env(MING_LLM_BASE_URL="https://api.deepseek.com", MING_LLM_API_KEY="sk-secret-value"):
            public = load_config().public()
            self.assertNotIn("sk-secret-value", json.dumps(public, ensure_ascii=False))
            self.assertEqual(public["model"], "deepseek-chat")
            self.assertEqual(public["config_file"], "config.env")


class TestConfigFile(unittest.TestCase):
    def test_reads_config_file(self):
        with llm_env() as path:
            path.write_text(
                "# 注释\n"
                "MING_LLM_PROVIDER=http\n"
                "MING_LLM_BASE_URL=https://api.deepseek.com\n"
                'MING_LLM_API_KEY="sk-from-file"\n'
                "MING_LLM_MODEL=deepseek-reasoner\n",
                encoding="utf-8",
            )
            config = load_config()
            self.assertTrue(config.configured)
            self.assertEqual(config.source, "file")
            self.assertEqual(config.api_key, "sk-from-file")
            self.assertEqual(config.model, "deepseek-reasoner")

    def test_export_prefix_is_allowed(self):
        with llm_env() as path:
            path.write_text("export MING_LLM_PROVIDER=http\n", encoding="utf-8")
            values, errors = read_config_file(path)
            self.assertEqual(values["MING_LLM_PROVIDER"], "http")
            self.assertEqual(errors, [])

    def test_env_overrides_file(self):
        with llm_env(MING_LLM_API_KEY="sk-from-env") as path:
            path.write_text(
                "MING_LLM_BASE_URL=https://api.deepseek.com\nMING_LLM_API_KEY=sk-from-file\n",
                encoding="utf-8",
            )
            config = load_config()
            self.assertEqual(config.api_key, "sk-from-env")
            self.assertEqual(config.source, "env+file")

    def test_syntax_error_is_reported(self):
        with llm_env() as path:
            path.write_text("这不是 KEY=VALUE\n", encoding="utf-8")
            config = load_config()
            self.assertFalse(config.configured)
            self.assertIn("第 1 行", config.error)

    def test_missing_file_is_silent(self):
        with llm_env():
            values, errors = read_config_file()
            self.assertEqual(values, {})
            self.assertEqual(errors, [])


class TestProviders(unittest.TestCase):
    def test_http_provider(self):
        with mock_server() as (base_url, handler):
            with llm_env(
                MING_LLM_PROVIDER="http",
                MING_LLM_BASE_URL=base_url,
                MING_LLM_API_KEY="sk-test",
                MING_LLM_MODEL="mock-model",
            ):
                self.assertEqual(generate("hello"), "HTTP MOCK")
            self.assertEqual(handler.seen_payload["model"], "mock-model")
            self.assertEqual(handler.seen_payload["messages"][0]["content"], "hello")

    def test_http_401_hints_at_config(self):
        with mock_server(status=401, payload={"error": {"message": "invalid key"}}) as (base_url, _):
            with llm_env(MING_LLM_BASE_URL=base_url, MING_LLM_API_KEY="sk-test"):
                with self.assertRaises(LLMError) as ctx:
                    generate("hello")
            self.assertIn("401", str(ctx.exception))
            self.assertIn("config.env", str(ctx.exception))

    def test_empty_prompt(self):
        with llm_env(MING_LLM_BASE_URL="https://api.deepseek.com", MING_LLM_API_KEY="sk-test"):
            with self.assertRaises(LLMError):
                generate("   ")


class TestInterpretEndpoint(unittest.TestCase):
    def test_unconfigured_returns_503(self):
        with llm_env():
            response = CLIENT.post("/api/interpret", json={"prompt": "hello"})
            self.assertEqual(response.status_code, 503)
            self.assertIn("config.env", response.json()["detail"])

    def test_configured_returns_text(self):
        with mock_server(payload={"choices": [{"message": {"content": "MOCK ANSWER"}}]}) as (base_url, _):
            with llm_env(MING_LLM_BASE_URL=base_url, MING_LLM_API_KEY="sk-test"):
                response = CLIENT.post("/api/interpret", json={"prompt": "盘面"})
                self.assertEqual(response.status_code, 200)
                body = response.json()
                self.assertEqual(body["text"], "MOCK ANSWER")
                self.assertEqual(body["provider"], "http")
                self.assertEqual(body["model"], "deepseek-chat")

    def test_health_reports_llm(self):
        with llm_env() as path:
            path.write_text(
                "MING_LLM_BASE_URL=https://api.deepseek.com\nMING_LLM_API_KEY=sk-from-file\n",
                encoding="utf-8",
            )
            llm = CLIENT.get("/api/health").json()["llm"]
            self.assertTrue(llm["configured"])
            self.assertEqual(llm["provider"], "http")
            self.assertEqual(llm["source"], "file")
            self.assertNotIn("sk-from-file", json.dumps(llm, ensure_ascii=False))


if __name__ == "__main__":
    unittest.main()
