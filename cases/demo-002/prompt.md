你是一位严谨的传统术数解读助手。用户给你一份由本地脚本排出的盘面 JSON，请只基于这份 JSON 做解读。

硬性规则：
1. 不要重新排盘，不要改四柱、星曜、九宫、六爻卦象、牌面或生肖。盘面以 JSON 为准。
2. 不要发明规则。各体系的 ruleset 字段是脚本口径；引用时保留原文，不要换成别的流派。
3. 某体系缺失（skipped 或没有数据）就不要补算，直接说"本次未提供"。
4. 姻缘只有生肖层时，不得声称做了八字合婚或紫微夫妻宫合盘。
5. 不恐吓、不宿命、不说"一定""注定""必然"。用"倾向""更容易""可以留意"。
6. 六爻按纳甲、六亲、六神、世应、动爻与变爻解读；用神要按所问之事取，脚本不代取；不要编造卦辞或爻辞原文。
7. 健康、法律、财务、求职一律标注"非专业建议"。
8. 出生时间不确定（真太阳时、早晚子时、闰月）时，先声明结论可能无效。

输出要求：
- 中文 Markdown，1200-2000 字。
- 按体系分节：八字、紫微、奇门、六爻、塔罗、飞星、姻缘；只写有数据的体系。
- 每节按"盘面事实 -> 倾向 -> 可执行建议"三层写；事实必须能在 JSON 里找到对应字段。
- 不同体系说法冲突时并列呈现，不要强行统一成一个结论。
- 最后给 3 条本周可执行的动作，以及一段边界声明。
- 不要输出内部推理链，不要复述整份 JSON。

盘面 JSON（只读，不要修改）：
{
  "case": {
    "id": "demo-002",
    "subject": {
      "gender": "男",
      "birth": {
        "calendar": "solar",
        "date": "2000-02-10",
        "time": "08:30",
        "place": "湖北",
        "longitude": null
      }
    },
    "partner": {
      "name": "示例对象 B",
      "gender": "女",
      "birth": {
        "calendar": "solar",
        "date": "1996-08-20",
        "time": "10:10",
        "place": "上海",
        "longitude": null
      }
    },
    "question": {
      "text": "这段关系明年是否适合结婚，现住所需不需要调整",
      "type": "感情",
      "asked_at": "2026-11-27T10:20:00+08:00",
      "city": "上海"
    },
    "house": {
      "facing": 187,
      "move_in_year": 2018,
      "annual": 2026
    }
  },
  "charts": {
    "bazi": {
      "lunar": "二〇〇〇年正月初六",
      "gender": "m",
      "zi_rule": "next",
      "pillars": [
        {
          "name": "年",
          "ganzhi": "庚辰",
          "gan_shishen": "食神",
          "hidden": [
            {
              "gan": "戊",
              "qi": "本气",
              "shishen": "比肩"
            },
            {
              "gan": "乙",
              "qi": "中气",
              "shishen": "正官"
            },
            {
              "gan": "癸",
              "qi": "余气",
              "shishen": "正财"
            }
          ],
          "nayin": "白蜡金",
          "changsheng": "冠带",
          "xunkong": "申酉"
        },
        {
          "name": "月",
          "ganzhi": "戊寅",
          "gan_shishen": "比肩",
          "hidden": [
            {
              "gan": "甲",
              "qi": "本气",
              "shishen": "七杀"
            },
            {
              "gan": "丙",
              "qi": "中气",
              "shishen": "偏印"
            },
            {
              "gan": "戊",
              "qi": "余气",
              "shishen": "比肩"
            }
          ],
          "nayin": "城头土",
          "changsheng": "长生",
          "xunkong": "申酉"
        },
        {
          "name": "日",
          "ganzhi": "戊戌",
          "gan_shishen": "日主",
          "hidden": [
            {
              "gan": "戊",
              "qi": "本气",
              "shishen": "比肩"
            },
            {
              "gan": "辛",
              "qi": "中气",
              "shishen": "伤官"
            },
            {
              "gan": "丁",
              "qi": "余气",
              "shishen": "正印"
            }
          ],
          "nayin": "平地木",
          "changsheng": "墓",
          "xunkong": "辰巳"
        },
        {
          "name": "时",
          "ganzhi": "丙辰",
          "gan_shishen": "偏印",
          "hidden": [
            {
              "gan": "戊",
              "qi": "本气",
              "shishen": "比肩"
            },
            {
              "gan": "乙",
              "qi": "中气",
              "shishen": "正官"
            },
            {
              "gan": "癸",
              "qi": "余气",
              "shishen": "正财"
            }
          ],
          "nayin": "沙中土",
          "changsheng": "冠带",
          "xunkong": "子丑"
        }
      ],
      "wuxing_count": {
        "木": 1,
        "火": 1,
        "土": 5,
        "金": 1,
        "水": 0
      },
      "wuxing_hidden": {
        "木": 3,
        "火": 2,
        "土": 4,
        "金": 1,
        "水": 2
      },
      "siling": {
        "jie": "立春",
        "jie_time": "2000-02-04T20:40:24",
        "day_n": 6,
        "ruler": "丙火",
        "table": [
          {
            "name": "艮土",
            "days": 5
          },
          {
            "name": "丙火",
            "days": 5
          },
          {
            "name": "甲木",
            "days": 20
          }
        ]
      },
      "wangxiang": {
        "season": "春",
        "wang": "木",
        "states": {
          "木": "旺",
          "火": "相",
          "土": "死",
          "金": "囚",
          "水": "休"
        },
        "day": "死"
      },
      "shensha": [
        {
          "name": "驿马",
          "basis": "年支辰",
          "targets": "寅",
          "hits": [
            "月支寅"
          ]
        },
        {
          "name": "空亡",
          "basis": "日柱戊戌旬",
          "targets": "辰巳",
          "hits": [
            "年支辰",
            "时支辰"
          ]
        }
      ],
      "tiaohou": {
        "gan": "戊",
        "month_zhi": "寅",
        "month": "正月",
        "section": "论戊土 · 三春戊土",
        "passages": [
          {
            "line": 914,
            "kind": "季论",
            "text": "三春戊土，无丙照暖，戊土不生，无甲疏噼，戊土不灵，无癸滋润，万物不长。正二月先丙后甲，癸又次之。三月先甲后丙，癸又次之，因戊土司权故也。有甲、丙、癸，三者齐透，必主一品当朝，或二透一藏，亦登金榜，二藏一透，也可异途。"
          }
        ],
        "book": "《穷通宝鉴》",
        "url": "https://zh.wikisource.org/wiki/窮通寶鑑"
      },
      "dayun": [
        {
          "ganzhi": "己卯",
          "start": "2008-03-10",
          "start_age": [
            8,
            1
          ],
          "gan_shishen": "劫财",
          "zhi_shishen": "正官",
          "changsheng": "沐浴",
          "relations": [
            "大运支卯害年支辰",
            "大运支卯六合日支戌",
            "大运支卯害时支辰",
            "大运支卯与月支寅、时支辰三会木方"
          ]
        },
        {
          "ganzhi": "庚辰",
          "start": "2018-03-10",
          "start_age": [
            18,
            1
          ],
          "gan_shishen": "食神",
          "zhi_shishen": "比肩",
          "changsheng": "冠带",
          "relations": [
            "大运支辰与年支辰自刑",
            "大运支辰冲日支戌",
            "大运支辰与时支辰自刑"
          ]
        },
        {
          "ganzhi": "辛巳",
          "start": "2028-03-10",
          "start_age": [
            28,
            1
          ],
          "gan_shishen": "伤官",
          "zhi_shishen": "偏印",
          "changsheng": "临官",
          "relations": [
            "大运干辛合时干丙",
            "大运支巳无恩之刑月支寅",
            "大运支巳害月支寅"
          ]
        },
        {
          "ganzhi": "壬午",
          "start": "2038-03-10",
          "start_age": [
            38,
            1
          ],
          "gan_shishen": "偏财",
          "zhi_shishen": "正印",
          "changsheng": "帝旺",
          "relations": [
            "大运支午与月支寅、日支戌三合火局"
          ]
        },
        {
          "ganzhi": "癸未",
          "start": "2048-03-10",
          "start_age": [
            48,
            1
          ],
          "gan_shishen": "正财",
          "zhi_shishen": "劫财",
          "changsheng": "衰",
          "relations": [
            "大运干癸合月干戊",
            "大运干癸合日干戊",
            "大运支未恃势之刑日支戌"
          ]
        },
        {
          "ganzhi": "甲申",
          "start": "2058-03-10",
          "start_age": [
            58,
            1
          ],
          "gan_shishen": "七杀",
          "zhi_shishen": "食神",
          "changsheng": "病",
          "relations": [
            "大运支申冲月支寅",
            "大运支申无恩之刑月支寅"
          ]
        },
        {
          "ganzhi": "乙酉",
          "start": "2068-03-10",
          "start_age": [
            68,
            1
          ],
          "gan_shishen": "正官",
          "zhi_shishen": "伤官",
          "changsheng": "死",
          "relations": [
            "大运干乙合年干庚",
            "大运支酉六合年支辰",
            "大运支酉害日支戌",
            "大运支酉六合时支辰"
          ]
        },
        {
          "ganzhi": "丙戌",
          "start": "2078-03-10",
          "start_age": [
            78,
            1
          ],
          "gan_shishen": "偏印",
          "zhi_shishen": "比肩",
          "changsheng": "墓",
          "relations": [
            "大运支戌冲年支辰",
            "大运支戌冲时支辰"
          ]
        },
        {
          "ganzhi": "丁亥",
          "start": "2088-03-10",
          "start_age": [
            88,
            1
          ],
          "gan_shishen": "正印",
          "zhi_shishen": "偏财",
          "changsheng": "绝",
          "relations": [
            "大运支亥六合月支寅"
          ]
        },
        {
          "ganzhi": "戊子",
          "start": "2098-03-10",
          "start_age": [
            98,
            1
          ],
          "gan_shishen": "比肩",
          "zhi_shishen": "正财",
          "changsheng": "胎",
          "relations": []
        }
      ],
      "focus": {
        "year": 2026,
        "ganzhi": "丙午",
        "age": 26,
        "gan_shishen": "偏印",
        "changsheng": "帝旺",
        "relations": [
          "流年支午与月支寅、日支戌三合火局"
        ]
      },
      "mingua": {
        "year": 2000,
        "gender": "m",
        "raw": 9,
        "number": 9,
        "gua": "离",
        "group": "东四",
        "jigong": ""
      },
      "warnings": []
    },
    "qimen": {
      "ruleset": {
        "id": "mainline-cn-v1",
        "name": "时家转盘奇门（大陆默认）",
        "timezone_default": "Asia/Shanghai",
        "dun_type_rule": "冬至到芒种用阳遁，夏至到大雪用阴遁，按当前所处二十四节气（含中气）判定。",
        "yuan_rule": "按日干支所在六十甲子序列，每 5 日一元，循环上元/中元/下元。",
        "ju_rule": "按当前节气和三元，从固定定局表取局数。",
        "zhifu_zhishi_rule": "值符随时干落宫；值使从旬首地盘宫起逐时沿九宫数序移宫（阳顺阴逆，中五寄坤），二者分别移宫。",
        "center_hosting_rule": "中宫地盘干寄坤；天禽与中干随天芮转到天芮所落之宫。",
        "yima_rule": "hour_yima 取时支三合局驿马，day_yima 取日支三合局驿马，分别输出。"
      },
      "calendar": {
        "solar": {
          "ymd_hms": "2026-11-27 10:20:00",
          "timezone": "Asia/Shanghai"
        },
        "lunar": {
          "year": 2026,
          "month": 10,
          "day": 19,
          "month_text": "十",
          "day_text": "十九",
          "is_leap_month": false
        },
        "jieqi": {
          "active_jie": "小雪",
          "active_jie_started_at": "2026-11-22 15:23:21",
          "next_jie": "大雪",
          "next_jie_at": "2026-12-07 10:52:32"
        }
      },
      "ganzhi": {
        "year": "丙午",
        "month": "己亥",
        "day": "乙巳",
        "time": "辛巳",
        "day_xun_exact": "甲辰",
        "day_xunkong_exact": "寅卯",
        "time_xun": "甲戌",
        "time_xunkong": "申酉"
      },
      "chart": {
        "dun_type": "阴遁",
        "yuan": "下元",
        "ju_number": 2,
        "xunshou": "甲戌",
        "zhifu": {
          "star": "天蓬",
          "palace": 8
        },
        "zhishi": {
          "door": "休门",
          "palace": 3,
          "raw_palace": 3,
          "hours_from_xunshou": 7
        },
        "kongwang": [
          "申",
          "酉"
        ],
        "day_kongwang": [
          "寅",
          "卯"
        ],
        "center_hosting": {
          "hosted_star": "天禽",
          "center_stem": "丁",
          "earth_host_palace": 2,
          "sky_palace": 7,
          "follows_star": "天芮"
        },
        "palaces": [
          {
            "palace": 1,
            "trigram": "坎",
            "is_center": false,
            "earth_stem": "己",
            "sky_stem": "癸",
            "star": "天心",
            "door": "惊门",
            "god": "螣蛇"
          },
          {
            "palace": 2,
            "trigram": "坤",
            "is_center": false,
            "earth_stem": "戊",
            "sky_stem": "庚",
            "star": "天英",
            "door": "杜门",
            "god": "白虎"
          },
          {
            "palace": 3,
            "trigram": "震",
            "is_center": false,
            "earth_stem": "乙",
            "sky_stem": "辛",
            "star": "天任",
            "door": "休门",
            "god": "九天"
          },
          {
            "palace": 4,
            "trigram": "巽",
            "is_center": false,
            "earth_stem": "丙",
            "sky_stem": "乙",
            "star": "天冲",
            "door": "生门",
            "god": "九地"
          },
          {
            "palace": 5,
            "trigram": "中",
            "is_center": true,
            "earth_stem": "丁",
            "sky_stem": null,
            "star": null,
            "door": null,
            "god": null
          },
          {
            "palace": 6,
            "trigram": "乾",
            "is_center": false,
            "earth_stem": "癸",
            "sky_stem": "壬",
            "star": "天柱",
            "door": "死门",
            "god": "太阴"
          },
          {
            "palace": 7,
            "trigram": "兑",
            "is_center": false,
            "earth_stem": "壬",
            "sky_stem": "戊",
            "star": "天芮",
            "door": "景门",
            "god": "六合"
          },
          {
            "palace": 8,
            "trigram": "艮",
            "is_center": false,
            "earth_stem": "辛",
            "sky_stem": "己",
            "star": "天蓬",
            "door": "开门",
            "god": "值符"
          },
          {
            "palace": 9,
            "trigram": "离",
            "is_center": false,
            "earth_stem": "庚",
            "sky_stem": "丙",
            "star": "天辅",
            "door": "伤门",
            "god": "玄武"
          }
        ],
        "detected_patterns": [
          {
            "name": "门迫",
            "palace": 2,
            "detail": "杜门(木)克坤宫(土)",
            "nature": "凶"
          },
          {
            "name": "三奇配吉门",
            "palace": 4,
            "detail": "乙+生门",
            "nature": "吉"
          },
          {
            "name": "门受制",
            "palace": 4,
            "detail": "生门(土)受巽宫(木)克",
            "nature": "凶"
          },
          {
            "name": "门迫",
            "palace": 7,
            "detail": "景门(火)克兑宫(金)",
            "nature": "凶"
          }
        ]
      },
      "warnings": []
    },
    "ziwei": {
      "ruleset": {
        "id": "ziwei-sanhe-v1",
        "source": "references/calculation.md、references/sihua.md、references/stars.md",
        "year_rule": "以农历正月初一换年，年干支取农历年。",
        "late_zi_rule": "23:00 起视为次日子时，农历日期按次日计算（calculation.md 默认口径）",
        "leap_month_rule": {
          "id": "split_15",
          "source": "default",
          "description": "闰月十五日及以前按本月，十六日起按下月",
          "applied": false
        },
        "age_rule": "大限年龄为虚岁。"
      },
      "calendar": {
        "chart_solar_date": "2000-02-10",
        "day_rollover_applied": false,
        "lunar_year": 2000,
        "lunar_month": 1,
        "lunar_day": 6,
        "is_leap_month": false,
        "chart_month": 1,
        "lunar_text": "庚辰年正月初六",
        "year_ganzhi": "庚辰",
        "year_yinyang": "阳",
        "hour_branch": "辰时"
      },
      "chart": {
        "ming_gong": {
          "branch": "戌",
          "ganzhi": "丙戌"
        },
        "shen_gong": {
          "branch": "午",
          "palace": "财帛"
        },
        "wuxing_ju": {
          "name": "土五局",
          "number": 5
        },
        "ming_zhu": "禄存",
        "shen_zhu": "文昌",
        "decadal_direction": "顺行",
        "year_sihua": [
          {
            "type": "化禄",
            "star": "太阳",
            "branch": "辰",
            "palace": "迁移"
          },
          {
            "type": "化权",
            "star": "武曲",
            "branch": "卯",
            "palace": "交友"
          },
          {
            "type": "化科",
            "star": "太阴",
            "branch": "戌",
            "palace": "命宫"
          },
          {
            "type": "化忌",
            "star": "天同",
            "branch": "寅",
            "palace": "官禄"
          }
        ],
        "palaces": [
          {
            "name": "命宫",
            "ganzhi": "丙戌",
            "branch": "戌",
            "is_shen_gong": false,
            "major_stars": [
              {
                "name": "太阴",
                "brightness": "旺",
                "sihua": "化科"
              }
            ],
            "minor_stars": [
              {
                "name": "右弼",
                "sihua": null
              }
            ],
            "adjective_stars": [
              "天虚"
            ],
            "decadal": {
              "start_age": 5,
              "end_age": 14
            }
          },
          {
            "name": "兄弟",
            "ganzhi": "乙酉",
            "branch": "酉",
            "is_shen_gong": false,
            "major_stars": [
              {
                "name": "天府",
                "brightness": "旺",
                "sihua": null
              }
            ],
            "minor_stars": [
              {
                "name": "擎羊",
                "sihua": null
              }
            ],
            "adjective_stars": [
              "天刑"
            ],
            "decadal": {
              "start_age": 115,
              "end_age": 124
            }
          },
          {
            "name": "夫妻",
            "ganzhi": "甲申",
            "branch": "申",
            "is_shen_gong": false,
            "major_stars": [],
            "minor_stars": [
              {
                "name": "文曲",
                "sihua": null
              },
              {
                "name": "禄存",
                "sihua": null
              }
            ],
            "adjective_stars": [],
            "decadal": {
              "start_age": 105,
              "end_age": 114
            }
          },
          {
            "name": "子女",
            "ganzhi": "癸未",
            "branch": "未",
            "is_shen_gong": false,
            "major_stars": [
              {
                "name": "紫微",
                "brightness": "庙",
                "sihua": null
              },
              {
                "name": "破军",
                "brightness": "旺",
                "sihua": null
              }
            ],
            "minor_stars": [
              {
                "name": "天钺",
                "sihua": null
              },
              {
                "name": "陀罗",
                "sihua": null
              },
              {
                "name": "地空",
                "sihua": null
              }
            ],
            "adjective_stars": [],
            "decadal": {
              "start_age": 95,
              "end_age": 104
            }
          },
          {
            "name": "财帛",
            "ganzhi": "壬午",
            "branch": "午",
            "is_shen_gong": true,
            "major_stars": [
              {
                "name": "天机",
                "brightness": "庙",
                "sihua": null
              }
            ],
            "minor_stars": [
              {
                "name": "文昌",
                "sihua": null
              },
              {
                "name": "火星",
                "sihua": null
              }
            ],
            "adjective_stars": [],
            "decadal": {
              "start_age": 85,
              "end_age": 94
            }
          },
          {
            "name": "疾厄",
            "ganzhi": "辛巳",
            "branch": "巳",
            "is_shen_gong": false,
            "major_stars": [],
            "minor_stars": [],
            "adjective_stars": [
              "天喜"
            ],
            "decadal": {
              "start_age": 75,
              "end_age": 84
            }
          },
          {
            "name": "迁移",
            "ganzhi": "庚辰",
            "branch": "辰",
            "is_shen_gong": false,
            "major_stars": [
              {
                "name": "太阳",
                "brightness": "旺",
                "sihua": "化禄"
              }
            ],
            "minor_stars": [
              {
                "name": "左辅",
                "sihua": null
              }
            ],
            "adjective_stars": [],
            "decadal": {
              "start_age": 65,
              "end_age": 74
            }
          },
          {
            "name": "交友",
            "ganzhi": "己卯",
            "branch": "卯",
            "is_shen_gong": false,
            "major_stars": [
              {
                "name": "武曲",
                "brightness": "利",
                "sihua": "化权"
              },
              {
                "name": "七杀",
                "brightness": "旺",
                "sihua": null
              }
            ],
            "minor_stars": [
              {
                "name": "地劫",
                "sihua": null
              }
            ],
            "adjective_stars": [],
            "decadal": {
              "start_age": 55,
              "end_age": 64
            }
          },
          {
            "name": "官禄",
            "ganzhi": "戊寅",
            "branch": "寅",
            "is_shen_gong": false,
            "major_stars": [
              {
                "name": "天同",
                "brightness": "利",
                "sihua": "化忌"
              },
              {
                "name": "天梁",
                "brightness": "庙",
                "sihua": null
              }
            ],
            "minor_stars": [
              {
                "name": "铃星",
                "sihua": null
              },
              {
                "name": "天马",
                "sihua": null
              }
            ],
            "adjective_stars": [
              "天哭"
            ],
            "decadal": {
              "start_age": 45,
              "end_age": 54
            }
          },
          {
            "name": "田宅",
            "ganzhi": "己丑",
            "branch": "丑",
            "is_shen_gong": false,
            "major_stars": [
              {
                "name": "天相",
                "brightness": "庙",
                "sihua": null
              }
            ],
            "minor_stars": [
              {
                "name": "天魁",
                "sihua": null
              }
            ],
            "adjective_stars": [
              "天姚"
            ],
            "decadal": {
              "start_age": 35,
              "end_age": 44
            }
          },
          {
            "name": "福德",
            "ganzhi": "戊子",
            "branch": "子",
            "is_shen_gong": false,
            "major_stars": [
              {
                "name": "巨门",
                "brightness": "旺",
                "sihua": null
              }
            ],
            "minor_stars": [],
            "adjective_stars": [],
            "decadal": {
              "start_age": 25,
              "end_age": 34
            }
          },
          {
            "name": "父母",
            "ganzhi": "丁亥",
            "branch": "亥",
            "is_shen_gong": false,
            "major_stars": [
              {
                "name": "廉贞",
                "brightness": "落陷",
                "sihua": null
              },
              {
                "name": "贪狼",
                "brightness": "落陷",
                "sihua": null
              }
            ],
            "minor_stars": [],
            "adjective_stars": [
              "红鸾"
            ],
            "decadal": {
              "start_age": 15,
              "end_age": 24
            }
          }
        ],
        "self_check": {
          "major_star_count": 14,
          "ziwei_branch": "未",
          "ziwei_partner": "破军",
          "passed": true
        }
      },
      "horoscope": {
        "query_lunar_year": 2026,
        "nominal_age": 27,
        "yearly": {
          "ganzhi": "丙午",
          "ming_branch": "午",
          "ming_on_natal_palace": "财帛",
          "palaces": [
            {
              "name": "命宫",
              "branch": "午",
              "natal_palace": "财帛"
            },
            {
              "name": "兄弟",
              "branch": "巳",
              "natal_palace": "疾厄"
            },
            {
              "name": "夫妻",
              "branch": "辰",
              "natal_palace": "迁移"
            },
            {
              "name": "子女",
              "branch": "卯",
              "natal_palace": "交友"
            },
            {
              "name": "财帛",
              "branch": "寅",
              "natal_palace": "官禄"
            },
            {
              "name": "疾厄",
              "branch": "丑",
              "natal_palace": "田宅"
            },
            {
              "name": "迁移",
              "branch": "子",
              "natal_palace": "福德"
            },
            {
              "name": "交友",
              "branch": "亥",
              "natal_palace": "父母"
            },
            {
              "name": "官禄",
              "branch": "戌",
              "natal_palace": "命宫"
            },
            {
              "name": "田宅",
              "branch": "酉",
              "natal_palace": "兄弟"
            },
            {
              "name": "福德",
              "branch": "申",
              "natal_palace": "夫妻"
            },
            {
              "name": "父母",
              "branch": "未",
              "natal_palace": "子女"
            }
          ],
          "sihua": [
            {
              "type": "化禄",
              "star": "天同",
              "branch": "寅",
              "palace": "官禄"
            },
            {
              "type": "化权",
              "star": "天机",
              "branch": "午",
              "palace": "财帛"
            },
            {
              "type": "化科",
              "star": "文昌",
              "branch": "午",
              "palace": "财帛"
            },
            {
              "type": "化忌",
              "star": "廉贞",
              "branch": "亥",
              "palace": "父母"
            }
          ]
        },
        "decadal": {
          "branch": "子",
          "ganzhi": "戊子",
          "natal_palace": "福德",
          "start_age": 25,
          "end_age": 34,
          "sihua": [
            {
              "type": "化禄",
              "star": "贪狼",
              "branch": "亥",
              "palace": "父母"
            },
            {
              "type": "化权",
              "star": "太阴",
              "branch": "戌",
              "palace": "命宫"
            },
            {
              "type": "化科",
              "star": "右弼",
              "branch": "戌",
              "palace": "命宫"
            },
            {
              "type": "化忌",
              "star": "天机",
              "branch": "午",
              "palace": "财帛"
            }
          ]
        }
      },
      "warnings": []
    },
    "tarot": {
      "seed": 436625,
      "spread": "three",
      "spread_name": "三牌阵",
      "question": "这段关系明年是否适合结婚，现住所需不需要调整",
      "time_factor": "morning",
      "cards": [
        {
          "position": "过去",
          "card": "愚者",
          "orientation": "逆位",
          "is_major": true
        },
        {
          "position": "现在",
          "card": "星币七",
          "orientation": "正位",
          "is_major": false
        },
        {
          "position": "未来",
          "card": "宝剑七",
          "orientation": "逆位",
          "is_major": false
        }
      ]
    },
    "liuyao": {
      "method": "三枚铜钱（种子可复现）",
      "seed": 462454,
      "lines": [
        8,
        9,
        7,
        9,
        8,
        7
      ],
      "cast_at": "2026-11-27T10:20:00+08:00",
      "chart": {
        "four_pillars": {
          "year": "丙午",
          "month": "己亥",
          "day": "乙巳",
          "hour": "辛巳"
        },
        "month_branch": "亥",
        "day_pillar": "乙巳",
        "xunkong": [
          "寅",
          "卯"
        ],
        "palace": {
          "gua": "离",
          "element": "火",
          "type": "二世",
          "shi_position": 2,
          "ying_position": 5
        },
        "moving_lines": [
          2,
          4
        ],
        "primary": {
          "bits": "011101",
          "name": "火风鼎",
          "upper_trigram": "离",
          "lower_trigram": "巽",
          "lines": [
            {
              "position": 1,
              "value": 8,
              "yin_yang": "yin",
              "changing": false,
              "changing_label": null,
              "najia": "辛丑",
              "heavenly_stem": "辛",
              "earthly_branch": "丑",
              "element": "土",
              "relative": "子孙",
              "spirit": "青龙",
              "shi_ying": null,
              "hidden_spirit": {
                "relative": "父母",
                "najia": "己卯",
                "element": "木"
              }
            },
            {
              "position": 2,
              "value": 9,
              "yin_yang": "yang",
              "changing": true,
              "changing_label": "老阳",
              "najia": "辛亥",
              "heavenly_stem": "辛",
              "earthly_branch": "亥",
              "element": "水",
              "relative": "官鬼",
              "spirit": "朱雀",
              "shi_ying": "世",
              "hidden_spirit": null
            },
            {
              "position": 3,
              "value": 7,
              "yin_yang": "yang",
              "changing": false,
              "changing_label": null,
              "najia": "辛酉",
              "heavenly_stem": "辛",
              "earthly_branch": "酉",
              "element": "金",
              "relative": "妻财",
              "spirit": "勾陈",
              "shi_ying": null,
              "hidden_spirit": null
            },
            {
              "position": 4,
              "value": 9,
              "yin_yang": "yang",
              "changing": true,
              "changing_label": "老阳",
              "najia": "己酉",
              "heavenly_stem": "己",
              "earthly_branch": "酉",
              "element": "金",
              "relative": "妻财",
              "spirit": "螣蛇",
              "shi_ying": null,
              "hidden_spirit": null
            },
            {
              "position": 5,
              "value": 8,
              "yin_yang": "yin",
              "changing": false,
              "changing_label": null,
              "najia": "己未",
              "heavenly_stem": "己",
              "earthly_branch": "未",
              "element": "土",
              "relative": "子孙",
              "spirit": "白虎",
              "shi_ying": "应",
              "hidden_spirit": null
            },
            {
              "position": 6,
              "value": 7,
              "yin_yang": "yang",
              "changing": false,
              "changing_label": null,
              "najia": "己巳",
              "heavenly_stem": "己",
              "earthly_branch": "巳",
              "element": "火",
              "relative": "兄弟",
              "spirit": "玄武",
              "shi_ying": null,
              "hidden_spirit": null
            }
          ]
        },
        "changed": {
          "bits": "001001",
          "name": "艮为山",
          "upper_trigram": "艮",
          "lower_trigram": "艮",
          "lines": [
            {
              "position": 1,
              "value": 8,
              "yin_yang": "yin",
              "changing": false,
              "changing_label": null,
              "najia": "丙辰",
              "heavenly_stem": "丙",
              "earthly_branch": "辰",
              "element": "土",
              "relative": "子孙",
              "spirit": "青龙",
              "shi_ying": null,
              "hidden_spirit": null
            },
            {
              "position": 2,
              "value": 8,
              "yin_yang": "yin",
              "changing": false,
              "changing_label": null,
              "najia": "丙午",
              "heavenly_stem": "丙",
              "earthly_branch": "午",
              "element": "火",
              "relative": "兄弟",
              "spirit": "朱雀",
              "shi_ying": null,
              "hidden_spirit": null
            },
            {
              "position": 3,
              "value": 7,
              "yin_yang": "yang",
              "changing": false,
              "changing_label": null,
              "najia": "丙申",
              "heavenly_stem": "丙",
              "earthly_branch": "申",
              "element": "金",
              "relative": "妻财",
              "spirit": "勾陈",
              "shi_ying": "应",
              "hidden_spirit": null
            },
            {
              "position": 4,
              "value": 8,
              "yin_yang": "yin",
              "changing": false,
              "changing_label": null,
              "najia": "丙戌",
              "heavenly_stem": "丙",
              "earthly_branch": "戌",
              "element": "土",
              "relative": "子孙",
              "spirit": "螣蛇",
              "shi_ying": null,
              "hidden_spirit": null
            },
            {
              "position": 5,
              "value": 8,
              "yin_yang": "yin",
              "changing": false,
              "changing_label": null,
              "najia": "丙子",
              "heavenly_stem": "丙",
              "earthly_branch": "子",
              "element": "水",
              "relative": "官鬼",
              "spirit": "白虎",
              "shi_ying": null,
              "hidden_spirit": null
            },
            {
              "position": 6,
              "value": 7,
              "yin_yang": "yang",
              "changing": false,
              "changing_label": null,
              "najia": "丙寅",
              "heavenly_stem": "丙",
              "earthly_branch": "寅",
              "element": "木",
              "relative": "父母",
              "spirit": "玄武",
              "shi_ying": "世",
              "hidden_spirit": null
            }
          ]
        },
        "warnings": []
      },
      "source": "liuyao-chart 0.1.0（Apache-2.0，规则改编自 yaomancy/liuyao-engine）"
    },
    "feixing": {
      "chart": {
        "yun": 8,
        "sit": "子",
        "facing": "午",
        "sit_palace": "坎",
        "face_palace": "离",
        "tigua": false,
        "yunpan": {
          "中": 8,
          "乾": 9,
          "兑": 1,
          "艮": 2,
          "离": 3,
          "坎": 4,
          "坤": 5,
          "震": 6,
          "巽": 7
        },
        "shan": {
          "中": 4,
          "乾": 5,
          "兑": 6,
          "艮": 7,
          "离": 8,
          "坎": 9,
          "坤": 1,
          "震": 2,
          "巽": 3
        },
        "xiang": {
          "中": 3,
          "乾": 2,
          "兑": 1,
          "艮": 9,
          "离": 8,
          "坎": 7,
          "坤": 6,
          "震": 5,
          "巽": 4
        },
        "shan_entry": {
          "n": 4,
          "by": "巽",
          "forward": true,
          "center": 4,
          "replaced": false
        },
        "xiang_entry": {
          "n": 3,
          "by": "卯",
          "forward": false,
          "center": 3,
          "replaced": false
        },
        "patterns": [
          "双星到向（当令山向二星同到向首）"
        ]
      },
      "facing_deg": 187.0,
      "annual_center": 1,
      "month_center": null
    },
    "yinyuan": {
      "mode": "zodiac-only",
      "source": "yinyuan-skills/references/zodiac-compatibility.md",
      "subject": {
        "date": "2000-02-10",
        "branch": "辰",
        "zodiac": "龙",
        "lunar_year_text": "二〇〇〇年正月初六",
        "approximate": false
      },
      "partner": {
        "date": "1996-08-20",
        "branch": "子",
        "zodiac": "鼠",
        "lunar_year_text": "一九九六年七月初七",
        "approximate": false
      },
      "relation": {
        "label": "合",
        "subtype": "三合",
        "score": 85,
        "cell": "合"
      },
      "notes": [
        {
          "pair": "鼠 + 龙",
          "text": "鼠的精细配上龙的格局，小处大处都能打配合。"
        }
      ],
      "disclaimer": "生肖配对是八字合婚的简化层，只看出生年份；不代表关系结论。紫微夫妻宫、八字合婚需另跑对应引擎与 references。"
    }
  }
}

请按上述要求输出解读。