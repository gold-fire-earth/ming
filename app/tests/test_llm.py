"""LLM 适配层与 /api/interpret 的回归（不连真实模型）。"""

from __future__ import annotations

import json
import os
import shlex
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

CLIENT = TestClient(app)


@contextmanager
def llm_env(**values):
    saved = {key: value for key, value in os.environ.items() if key.startswith("MING_LLM")}
    for key in [key for key in os.environ if key.startswith("MING_LLM")]:
        del os.environ[key]
    os.environ.update(values)
    try:
        yield
    finally:
        for key in [key for key in os.environ if key.startswith("MING_LLM")]:
            del os.environ[key]
        os.environ.update(saved)


class TestConfig(unittest.TestCase):
    def test_unconfigured(self):
        with llm_env():
            config = load_config()
            self.assertFalse(config.configured)
            self.assertEqual(config.provider, "none")

    def test_auto_detect_command(self):
        with llm_env(MING_LLM_COMMAND="echo hi"):
            config = load_config()
            self.assertEqual(config.provider, "command")
            self.assertTrue(config.configured)

    def test_auto_detect_http(self):
        with llm_env(MING_LLM_BASE_URL="https://api.deepseek.com/", MING_LLM_API_KEY="sk-test"):
            config = load_config()
            self.assertEqual(config.provider, "http")
            self.assertEqual(config.base_url, "https://api.deepseek.com")

    def test_http_without_key_is_not_configured(self):
        with llm_env(MING_LLM_PROVIDER="http", MING_LLM_BASE_URL="https://api.deepseek.com"):
            config = load_config()
            self.assertFalse(config.configured)


class TestProviders(unittest.TestCase):
    def test_command_provider(self):
        with tempfile.TemporaryDirectory() as tmp:
            script = Path(tmp) / "mock_llm.py"
            script.write_text(
                "import sys\ndata = sys.stdin.read()\nprint('MOCK:' + data.strip()[:12])\n",
                encoding="utf-8",
            )
            command = shlex.quote(sys.executable) + " " + shlex.quote(str(script))
            with llm_env(MING_LLM_PROVIDER="command", MING_LLM_COMMAND=command):
                self.assertEqual(generate("你好，世界"), "MOCK:你好，世界")

    def test_http_provider(self):
        class Handler(BaseHTTPRequestHandler):
            def do_POST(self):  # noqa: N802
                length = int(self.headers.get("Content-Length", "0"))
                self.rfile.read(length)
                body = json.dumps(
                    {"choices": [{"message": {"content": "HTTP MOCK"}}]},
                    ensure_ascii=False,
                ).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

            def log_message(self, *args):
                return

        server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with llm_env(
                MING_LLM_PROVIDER="http",
                MING_LLM_BASE_URL="http://127.0.0.1:" + str(server.server_port),
                MING_LLM_API_KEY="sk-test",
                MING_LLM_MODEL="mock-model",
            ):
                self.assertEqual(generate("hello"), "HTTP MOCK")
        finally:
            server.shutdown()

    def test_empty_prompt(self):
        with llm_env(MING_LLM_COMMAND="cat"):
            with self.assertRaises(LLMError):
                generate("   ")


class TestInterpretEndpoint(unittest.TestCase):
    def test_unconfigured_returns_503(self):
        with llm_env():
            response = CLIENT.post("/api/interpret", json={"prompt": "hello"})
            self.assertEqual(response.status_code, 503)

    def test_command_provider_returns_text(self):
        with tempfile.TemporaryDirectory() as tmp:
            script = Path(tmp) / "mock_llm.py"
            script.write_text(
                "import sys\nprint('MOCK ANSWER: ' + sys.stdin.read().strip()[:8])\n",
                encoding="utf-8",
            )
            command = shlex.quote(sys.executable) + " " + shlex.quote(str(script))
            with llm_env(MING_LLM_PROVIDER="command", MING_LLM_COMMAND=command):
                response = CLIENT.post("/api/interpret", json={"prompt": "盘面"})
                self.assertEqual(response.status_code, 200)
                body = response.json()
                self.assertIn("MOCK ANSWER", body["text"])
                self.assertEqual(body["provider"], "command")

    def test_health_reports_llm(self):
        with llm_env(MING_LLM_COMMAND="cat"):
            body = CLIENT.get("/api/health").json()
            self.assertTrue(body["llm"]["configured"])
            self.assertEqual(body["llm"]["provider"], "command")


if __name__ == "__main__":
    unittest.main()
