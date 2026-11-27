/* 78 张牌的名字与序号。
   名单与 tarot-skill/scripts/draw.py 的 MAJORS + SUITS × RANKS 完全一致：
   大阿卡纳 0–21（愚者为 0），小阿卡纳按 权杖 / 圣杯 / 宝剑 / 星币 各 14 张，22–77。 */

export const SUITS = ['权杖', '圣杯', '宝剑', '星币'];

export const RANKS = ['Ace', '二', '三', '四', '五', '六', '七', '八', '九', '十', '侍从', '骑士', '皇后', '国王'];

export const SUIT_ELEMENT = { 权杖: '火', 圣杯: '水', 宝剑: '风', 星币: '土' };

const MAJORS = (
  '愚者 魔术师 女祭司 女皇 皇帝 教皇 恋人 战车 力量 隐士 命运之轮 正义 ' +
  '倒吊人 死神 节制 恶魔 高塔 星星 月亮 太阳 审判 世界'
).split(' ');

const ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X',
  'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'];

const INDEX = new Map();

MAJORS.forEach((name, i) => {
  INDEX.set(name, { index: i, major: true, suit: null, rank: null, numeral: ROMAN[i] });
});

let counter = 22;
SUITS.forEach((suit) => {
  RANKS.forEach((rank) => {
    INDEX.set(suit + rank, {
      index: counter,
      major: false,
      suit,
      rank,
      numeral: rank === 'Ace' ? 'A' : String(RANKS.indexOf(rank))
    });
    counter += 1;
  });
});

export function tarotMeta(name) {
  return INDEX.get(name) || null;
}

export function suitOf(name) {
  const meta = INDEX.get(name);
  if (meta) return meta.suit;
  const prefix = SUITS.find((suit) => String(name).startsWith(suit));
  return prefix || null;
}
