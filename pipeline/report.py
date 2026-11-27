"""把引擎输出渲染成一份可读的 Markdown 案例报告。"""

from __future__ import annotations

from datetime import datetime
from typing import Any

DISCLAIMER = (
    "本报告由确定性排盘脚本 + 模型解读组成，属于传统文化研究与娱乐参考；"
    "排盘结果可复算，吉凶判断不可证。不构成医疗、法律、财务、求职等现实决策依据。"
    "出生时间不确定（真太阳时、早晚子时、闰月）时，结论无效。"
)


def _v(value: Any, default: str = "—") -> str:
    if value is None or value == "" or value == []:
        return default
    if isinstance(value, (list, tuple)):
        return "、".join(str(x) for x in value)
    if isinstance(value, bool):
        return "是" if value else "否"
    return str(value)


def _cell(value: Any) -> str:
    text = _v(value)
    return text.replace("|", "\\|").replace("\n", " ")


def table(headers: list[str], rows: list[list[Any]]) -> str:
    lines = [
        "| " + " | ".join(headers) + " |",
        "|" + "|".join(["---"] * len(headers)) + "|",
    ]
    for row in rows:
        lines.append("| " + " | ".join(_cell(c) for c in row) + " |")
    return "\n".join(lines)


def _section_kv(pairs: list[tuple[str, Any]]) -> str:
    return "\n".join(f"- **{k}**：{_v(v)}" for k, v in pairs)


def _engine(results: dict[str, Any], name: str) -> dict[str, Any] | None:
    item = results.get(name)
    if not item or not item.get("ok"):
        return None
    return item["data"]


def _engine_error(results: dict[str, Any], name: str) -> str | None:
    item = results.get(name)
    if not item or item.get("ok"):
        return None
    return item.get("error", "未知错误")


def render_bazi(d: dict[str, Any]) -> str:
    pillars = d.get("pillars") or []
    if not pillars:
        return "> 八字输出缺少 pillars，无法渲染。"
    header = ["", *(p.get("name", "") for p in pillars)]
    rows: list[list[Any]] = [
        ["干支", *(p.get("ganzhi", "") for p in pillars)],
        ["天干十神", *(p.get("gan_shishen", "—") for p in pillars)],
        [
            "藏干（十神）",
            *(
                "、".join(f'{h["gan"]}（{h["shishen"]}）' for h in p.get("hidden", []))
                for p in pillars
            ),
        ],
        ["纳音", *(p.get("nayin", "") for p in pillars)],
        ["十二长生", *(p.get("changsheng", "") for p in pillars)],
        ["旬空", *(p.get("xunkong", "") for p in pillars)],
    ]
    gender_text = {"m": "男", "f": "女"}.get(str(d.get("gender")), _v(d.get("gender")))
    parts = [
        f'农历：{_v(d.get("lunar"))}；性别：{gender_text}；换日规则：{_v(d.get("zi_rule"))}。',
        "",
        table(header, rows),
        "",
    ]

    counts = d.get("wuxing_count") or {}
    hidden = d.get("wuxing_hidden") or {}
    parts.append(
        "**五行分布（明现 / 含藏干）**："
        + "，".join(f"{k} {counts.get(k, 0)} / {hidden.get(k, 0)}" for k in ("木", "火", "土", "金", "水"))
    )
    siling = d.get("siling") or {}
    if siling:
        parts.append(
            f'- 月令：{_v(siling.get("jie"))} 后第 {_v(siling.get("day_n"))} 天，司令 {_v(siling.get("ruler"))}'
        )
    wang = d.get("wangxiang") or {}
    if wang:
        states = wang.get("states")
        if isinstance(states, dict):
            parts.append("- 旺相休囚死：" + "，".join(f"{k} {v}" for k, v in states.items()))
        elif states:
            parts.append(f'- 旺相休囚死：{_v(states)}')
        parts.append(f'- 当前季节：{_v(wang.get("season"))}，当令：{_v(wang.get("wang"))}')
    shensha = d.get("shensha") or []
    if shensha:
        parts += ["", "**神煞**", table(
            ["神煞", "依据", "落点", "命中"],
            [[s.get("name"), s.get("basis"), s.get("targets"), s.get("hits")] for s in shensha],
        )]
    tiaohou = d.get("tiaohou") or {}
    if tiaohou.get("passages"):
        parts += ["", f'**调候参考（{_v(tiaohou.get("book"))}）**']
        for p in tiaohou["passages"][:2]:
            parts.append(f'> {p.get("text", "")}')
    dayun = d.get("dayun") or []
    if dayun:
        rows = []
        for i, run in enumerate(dayun, 1):
            age = run.get("start_age") or []
            age_text = f"{age[0]}岁{age[1]}个月" if len(age) == 2 else _v(age)
            rows.append([
                i,
                run.get("ganzhi"),
                run.get("start"),
                age_text,
                f'{_v(run.get("gan_shishen"))} / {_v(run.get("zhi_shishen"))}',
                run.get("changsheng"),
                "；".join(run.get("relations") or [])[:120],
            ])
        parts += ["", "**大运**", table(
            ["序", "干支", "起运", "年龄", "十神（干/支）", "长生", "与原局关系"], rows
        )]
    focus = d.get("focus") or {}
    if focus:
        parts += ["", "**关注流年**", table(
            ["年份", "干支", "虚岁", "天干十神", "长生", "与原局关系"],
            [[focus.get("year"), focus.get("ganzhi"), focus.get("age"),
              focus.get("gan_shishen"), focus.get("changsheng"),
              "；".join(focus.get("relations") or [])]],
        )]
    mingua = d.get("mingua") or {}
    if mingua:
        parts += [
            "",
            f'- 命卦：{_v(mingua.get("gua"))}（{_v(mingua.get("group"))}，数 {_v(mingua.get("number"))}）',
        ]
    if d.get("warnings"):
        parts += ["", "**脚本警告**：" + "；".join(d["warnings"])]
    return "\n".join(parts)


def render_ziwei(d: dict[str, Any]) -> str:
    chart = d.get("chart") or {}
    parts = [
        _section_kv([
            ("命宫", f'{_v((chart.get("ming_gong") or {}).get("branch"))}（{_v((chart.get("ming_gong") or {}).get("ganzhi"))}）'),
            ("身宫", f'{_v((chart.get("shen_gong") or {}).get("branch"))} · {_v((chart.get("shen_gong") or {}).get("palace"))}'),
            ("五行局", (chart.get("wuxing_ju") or {}).get("name")),
            ("命主 / 身主", f'{_v(chart.get("ming_zhu"))} / {_v(chart.get("shen_zhu"))}'),
            ("大限方向", chart.get("decadal_direction")),
            ("农历", (d.get("calendar") or {}).get("lunar_text")),
        ]),
        "",
    ]
    palaces = chart.get("palaces") or []
    rows = []
    for p in palaces:
        majors = "、".join(
            f'{s["name"]}（{_v(s.get("brightness"))}{"·" + s["sihua"] if s.get("sihua") else ""}）'
            for s in p.get("major_stars", [])
        )
        minors = "、".join(
            f'{s["name"]}{"（" + s["sihua"] + "）" if s.get("sihua") else ""}'
            for s in p.get("minor_stars", [])
        )
        decade = p.get("decadal") or {}
        rows.append([
            p.get("name"),
            p.get("ganzhi"),
            majors,
            minors,
            "、".join(p.get("adjective_stars") or []),
            f'{_v(decade.get("start_age"))}-{_v(decade.get("end_age"))}',
        ])
    parts += ["**十二宫**", table(["宫位", "干支", "主星", "辅星", "杂曜", "大限"], rows)]
    sihua = chart.get("year_sihua") or []
    if sihua:
        parts += ["", "**生年四化**", table(
            ["四化", "星曜", "宫位"],
            [[s.get("type"), s.get("star"), f'{_v(s.get("palace"))}（{_v(s.get("branch"))}）'] for s in sihua],
        )]
    horo = d.get("horoscope") or {}
    decadal = horo.get("decadal") or {}
    yearly = horo.get("yearly") or {}
    rows = []
    if decadal:
        rows.append([
            "大限", decadal.get("ganzhi"),
            f'{_v(decadal.get("start_age"))}-{_v(decadal.get("end_age"))} 虚岁',
            decadal.get("natal_palace"),
            "；".join(f'{s.get("type")}{s.get("star")}' for s in decadal.get("sihua") or []),
        ])
    if yearly:
        rows.append([
            f'流年 {_v(yearly.get("ganzhi"))}', _v(horo.get("query_lunar_year")),
            f'虚岁 {_v(horo.get("nominal_age"))}',
            yearly.get("ming_on_natal_palace"),
            "；".join(f'{s.get("type")}{s.get("star")}' for s in yearly.get("sihua") or []),
        ])
    if rows:
        parts += ["", "**大限 / 流年**", table(["层级", "干支", "年龄", "命宫落宫", "四化"], rows)]
    self_check = chart.get("self_check") or {}
    parts.append("")
    parts.append(
        f'- 自检：十四主星 {_v(self_check.get("major_star_count"))} 颗，紫微在 {_v(self_check.get("ziwei_branch"))}，'
        f'配对 {_v(self_check.get("ziwei_partner"))}，{"通过" if self_check.get("passed") else "未通过"}'
    )
    if d.get("warnings"):
        parts += ["", "**脚本警告**：" + "；".join(d["warnings"])]
    return "\n".join(parts)


QIMEN_ORDER = [4, 9, 2, 3, 5, 7, 8, 1, 6]


def _qimen_cell(p: dict[str, Any] | None) -> str:
    if not p:
        return "—"
    n = p.get("palace")
    if p.get("is_center"):
        return f'**中{n}**<br>地盘 {_v(p.get("earth_stem"))}<br>寄坤'
    lines = [f'**{_v(p.get("trigram"))}{n}**', _v(p.get("god"))]
    lines.append(f'{_v(p.get("star"))} / {_v(p.get("door"))}')
    lines.append(f'天 {_v(p.get("sky_stem"))} · 地 {_v(p.get("earth_stem"))}')
    return "<br>".join(lines)


def render_qimen(d: dict[str, Any]) -> str:
    chart = d.get("chart") or {}
    cal = d.get("calendar") or {}
    gz = d.get("ganzhi") or {}
    solar = (cal.get("solar") or {}).get("ymd_hms")
    jq = cal.get("jieqi") or {}
    parts = [
        _section_kv([
            ("起局时间", f'{_v(solar)}（{_v((cal.get("solar") or {}).get("timezone"))}）'),
            ("四柱", f'年 {_v(gz.get("year"))} · 月 {_v(gz.get("month"))} · 日 {_v(gz.get("day"))} · 时 {_v(gz.get("time"))}'),
            ("节气", f'{_v(jq.get("active_jie"))} 后，下一节气 {_v(jq.get("next_jie"))}'),
            ("局式", f'{_v(chart.get("dun_type"))} · {_v(chart.get("yuan"))} · {_v(chart.get("ju_number"))} 局'),
            ("旬首 / 值符", f'{_v(chart.get("xunshou"))} / {_v((chart.get("zhifu") or {}).get("star"))}（{_v((chart.get("zhifu") or {}).get("palace"))} 宫）'),
            ("值使", f'{_v((chart.get("zhishi") or {}).get("door"))}（{_v((chart.get("zhishi") or {}).get("palace"))} 宫）'),
            ("空亡", f'时 {_v(chart.get("kongwang"))}；日 {_v(chart.get("day_kongwang"))}'),
            ("驿马", f'时马 {_v((chart.get("hour_yima") or {}).get("branch"))} / 日马 {_v((chart.get("day_yima") or {}).get("branch"))}'),
        ]),
        "",
    ]
    by_num = {p.get("palace"): p for p in chart.get("palaces") or []}
    rows = []
    for r in range(3):
        rows.append([_qimen_cell(by_num.get(QIMEN_ORDER[r * 3 + c])) for c in range(3)])
    parts += ["**九宫盘**", table(["", "", ""], rows)]
    patterns = chart.get("detected_patterns") or []
    if patterns:
        parts += ["", "**识别到的格局**", table(
            ["格局", "宫", "说明", "性质"],
            [[p.get("name"), p.get("palace"), p.get("detail"), p.get("nature")] for p in patterns],
        )]
    if d.get("warnings"):
        parts += ["", "**脚本警告**：" + "；".join(d["warnings"])]
    ch = chart.get("center_hosting") or {}
    if ch:
        parts.append("")
        parts.append(
            f'- 中宫寄宫：天禽随 {_v(ch.get("follows_star"))} 落 {_v(ch.get("sky_palace"))} 宫，'
            f'中干 {_v(ch.get("center_stem"))} 寄 {_v(ch.get("earth_host_palace"))} 宫'
        )
    return "\n".join(parts)


def render_tarot(d: dict[str, Any]) -> str:
    cards = d.get("cards") or []
    parts = [
        f'seed：{_v(d.get("seed"))} · time_factor：{_v(d.get("time_factor"))} · 牌阵：{_v(d.get("spread_name"))}',
        "",
    ]
    rows = []
    for c in cards:
        rows.append([
            c.get("position"),
            c.get("card"),
            c.get("orientation"),
            "大阿卡纳" if c.get("is_major") else "小阿卡纳",
        ])
    parts.append(table(["位置", "牌", "正逆", "类型"], rows))
    parts += ["", "> 牌义由模型按 tarot-skill/references/cards.md 的纪律解读；抽牌结果以脚本为准。"]
    return "\n".join(parts)


FEIXING_ORDER = ["巽", "离", "坤", "震", "中", "兑", "艮", "坎", "乾"]


_LINE_POS = ["初", "二", "三", "四", "五", "上"]


def _line_label(line: dict[str, Any]) -> str:
    position = int(line.get("position") or 0)
    number = "九" if line.get("yin_yang") == "yang" else "六"
    if position == 1:
        return "初" + number
    if position == 6:
        return "上" + number
    return number + _LINE_POS[position - 1]


def render_liuyao(d: dict[str, Any]) -> str:
    chart = d.get("chart") or {}
    primary = chart.get("primary") or {}
    changed = chart.get("changed") or {}
    palace = chart.get("palace") or {}
    four = chart.get("four_pillars") or {}
    changed_lines = {
        line.get("position"): line for line in (changed.get("lines") or [])
    }
    rows = []
    for line in sorted(chart.get("lines") or [], key=lambda item: -int(item.get("position") or 0)):
        position = line.get("position")
        symbol = "▬▬▬" if line.get("yin_yang") == "yang" else "▬ ▬"
        if line.get("changing"):
            symbol += " " + ("○" if line.get("changing_label") == "老阳" else "×")
        changed_line = changed_lines.get(position) or {}
        changed_text = ""
        if line.get("changing") and changed_line:
            changed_text = f'{_v(changed_line.get("najia"))} {_v(changed_line.get("relative"))}'
        rows.append([
            _line_label(line),
            line.get("spirit"),
            line.get("relative"),
            line.get("najia"),
            symbol,
            line.get("shi_ying") or "",
            changed_text,
        ])
    parts = [
        f'起卦：{_v(d.get("method"))} · seed {_v(d.get("seed"))} · {_v(d.get("cast_at"))}',
        "",
        f'本卦 **{_v(primary.get("name"))}**（{_v(palace.get("gua"))}宫 · {_v(palace.get("type"))}）'
        + (f' → 变卦 **{_v(changed.get("name"))}**' if changed.get("name") else ""),
        "",
        _section_kv([
            ("四柱", f'年 {_v(four.get("year"))} · 月 {_v(four.get("month"))} · 日 {_v(four.get("day"))} · 时 {_v(four.get("hour"))}'),
            ("月建 / 旬空", f'{_v(chart.get("month_branch"))} / {_v(chart.get("xunkong"))}'),
            ("动爻", chart.get("moving_lines")),
            ("世 / 应", f'{_v(palace.get("shi_position"))} / {_v(palace.get("ying_position"))}'),
        ]),
        "",
        table(["爻位", "六神", "六亲", "纳甲", "本卦", "世应", "变卦"], rows),
        "",
        f'来源：{_v(d.get("source"))}。六爻脚本只装卦，不代取用神；用神与吉凶需按所问之事另取。',
    ]
    if chart.get("warnings"):
        parts += ["", "**脚本警告**：" + "；".join(chart["warnings"])]
    return "\n".join(parts)


def render_feixing(d: dict[str, Any]) -> str:
    chart = d.get("chart") or {}
    parts = [
        _section_kv([
            ("元运", chart.get("yun")),
            ("坐 / 向", f'{_v(chart.get("sit"))} / {_v(chart.get("facing"))}'),
            ("坐宫 / 向宫", f'{_v(chart.get("sit_palace"))} / {_v(chart.get("face_palace"))}'),
            ("罗盘度数", d.get("facing_deg")),
            ("替卦", chart.get("tigua")),
            ("流年 / 流月入中", f'{_v(d.get("annual_center"))} / {_v(d.get("month_center"))}'),
        ]),
        "",
    ]
    yun = chart.get("yunpan") or {}
    shan = chart.get("shan") or {}
    xiang = chart.get("xiang") or {}
    rows = []
    for r in range(3):
        cells = []
        for c in range(3):
            key = FEIXING_ORDER[r * 3 + c]
            cells.append(f"**{key}**<br>运 {_v(yun.get(key))} · 山 {_v(shan.get(key))} · 向 {_v(xiang.get(key))}")
        rows.append(cells)
    parts += ["**飞星盘（运 / 山 / 向）**", table(["", "", ""], rows)]
    patterns = chart.get("patterns") or []
    if patterns:
        parts += ["", "**盘式判断**", "\n".join(f"- {p}" for p in patterns)]
    return "\n".join(parts)


def render_yinyuan(d: dict[str, Any]) -> str:
    subject = d.get("subject") or {}
    partner = d.get("partner") or {}
    relation = d.get("relation") or {}
    rows = [
        ["你", subject.get("zodiac"), subject.get("branch"), subject.get("date"), subject.get("lunar_year_text")],
        ["对方", partner.get("zodiac"), partner.get("branch"), partner.get("date"), partner.get("lunar_year_text")],
    ]
    parts = [table(["", "生肖", "地支", "生日", "农历"], rows), ""]
    label = relation.get("subtype") or relation.get("label")
    score = relation.get("score")
    score_text = f"，参考文献分档 {score}" if score is not None else ""
    parts.append(f'生肖关系：**{label}**（速查表标记 {_v(relation.get("cell"))}{score_text}）')
    for note in d.get("notes") or []:
        parts += ["", f'> {note.get("pair")}：{note.get("text")}']
    parts += [
        "",
        f'来源：{_v(d.get("source"))}。{_v(d.get("disclaimer"))}',
    ]
    return "\n".join(parts)


def render_report(
    case: dict[str, Any],
    results: dict[str, Any],
    interpretation: str | None = None,
) -> str:
    subject = case.get("subject") or {}
    question = case.get("question") or {}
    lines: list[str] = [
        f'# 案例报告 · {_v(case.get("title") or case.get("id"))}',
        "",
        f'> 案例 ID：{_v(case.get("id"))} · 生成时间：{datetime.now().astimezone().strftime("%Y-%m-%d %H:%M:%S %z")}',
        f'> {DISCLAIMER}',
        "",
        "## 一、案例",
        "",
        _section_kv([
            ("对象", subject.get("name")),
            ("性别", subject.get("gender")),
            ("出生", f'{_v((subject.get("birth") or {}).get("date"))} {_v((subject.get("birth") or {}).get("time"))}（{(subject.get("birth") or {}).get("place") or "未填"}）'),
            ("问题", question.get("text")),
            ("问事时间 / 类型", f'{_v(question.get("asked_at"))} · {_v(question.get("type"))}'),
        ]),
        "",
    ]

    rulesets = []
    for name, label in (("bazi", "八字（堪舆子）"), ("qimen", "奇门"), ("ziwei", "紫微")):
        data = _engine(results, name)
        if data and data.get("ruleset"):
            rs = data["ruleset"]
            if isinstance(rs, dict):
                name = _v(rs.get("name"), "")
                rulesets.append(
                    f'- **{label}**：{_v(rs.get("id"))}' + (f" {name}" if name else "")
                )
            else:
                rulesets.append(f"- **{label}**：{_v(rs)}")
    if _engine(results, "bazi"):
        rulesets.append("- **八字（堪舆子）**：脚本不输出 ruleset 块，口径见 fengshui.skill/docs/how-it-works.md")
    if rulesets:
        lines += ["**计算口径（脚本返回，未改写）**", *rulesets, ""]

    lines += ["## 二、八字", ""]
    bazi = _engine(results, "bazi")
    lines.append(render_bazi(bazi) if bazi else f'> 未运行或失败：{_v(_engine_error(results, "bazi"))}')

    lines += ["", "## 三、紫微斗数", ""]
    ziwei = _engine(results, "ziwei")
    lines.append(render_ziwei(ziwei) if ziwei else f'> 未运行或失败：{_v(_engine_error(results, "ziwei"))}')

    lines += ["", "## 四、奇门遁甲", ""]
    qimen = _engine(results, "qimen")
    lines.append(render_qimen(qimen) if qimen else f'> 未运行或失败：{_v(_engine_error(results, "qimen"))}')

    lines += ["", "## 五、六爻（纳甲）", ""]
    liuyao = _engine(results, "liuyao")
    lines.append(render_liuyao(liuyao) if liuyao else f'> 未运行或失败：{_v(_engine_error(results, "liuyao"))}')

    lines += ["", "## 六、塔罗", ""]
    tarot = _engine(results, "tarot")
    lines.append(render_tarot(tarot) if tarot else f'> 未运行或失败：{_v(_engine_error(results, "tarot"))}')

    lines += ["", "## 七、玄空飞星（住宅）", ""]
    if case.get("house"):
        feixing = _engine(results, "feixing")
        lines.append(render_feixing(feixing) if feixing else f'> 未运行或失败：{_v(_engine_error(results, "feixing"))}')
    else:
        lines.append("本案例未提供住宅朝向与入住年份，跳过飞星。")

    lines += ["", "## 八、姻缘（生肖层）", ""]
    yinyuan = _engine(results, "yinyuan")
    if yinyuan:
        lines.append(render_yinyuan(yinyuan))
    elif case.get("partner"):
        lines.append(f'> 未运行或失败：{_v(_engine_error(results, "yinyuan"))}')
    else:
        lines.append("未提供对象数据，跳过姻缘。")

    lines += ["", "## 九、综合解读", ""]
    if interpretation:
        lines.append(interpretation.strip())
    else:
        lines.append(
            "> 尚未生成解读。可到「解读」页复制提示词交给任意 LLM，"
            "或在案例目录放 interpretation.md 后重跑。"
        )

    lines += ["", "## 十、附录", ""]
    classic = _engine(results, "bazi_classic")
    if classic:
        lines += ["**bazi-skill 零依赖交叉校验（原始 Markdown）**", ""]
        lines += ["    " + line for line in classic.strip().splitlines()]
        lines.append("")
    lines += ["**引擎状态**", ""]
    rows = []
    for name, item in results.items():
        rows.append([
            name,
            f"{item.get('duration_ms', 0)} ms",
            "跳过" if item.get("skipped") else ("OK" if item.get("ok") else "失败"),
            (item.get("error") or "")[:160],
        ])
    lines.append(table(["引擎", "耗时", "状态", "错误"], rows))
    return "\n".join(lines).rstrip() + "\n"
