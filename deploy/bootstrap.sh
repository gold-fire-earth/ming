#!/usr/bin/env bash
# 在服务器上的 /opt/ming 内执行：bash deploy/bootstrap.sh
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/ming}"
PYTHON="${PYTHON:-python3}"

cd "$APP_DIR"

if ! "$PYTHON" -c 'import sys; raise SystemExit(0 if sys.version_info >= (3, 11) else 1)'; then
  echo "需要 Python 3.11+，当前：$("$PYTHON" -V 2>&1)" >&2
  exit 1
fi

"$PYTHON" -m venv .venv
.venv/bin/pip install --upgrade pip
.venv/bin/pip install -r requirements.txt

echo "依赖安装完成：$(.venv/bin/python -V)"
echo "试跑：.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8765"
