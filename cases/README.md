# 案例目录

每个子目录是一份可复跑的案例，目录名即案例 ID。

```
cases/<id>/
├── case.json          # 输入（唯一需要手写的文件）
├── interpretation.md  # 可选：模型解读，重跑时自动拼进报告
├── outputs/           # 脚本原始输出（自动生成，可提交用于对照）
│   ├── bazi.json
│   ├── bazi_classic.md
│   ├── qimen_input.json / qimen.json
│   ├── ziwei_input.json / ziwei.json
│   ├── tarot.json
│   ├── liuyao.json
│   ├── feixing.json   # 仅提供 house 时
│   ├── yinyuan.json   # 仅提供 partner 时
│   └── results.json   # 引擎状态 + 命令 + 耗时
├── prompt.md          # 给外部 LLM 的解读提示词（自动生成）
└── report.md          # 可读报告（自动生成）
```

## 跑法

```bash
./.venv/bin/python pipeline/run_case.py cases/demo-001/case.json
```

只跑部分引擎：

```bash
./.venv/bin/python pipeline/run_case.py cases/demo-001/case.json --skip tarot,feixing
```

## case.json 字段

```json
{
  "id": "demo-001",
  "title": "显示用标题",
  "subject": {
    "name": "可选",
    "gender": "男",
    "birth": {
      "calendar": "solar",
      "date": "2000-02-10",
      "time": "08:30",
      "place": "湖北",
      "longitude": null
    }
  },
  "partner": null,
  "question": {
    "text": "要问的事",
    "type": "事业",
    "asked_at": "2026-11-27T10:20:00+08:00",
    "city": "上海"
  },
  "tarot": { "spread": "three", "seed": null, "time_factor": null },
  "liuyao": { "lines": null, "seed": null },
  "house": null
}
```

- `subject.birth.time` 可省略（只排三柱，紫微会报错）。
- `subject.birth.longitude` 给出后，八字按真太阳时排时柱；不给则按北京时间。
- `tarot.seed` / `tarot.time_factor` 留空时由案例 ID + 问题文本派生，保证同一案例每次抽到同一组牌。
- `liuyao.lines` 可填 6 个 6/7/8/9（初爻到上爻）手动起卦；留空则用 `liuyao.seed`（或案例 ID + 问题派生）模拟三枚铜钱，保证可复现。
- `house` 形如 `{"facing": 187, "move_in_year": 2018, "annual": 2026}`，提供后才跑玄空飞星。
- `partner` 形如 `subject`，提供后跑生肖层配对：速查表关系（合/冲/害/刑/破/普）+ 参考文献原文摘录 + 分档提示。生肖按农历年取，不代替八字合婚。

## 现有案例

| 目录 | 数据来源 | 用途 |
|---|---|---|
| `demo-001/` | 从 `.tmp/` 既有样例整理（2000-02-10 08:30 男 湖北，问半导体设备软件） | 五术闭环演示（八字/紫微/奇门/六爻/塔罗）；若为本人数据可直接改名转正 |
| `demo-002/` | 在 demo-001 上加入虚构对象（1996-08-20 女 上海）与虚构住宅（子山午向 / 2018 入住） | 七术全覆盖：六爻 + 生肖三合 + 双星到向；演示数据，勿当真人结论 |
