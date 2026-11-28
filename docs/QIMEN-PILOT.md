# 奇门单流派试点：数据、流程、反馈

> 状态：第一版已接入；仍以「对象页也填生辰」为临时约束，qimen-only 跳过生辰是下一步。
> 上游依据：Numerologist_skills/qimen-dunjia/SKILL.md、references/interview.md、references/yongshen.md、scripts/qimen_cli.py。

## 一、奇门到底需要什么数据

### 排盘必需（qimen_cli 输入）

| 数据 | 当前来源 | 说明 |
|---|---|---|
| 事项类型 | question.type | 事业/感情/财运/学业/健康/出行/诉讼/综合 |
| 所问一句话 | question.text | 传给 question_goal；不要只写“看看” |
| 起局时间 | question.asked_at | 精确到分钟；缺时辰要追问 |
| 日历 | 固定 solar | 农历入口后续补 |
| 国家/城市 | question.country / city | **必须是 location 对象**；旧版平铺 city 会被脚本忽略 |
| 时区 | question.timezone | 默认 Asia/Shanghai；海外要追问 |
| 规则集 | 固定 mainline-cn-v1 | 不混流派 |

### 访谈上下文（不进排盘脚本，进提示词）

| 数据 | 当前来源 | 为什么需要 |
|---|---|---|
| 最想判断 | question.goal | 成/时机/方位/避开；决定主用神与判断顺序 |
| 事情进展 | question.stage | 刚开始/进行中/卡住/等结果/已发生 |
| 输出方式 | question.mode | brief 直断 / detail 详解 |
| 对方性别 | question.target_gender | 感情局取乙/庚/六合，未知不能擅自假设 |
| 求测者性别 | subject.gender | 日干主体与感情取用 |

### 取用神规则（来自 yongshen.md）

- 事业：开门；辅助值符、日干。
- 财运：生门；辅助戊、日干。
- 感情：男问女取乙，女问男取庚；同性优先六合；辅助日干、时干。
- 学业：景门、天辅；辅助丁。
- 健康：天芮、死门；辅助日干；必须附现实就医提醒。
- 出行：目标方位宫；辅助开门、生门、值符。
- 诉讼：开门、惊门；辅助天心、值符。
- 综合：日干为求测者，时干为所问之事，再按目标补主用神。

## 二、流程怎么实现

1. **前端访谈**
   - 流派页勾选奇门后，出现「所问」页。
   - 新增奇门块：最想判断、事情进展、讲解方式、起局城市；事项类型选感情时出现对方性别。
   - 城市为奇门必填；缺城市在下一步拦截。
2. **Payload**
   - question 新增 country / timezone / goal / stage / mode / target_gender。
   - pipeline.qimen_payload 把 location 整理成对象，不再平铺 city。
3. **排盘**
   - qimen_cli 固定计算，输出 normalized_input / calendar / ganzhi / ruleset / chart。
4. **提示词**
   - 奇门专用工作协议：已确认信息 → 取用神 → 必查清单 → 输出结构。
   - 盘面 JSON 补全 hidden_yi、空亡宫、日/月/年干落宫、时干、驿马、值符值使、中宫寄宫、门/星索引、格局、九宫完整字段。
   - 缺访谈字段时写明未知，不允许模型猜。
5. **反馈（输出）**
   - 已确认/未知
   - 规则与默认项
   - 盘面摘要
   - 主用神与取用理由
   - 关键依据（宫位/门星神/天地盘/格局）
   - 核心判断（能/不能/何时/哪边/避开）
   - 方位、时机、可执行动作
   - 边界与现实建议

## 三、已验证

- qimen_payload 单元测试：location.city、timezone、calendar_type、question_type。
- 实际调用 qimen_cli：demo-003 输入城市杭州，输出 normalized_input.city=杭州，局数 2，识别格局 16 条。
- build_prompt：包含工作协议、主用神、必查清单、访谈字段；长度约 15K。
- 44 个测试通过。

## 四、仍待解决

1. **qimen-only 不应强制出生日期**：当前 CasePayload/validate_case 仍要求 subject.birth.date；qimen 实际只需要起局时间、城市、问题。下一步要把 subject 改为按引擎条件必填。
2. **农历/海外时区**入口未做；当前固定 solar + Asia/Shanghai，靠 city 兜底。
3. **反馈层还没有可视化**：目前反馈是提示词文本；是否在页面展示“解盘路径/工作表”待定。
4. **取用神仍是静态映射**：感情对象性别未知、复合问题、寻人寻物等需要更细规则。
5. **其余六派协议尚未抽取**。
