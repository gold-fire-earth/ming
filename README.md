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
| 05 | fengshui.skill/ | voidforall/fengshui.skill | 620 | lib/kanyu（1.18 万行 Py）+ 3 个子 skill | requests / pypinyin / pyyaml | ⚠️ pytest **172 passed / 3 failed**（城市地图几何要 shapely） |
| 06 | tarot-skill/ | daman-ovo-0404/tarot-skill | 492 | draw.py（109 行，**可复现抽牌**） | 无 | ✅ 1 个测试通过；⚠️ references 仅 1.9 KB |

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

## 三、实测发现（别只看 README 宣传）

1. **bazi-skill 最“名实相符”**：真·零依赖，四柱/大运/流年全脚本出，单测 11 个全过；classical-texts.md 是九本典籍的**规则摘要**（175 行），不是全本。
2. **奇门/紫微是同批里工程味最重的**：输出 JSON 第一段就是 ruleset（换日规则、闰月规则、晚子时规则、大限虚岁），错也错得可审。代价是要装 lunar_python。
3. **yinyuan 零脚本**：所谓“六大模式”全靠 SKILL.md + 5 个 references 驱动模型。它自己 README 写“娱乐为主”，这点诚实。
4. **fengshui 体量最大也最像软件**：有 golden 用例、CI、三类子 skill（看宅 / 八字 / 城市五行）；3 个失败全在城市地图几何（缺 shapely），飞星 / 八宅 / 择日用例是过的。
5. **tarot 宣传与 main 分支不符**：README 说 cards.md 有 “78 张牌义 ~1100 行”，实际该文件 7 行 / 533 B，只有“牌义纪律”。**78 张牌义由模型自身知识补**——这正是原文拿来对比 fengshui 的那种“靠嘴”。
6. **Master-skill 是安装器不是知识库**：install 往 ~/.claude/skills/ 写 23 个 skill；引文要真能核到 CBETA，必须配 FOJIN_URL。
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
├── .venv/               # 奇门 / 紫微 / 测试用（pip 装 lunar_python 等）
├── .tmp/                # 样例输入输出
└── <六个仓库>/           # 平铺，不改上游结构
```

独立目录，不挂在笔记库 git 里；要版本管理就 `git init` 后自行决定哪些入库（建议 `.venv/`、`.tmp/` 忽略）。

## 六、边界（写死，别越线）

- 术数结论**不进**求职 / 健康 / 财务 / 法律决策，只做复盘与自我对话。
- 出生时间不确定（含真太阳时、早晚子时、闰月）＝ 结论无效，先问清再排。
- 健康 / 财务 / 法律一律标注「非专业建议」。
