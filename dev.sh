#!/usr/bin/env bash
# 本地开发启动，带 --reload。
# 解读模型配置在项目根目录的 config.env（由 app/settings.py 读取，每次请求重读，
# 改完无需重启）。首次使用：
#   cp config.example.env config.env   # 填 MING_LLM_API_KEY
#   ./dev.sh
#   PORT=8080 ./dev.sh        # 换端口
set -euo pipefail

cd "$(dirname "$0")"

if [ ! -x .venv/bin/uvicorn ]; then
  echo "缺少 .venv，先运行：python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt" >&2
  exit 1
fi

if [ ! -f config.env ]; then
  echo "提示：还没有 config.env，解读功能会不可用。"
  echo "      cp config.example.env config.env  然后填入 MING_LLM_API_KEY"
fi

exec ./.venv/bin/uvicorn app.main:app \
  --host 127.0.0.1 \
  --port "${PORT:-8765}" \
  --reload
