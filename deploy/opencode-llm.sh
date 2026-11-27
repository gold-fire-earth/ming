#!/usr/bin/env bash
# opencode / dsh 的 LLM 适配脚本：stdin 是提示词，stdout 是回答。
# 按你服务器上的 CLI 版本调整命令；不要在这里打印调试信息到 stdout。
set -euo pipefail

exec opencode run "$(cat)"

# 如果环境里用的是 dsh，改成类似：
# exec dsh run "$(cat)"
