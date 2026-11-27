#!/usr/bin/env bash
# 重新拉取六个 skill 仓库（tarball，无需 git 代理）。用法：bash reinstall.sh
set -euo pipefail
cd "$(dirname "$0")"
repos=(
  "FANzR-arch/Numerologist_skills"
  "jinchenma94/bazi-skill"
  "Ming-H/yinyuan-skills"
  "xr843/Master-skill"
  "voidforall/fengshui.skill"
  "daman-ovo-0404/tarot-skill"
)
for r in "${repos[@]}"; do
  n="${r#*/}"
  echo "→ $r"
  tmp="$(mktemp -d)"
  curl -sL --max-time 180 -o "$tmp/a.tgz" "https://codeload.github.com/$r/tar.gz/refs/heads/main"
  rm -rf "./$n" && mkdir -p "./$n"
  tar xzf "$tmp/a.tgz" -C "./$n" --strip-components=1
  rm -rf "$tmp"
done
echo "done. 需要奇门/紫微时：python3 -m venv .venv && ./.venv/bin/pip install lunar_python tzdata"
