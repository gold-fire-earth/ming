# ming · 六个开源「AI 术数」Skill 本地研究目录

> 位置：`~/code/projects/ming`（2026-11-27 从笔记库 `~/life/08-玄学skills` 迁出，笔记库不适合研究这类东西）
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
cd ~/code/projects/ming

# 02 八字（零依赖，首选）
python3 bazi-skill/scripts/pai_pan.py --solar 1998-03-04 --hour 08:30 --sex 男 --place 浙江

# 06 塔罗（seed + time_factor 可复现同一次抽牌）
python3 tarot-skill/scripts/draw.py --spread three --question "问题"

# 01 奇门 / 紫微（需 venv，已建在 ./.venv）
./.venv/bin/python Numerologist_skills/qimen-dunjia/scripts/qimen_cli.py --input in.json --output out.json
#   in: {"time_input":{"year":2026,"month":11,"day":27,"hour":10,"minute":20},"question_type":"事业"}
./.venv/bin/python Numerologist_skills/ziwei-doushu/scripts/ziwei_cli.py --input in.json --output out.json
#   in: {"birth_time":"1998-03-04 08:30","gender":"男","query_year":2026}

# 04 佛学（安装到 ~/.claude/skills/）
node Master-skill/bin/cli.mjs list
node Master-skill/bin/cli.mjs install --all
```

样例输入在 `.tmp/`（qimen2.json 已跑过 2026-11-27 那张盘）。

一条命令跑完整个案例（八字 × 2 + 奇门 + 紫微 + 塔罗，可选飞星）：

```bash
./.venv/bin/python pipeline/run_case.py cases/demo-002/case.json
# 产物：cases/demo-002/outputs/*.json + report.md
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
├── app/                 # 可视化界面：FastAPI + 静态前端（tokens/app/arts 三份 CSS + js/arts 七个渲染器）
├── configure            # 解读模型配置向导（写 config.env）
├── config.example.env   # 解读模型配置模板；复制为 config.env（已 gitignore）
├── deploy/              # systemd / Caddy / nginx / bootstrap
├── docs/                # 设计规范、验收清单、部署交接、截图、解读工作流方案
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
- `app/tests/`：健康检查、demo 路径、路径穿越、起盘字段、校验、时区、LLM 配置（config.env 解析 / 环境变量覆盖 / 占位符 / HTTP mock），27 个用例。

现有示例：`demo-003`（王麻子，1998-03-04 08:30，五术）、`demo-002`（七术全开：虚构住宅与对方，生肖三合 + 双星到向）。私案 `me-001` 只留本地，不作为前端示例。

解读工作流的现状和后续方案见 [docs/INTERPRETATION.md](docs/INTERPRETATION.md)；奇门单流派第一版试点的数据/流程/反馈见 [docs/QIMEN-PILOT.md](docs/QIMEN-PILOT.md)；八字时间口径见 [docs/BAZI-TIME.md](docs/BAZI-TIME.md)。

口径优先级：脚本输出 > 模型解读。报告里每一节都能追到 `outputs/*.json`。

### 可视化界面

`app/` 是 FastAPI + 原生前端（无构建、无框架、无 CDN）。视觉方向是「**观星台 → 档案**」：门页是夜里的观测仪器，进入后仍是同一夜色的盘面档案。完整规范见 [docs/DESIGN.md](docs/DESIGN.md)，验收清单见 [docs/ui-review.md](docs/ui-review.md)。

![门页 v3](docs/screenshots/v2/gate-desktop.png)

- **设计令牌**：`app/static/tokens.css`（单一墨夜；浅色只用于打印）+ `app.css`（布局与组件）+ `arts.css`（七术图形）。
- **门页 v3**：满版宋体诗句「星汉灿烂 / 若出其里」+ 出处，诗句本身有 8 秒呼吸渐亮，换诗时整组（诗句 + 出处）一起 760ms 淡出淡入；右侧被裁切的二十八宿观测盘（十二支方位、北斗、北极星、280 颗左右的星、细弧）；盘面 11 秒呼吸明暗，鼠标移到右半屏或触屏点右侧会**提亮并旋转**（环/星两层不同速度）。没有萤火/流星/竖排口号/主题切换；品牌是「卜 · fortune-telling」。
- **主动作**：不是「进入工作台」实底按钮，而是文绉绉的文字链接「推门入盘」；点击任意处也可进入。
- **入场**：指针光斑、点击点亮、三层光环、星野提亮后切页；深链 `?demo=` / `?tab=` 跳过门页，`?enter=1` 重看入场；prefers-reduced-motion 直落。
- **环境音**：右上角喇叭开关（默认关，localStorage 记忆），WebAudio 现场合成，无音频文件。
- **工作台**：左右两栏等高；左侧按「对象 → 流派 → 所问 / 住宅 / 对方」分步，步页按所选流派条件出现（例如只选八字就只有两步）；右侧详批在栏内滚动，整页不再滚动。
- **输入**：字段改成细线底栏 + 宋体；性别用「男 / 女」分段选择，不再弹原生下拉；「看示例」加载虚构的 demo-003（王麻子，1998-03-04 08:30，明天世界能变好吗）。
- **八字口径**：填出生地后自动查经度并默认走真太阳时；子时默认 23:00 换日，也可切 00:00。盘面顶部显示当前口径，23 点后同时给「另一说」。不同 App 先对齐这两项再比四柱。见 [docs/BAZI-TIME.md](docs/BAZI-TIME.md)；地名坐标来自 GeoNames CN（CC BY 4.0），见 [pipeline/data/README.md](pipeline/data/README.md)。
- **结果头**：去掉旧版「盘」方印与四角短线，改成一句盘成题记 + 细线，标题回到主体。
- **奇门试点**：只选奇门时对象页自动从步轨移除，不强制生辰；所问页增加「最想判断 / 事情进展 / 讲解方式 / 起局城市 / 求测者性别」，感情局再问对方性别。地点按 location 对象传给 qimen_cli，提示词改为带取用神与必查清单的工作协议。详见 [docs/QIMEN-PILOT.md](docs/QIMEN-PILOT.md)。
- **起盘仪式**：布盘 → 定局 → 观象 → 起运四步，最少 1.1 秒再落盘。
- **流派选择**：默认全不选；「常用五术 / 全选 / 清空」，选择记在 localStorage。
- **七术图形**：八字四柱竖向盘 + 五行双环 + 大运轴；紫微 4×4 十二宫，点宫切换三方四正；奇门洛书九宫四层；飞星山向运三数盘；六爻本卦/变卦线绘（动爻朱砂、世应、六神六亲纳甲对齐）；塔罗自绘牌框；姻缘双生肖印 + 关系线。每张图配可见 `<details>` 数据表兜底。
- **前端结构**：`app/static/app.js` 只管状态/表单/tab/解读/下载；渲染器在 `app/static/js/arts/*.js`，签名统一为 `render(data) -> HTMLElement`。
- 报告复制、案例 JSON 下载、tab 方向键；390px CDP 实测 `scrollWidth=390`，无横向溢出。

```bash
# 方式一：仓库自带的启动脚本（会读 config.env、带 --reload）
cd ~/code/projects/ming
./dev.sh                        # http://127.0.0.1:8765
PORT=8080 ./dev.sh              # 换端口

# 方式二：直接用仓库里的虚拟环境（等价写法）
cd ~/code/projects/ming
./.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8080 --reload

# 方式三：走模块入口（刚加的）
cd ~/code/projects/ming
./.venv/bin/python -m app.main --port 8080
```

> 别用 `python3 app/main.py`：系统 python 没有 fastapi，而且这个文件用了包内相对导入，
> 直接当脚本跑会报 `attempted relative import`。必须从项目根目录、用 `.venv` 里的解释器启动。

```bash
# 演示：/?demo=1（王麻子 · 五术）  /?demo=2（七术全开）
# 深链：&tab=liuyao / &tab=yinyuan / &tab=feixing / &tab=prompt / &tab=report
```

### 解读 LLM（可选）

不配置时「解读」tab 只给提示词；配置后多一个「生成解读」。只有一种后端：OpenAI 兼容的 `/chat/completions`（DeepSeek 等）。

先跑一次配置向导（推荐）：

    ./configure

它会隐藏输入 DeepSeek key、发一个 8 token 的测试请求、把结果以 600 权限写进 `config.env`；`./configure --show` 只查看打码后的当前配置。

也可以手工编辑项目根目录的 `config.env`：

    cp config.example.env config.env
    # 编辑 config.env：
    MING_LLM_PROVIDER=http
    MING_LLM_BASE_URL=https://api.deepseek.com
    MING_LLM_API_KEY=sk-你的key
    MING_LLM_MODEL=deepseek-chat
    MING_LLM_TIMEOUT=120

- `config.env` 已在 `.gitignore`，不会被提交；`config.example.env` 是模板。
- `app/settings.py` 每次请求重读该文件，**改完不用重启**；进程环境变量优先级更高。
- 未配置、key 仍是占位符、`base_url` 不合法时，`/api/health` 的 `llm.error` 会给出具体原因，前端也会照原样显示。
- 生成结果只替换「报告」视图里的占位，不写回 `report.md`。
- 详细部署见 [docs/deploy.md](docs/deploy.md) 第 7 节。

## 七、部署（交给云服务器 agent）

上线交接看 [docs/deploy.md](docs/deploy.md)，里面有 rsync 上传、systemd、Caddy/Nginx、验收清单、回滚与安全建议。

- 运行时依赖只有 [requirements.txt](requirements.txt) 的 6 个包；开发测试用 [requirements-dev.txt](requirements-dev.txt)。
- 交付物：[deploy/ming.service](deploy/ming.service)、[deploy/Caddyfile](deploy/Caddyfile)、[deploy/nginx.conf](deploy/nginx.conf)、[deploy/bootstrap.sh](deploy/bootstrap.sh)、`config.example.env`、`./configure`。
- 生产只监听 `127.0.0.1:8765`，由 Caddy/Nginx 终止 TLS；不要直接暴露 8765。
- 部署后跑 `bash deploy/smoke.sh`；CI 配置在 `.github/workflows/tests.yml`（pipeline + app + 前端语法）。

## 八、边界（写死，别越线）

- 术数结论**不进**求职 / 健康 / 财务 / 法律决策，只做复盘与自我对话。
- 出生时间不确定（含真太阳时、早晚子时、闰月）＝ 结论无效，先问清再排。
- 健康 / 财务 / 法律一律标注「非专业建议」。
