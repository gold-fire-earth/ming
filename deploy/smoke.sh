#!/usr/bin/env bash
# 部署后冒烟：bash deploy/smoke.sh
# 也可以：BASE_URL=https://your.domain bash deploy/smoke.sh
set -euo pipefail

BASE="${BASE_URL:-http://127.0.0.1:8765}"

echo "→ health $BASE"
curl -fsS "$BASE/api/health" | grep -q '"ready":true'

echo "→ demo-002 case"
curl -fsS "$BASE/api/demo?case=demo-002" | grep -q '"id":"demo-002"'

echo "→ home page"
curl -fsS "$BASE/" | grep -q 'ming'

echo "→ run bazi + liuyao + tarot"
curl -fsS -X POST "$BASE/api/run" \
  -H 'Content-Type: application/json' \
  -d '{"subject":{"gender":"男","birth":{"date":"2000-02-10","time":"08:30","place":"湖北"}},"question":{"text":"smoke","type":"综合","asked_at":"2026-11-27T10:20"},"engines":["bazi","liuyao","tarot"]}' \
  | grep -q '"liuyao"'

echo "smoke ok: $BASE"
