# ming · 六个开源「AI 术数」Skill 本地研究目录

> 位置：`~/code/mine/ming`（2026-11-27 从笔记库 `~/life/08-玄学skills` 迁出，笔记库不适合研究这类东西）
> 来源：公众号文章《AI 连玄学也 Skill 化了》（5 张图 / 6 个仓库），codeload tarball 直取 main 分支
> 定位：**娱乐与文化参考**。排盘可算，吉凶不可证；不构成现实决策依据，非专业建议。
> 体积：约 156 MB（六个仓库 ~118 MB + .venv 38 MB）。

## 一、清单与验证状态

| # | 目录 | 仓库 | ★ | 真·计算脚本 | 依赖 | 本机验证（2026-11-27） |
|---|---|---|---|---|---|---|
| 01 | Numerologist_skills/ | FANzR-arch/Numerologist_skills | 2227 | 奇门 qimen_cli.py、紫微 ziwei_cli.py（3285 行 Py） | lunar_python | ✅ 跑通，输出带 ruleset 口径块 |
| 02 | bazi-skill/ | jinchenma94/bazi-skill | 4279 | pai_pan.py（**零依赖**） | 无（python3 即可） | ✅ 四柱/大运/流年正常，11 个单测全过 |
| 03 | yinyuan-skills/ | Ming-H/yinyuan-skills | 654 | ❌ **无脚本** | — | ⚠️ 纯 prompt：5 个 references（1732 行） |
| 04 | Master-skill/ | xr843/Master-skill | 603 | Python 工具链（4 万行 Py）+ MCP | requests 等，引文核验需 FOJIN_URL | ✅ node bin/cli.mjs list → 23 个 skill（16 祖师） |
| 05 | fengshui.skill/ | voidforall/fengshui.skill | 620 | lib/kanyu（1.18 万行 Py）+ 3 个子 skill | requests / pypinyin / pyyaml | ✅ 补 shapely 后 **188 passed + 32 subtests** |
| 06 | tarot-skill/ | daman-ovo-0404/tarot-skill | 492 | draw.py（91 行，**可复现抽牌**） | 无 | ✅ 1 个测试通过；⚠️ references 仅 1.9 KB |
| 07 | pipeline/liuyao.py | PyPI **liuyao-chart 0.1.0**（Apache-2.0） | — | 纳甲六爻：本卦/变卦/六亲/六神/世应/动爻 | liuyao-chart | ✅ 种子可复现；15 个 pipeline 用例 |

> 07 不在原来的六个仓库里：六爻是本地补的引擎，规则来自 PyPI 包 liuyao-chart，pipeline/liuyao.py 只做种子起卦与结果归一。

## 二、本机怎么跑

```bash
cd ~/code/mine/ming

# 02 八字（零依赖，首选）
python3 bazi-skill/scripts/pai_pan.py --solar 2000-02-10 --hour 08:30 --sex 男 --place 湖北

# 06 塔罗（seed + time_factor 可复现同一次抽牌）
python3 tarot-skill/scripts/draw.py --spread three --question "问题"

# 01 奇门 / 紫微（需 venv，已建在 ./.venv）
./.venv/bin/python Numerologist_skills/qimen-dunjia/scripts/qimen_cli.py --input in.json --output out.json
#   in: {"time_input":{"year":2026,"month":11,"day":27,"hour":10,"minute":20},"question_type":"事业"}
./.venv/bin/python Numerologist_skills/ziwei-doushu/scripts/ziwei_cli.py --input in.json --output out.json
#   in: {"birth_time":"2000-02-10 08:30","gender":"男","query_year":2026}

# 04 佛学（安装到 ~/.claude/skills/）
node Master-skill/bin/cli.mjs list
node Master-skill/bin/cli.mjs install --all
```

样例输入在 `.tmp/`（qimen2.json 已跑过 2026-11-27 那张盘）。

一条命令跑完整个案例（八字 × 2 + 奇门 + 紫微 + 塔罗，可选飞星）：

```bash
./.venv/bin/python pipeline/run_case.py cases/demo-001/case.json
# 产物：cases/demo-001/outputs/*.json + report.md
```

## 三、实测发现（别只看 README 宣传）

1. **bazi-skill 最“名实相符”**：真·零依赖，四柱/大运/流年全脚本出，单测 11 个全过；classical-texts.md 是九本典籍的**规则摘要**（175 行），不是全本。
2. **奇门/紫微是同批里工程味最重的**：输出 JSON 第一段就是 ruleset（换日规则、闰月规则、晚子时规则、大限虚岁），错也错得可审。代价是要装 lunar_python。
3. **yinyuan 零脚本**：所谓“六大模式”全靠 SKILL.md + 5 个 references 驱动模型。它自己 README 写“娱乐为主”，这点诚实。
4. **fengshui 体量最大也最像软件**：有 golden 用例、CI、三类子 skill（看宅 / 八字 / 城市五行）；原先 3 个失败全在城市地图几何（缺 shapely），补上 shapely 后 **188 passed / 32 subtests** 全绿（含飞星 / 八宅 / 择日）。
5. **tarot 宣传与 main 分支不符**：README 说 cards.md 有 “78 张牌义 ~1100 行”，实际该文件 7 行 / 533 B，只有“牌义纪律”。**78 张牌义由模型自身知识补**——这正是原文拿来对比 fengshui 的那种“靠嘴”。
6. **Master-skill 是安装器不是知识库**：install 往 ~/.claude/skills/ 写 23 个 skill；引文要真能核到 CBETA，必须配 FOJIN_URL。Python 测试要在仓库目录内、且 `PATH` 前置 `.venv/bin`（子进程调用 `python3`）才能跑全：**685 passed**。
7. 许可：MIT（bazi / fengshui / tarot）、MIT+CC（Master-skill）；**Numerologist、yinyuan 无 license** → 别商用、别二次分发。

## 四、原文的三条判断标准（沿用，确实好用）

| 标准 | 看什么 | 谁过关 |
|---|---|---|
| 有没有计算脚本 | 排盘 / 查表是否交给确定性代码 | 01 02 04 05 06（03 ✗） |
| 有没有出处清单 | references 能否翻到典籍 / 流派 / 口径 | 01 02 04 05（06 名义有、实际薄） |
| 有没有边界声明 | README 是否写明用途与免责 | 01 03 04 05 06（02 弱） |

## 五、目录约定

```
ming/
├── README.md            # 本文件
├── reinstall.sh         # 一键重拉六个仓库（tarball，不需要 git 代理）
├── .venv/               # 运行 / 测试用（lunar_python、shapely、fastapi 等；已 gitignore）
├── .tmp/                # 零散样例输入输出（已 gitignore）
├── pipeline/            # 本地闭环：引擎调用 + 报告 / 提示词生成 + 测试
├── cases/               # 案例（case.json / outputs / report.md / prompt.md）
├── app/                 # 可视化界面：FastAPI + 静态前端
├── deploy/              # systemd / Caddy / nginx / bootstrap
├── docs/                # 部署交接文档 + 界面截图
├── requirements.txt     # 运行时依赖（6 个包，含 liuyao-chart）
├── requirements-dev.txt # 开发 / 上游测试依赖
└── <六个仓库>/           # 平铺，不改上游结构（仅改过 tarot 的路径引用）
```

已 `git init`；`.venv/`、`.tmp/`、`__pycache__/`、`.pytest_cache/` 均忽略。上游仓库保持平铺，改动会在提交信息里注明。

## 六、本地闭环（pipeline）

目标：给定一份出生信息 + 一个问题，跑完确定性排盘，产出一份可复算、可归档的报告。

- `pipeline/engines.py`：只拼命令行、收 JSON，不重写任何术数规则。每个引擎的 `ruleset` / `warnings` 原样带回。
- `pipeline/report.py`：把 JSON 渲染成 Markdown（四柱、十二宫、九宫、飞星、生肖、牌阵），不生成吉凶结论。
- `pipeline/yinyuan.py`：姻缘只做可确定性的生肖层——直接解析 `yinyuan-skills/references/zodiac-compatibility.md` 的 12×12 速查表，并摘录原文配对解读；不重写规则。
- `pipeline/prompt.py`：把盘面压成只含事实的 JSON，套上边界与输出结构，生成可粘贴给任意 LLM 的解读提示词；不预置吉凶结论。
- `pipeline/run_case.py`：案例闭环入口；`interpretation.md` 存在时自动拼进「综合解读」，每个引擎的原始输出单独落盘。
- `pipeline/tests/`：案例校验、四柱交叉校验、六爻可复现、抽牌可复现、生肖矩阵、提示词边界、报告结构，15 个用例。
- `app/tests/`：健康检查、demo 路径、路径穿越、起盘字段、校验、时区、LLM 适配（HTTP/CLI mock），18 个用例。

现有案例：`demo-001`（八字/紫微/奇门/六爻/塔罗）、`demo-002`（七术全开：再加虚构对象与住宅，生肖三合 + 双星到向）、`me-001`（本人正式案例：八字 + 紫微 + 六爻）。

口径优先级：脚本输出 > 模型解读。报告里每一节都能追到 `outputs/*.json`。

### 可视化界面（WIP）

`app/` 是 FastAPI + 原生前端的骨架：已能起盘并渲染四柱、十二宫、九宫、六爻、塔罗、飞星与姻缘；报告 tab 用安全 Markdown 渲染（先转义再拼结构）；「解读」tab 默认收起长提示词，可复制/下载，也可调用已配置的 LLM 生成解读；支持深浅色（跟随系统，`?theme=dark` 可强制）、报告复制、案例 JSON 下载；390px 移动端用 CDP 实测 `scrollWidth=390`，无横向溢出。

```bash
./.venv/bin/python -m uvicorn app.main:app --port 8765
# 打开 http://127.0.0.1:8765
# 演示：/?demo=1（八字/紫微/奇门/六爻/塔罗）  /?demo=2（再加飞星与姻缘）
# 深链：&tab=liuyao / &tab=yinyuan / &tab=feixing / &tab=prompt / &tab=report
```

### 解读 LLM（可选）

不配置时「解读」tab 只给提示词（默认收起）；配置后多一个「生成解读」。两种后端：

    # A. OpenAI 兼容 HTTP（DeepSeek 等）
    MING_LLM_PROVIDER=http
    MING_LLM_BASE_URL=https://api.deepseek.com
    MING_LLM_API_KEY=sk-...
    MING_LLM_MODEL=deepseek-chat

    # B. 本地 CLI：提示词从 stdin 进，stdout 出（opencode / dsh 的包装脚本）
    MING_LLM_PROVIDER=command
    MING_LLM_COMMAND=/opt/ming/deploy/opencode-llm.sh

本地测试：

    cp deploy/env.example .env    # 填 MING_LLM_*
    ./dev.sh                      # 读取 .env，带 --reload
    # 8765 被占用时：PORT=8766 ./dev.sh

生成结果会显示在「解读」tab，并替换「报告」视图里的「尚未生成解读」占位；这是浏览器端的合并，不会写回 report.md。

Key 只放服务端环境变量，不要进前端。详细部署见 [docs/deploy.md](docs/deploy.md) 第 7 节。

## 七、部署（交给云服务器 agent）

上线交接看 [docs/deploy.md](docs/deploy.md)，里面有 rsync 上传、systemd、Caddy/Nginx、验收清单、回滚与安全建议。

- 运行时依赖只有 [requirements.txt](requirements.txt) 的 6 个包；开发测试用 [requirements-dev.txt](requirements-dev.txt)。
- 交付物：[deploy/ming.service](deploy/ming.service)、[deploy/Caddyfile](deploy/Caddyfile)、[deploy/nginx.conf](deploy/nginx.conf)、[deploy/bootstrap.sh](deploy/bootstrap.sh)、[deploy/env.example](deploy/env.example)、[deploy/opencode-llm.sh](deploy/opencode-llm.sh)。
- 生产只监听 `127.0.0.1:8765`，由 Caddy/Nginx 终止 TLS；不要直接暴露 8765。
- 部署后跑 `bash deploy/smoke.sh`；CI 配置在 `.github/workflows/tests.yml`（pipeline + app + 前端语法）。

## 八、边界（写死，别越线）

- 术数结论**不进**求职 / 健康 / 财务 / 法律决策，只做复盘与自我对话。
- 出生时间不确定（含真太阳时、早晚子时、闰月）＝ 结论无效，先问清再排。
- 健康 / 财务 / 法律一律标注「非专业建议」。
