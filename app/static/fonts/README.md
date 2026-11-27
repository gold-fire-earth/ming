# 字体

## wenkai-subset.woff2

- 原名：霞鹜文楷 Medium（LXGW WenKai）
- 作者：LXGW（落霞孤鹜）
- 授权：SIL Open Font License 1.1（可商用、可嵌入、可修改与再分发；不得单独售卖字体文件）
- 来源：https://github.com/lxgw/LxgwWenKai
- 处理：子集化为 woff2，保留品牌印章用字（含「命」）；当前印章改为「卜」，该字不在这个子集里，会回落到系统楷体。**不再用于首页大标题**，大标题改用系统宋体栈。

### 注意

- 若首页文案改动，出现子集里没有的字，会**自动回落到系统楷体**，一行里可能混排两种字形。
  改完文案请重新子集化：

```bash
# 需要 fonttools + brotli（只装在 .venv，不进运行时依赖）
./.venv/bin/pyftsubset /path/to/LXGWWenKai-Medium.ttf \
  --text="把首页所有用字粘到这里" \
  --unicodes="U+0020-007E,U+00B7,U+3001,U+3002" \
  --flavor=woff2 --layout-features='*' --no-hinting \
  --output-file=app/static/fonts/wenkai-subset.woff2
```

- 这套楷体只用在品牌印章；标题、盘面汉字和正文分别用宋体、无衬线，不让整站都是装饰字。
- `--font-seal` 的栈里还有 `Kaiti SC / STKaiti / KaiTi`，本机没装子集文件时也能落到系统楷体。
