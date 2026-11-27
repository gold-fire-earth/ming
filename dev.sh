#!/usr/bin/env bash
# 本地开发启动：读取 .env（如果有），带 --reload。
# 用法：
#   cp deploy/env.example .env   # 填 MING_LLM_*
#   ./dev.sh
set -euo pipefail

cd "$(dirname "$0")"

if [ ! -x .venv/bin/uvicorn ]; then
  echo "缺少 .venv，先运行：python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt" >&2
  exit 1
fi

if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  . ./.env
  set +a
fi

exec ./.venv/bin/uvicorn app.main:app \
  --host 127.0.0.1 \
  --port "${PORT:-8765}" \
  --reload
