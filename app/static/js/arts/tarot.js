/* 塔罗：无图片素材，牌面全部自绘。
   牌序与花色来自 tarot-data.js（与 draw.py 的 78 张名单一致）；
   逆位只旋转牌心图案，牌框与牌名保持正向。 */

import { esc } from '../dom.js';
import { artSection, dataTable, mount } from './common.js';
import { SUIT_ELEMENT, tarotMeta } from '../tarot-data.js';

const SUIT_SHORT = { 权杖: '杖', 圣杯: '杯', 宝剑: '剑', 星币: '币' };

const GLYPH = {
  权杖: `
    <path d="M80 92 L86 104 V150 H74 V104 Z" fill="none" stroke="var(--ink)" stroke-width="1.3"/>
    <path d="M80 84 L88 96 L80 108 L72 96 Z" fill="var(--gold)" stroke="var(--gold)" stroke-width="1"/>
    <line x1="68" y1="150" x2="92" y2="150" stroke="var(--ink)" stroke-width="1.3"/>`,
  圣杯: `
    <path d="M62 100 H98 V110 A18 18 0 0 1 62 110 Z" fill="none" stroke="var(--ink)" stroke-width="1.3"/>
    <line x1="80" y1="128" x2="80" y2="148" stroke="var(--ink)" stroke-width="1.3"/>
    <line x1="68" y1="148" x2="92" y2="148" stroke="var(--ink)" stroke-width="1.3"/>
    <line x1="66" y1="104" x2="94" y2="104" stroke="var(--gold)" stroke-width="1"/>`,
  宝剑: `
    <path d="M80 84 L87 104 V134 H73 V104 Z" fill="none" stroke="var(--ink)" stroke-width="1.3"/>
    <line x1="66" y1="134" x2="94" y2="134" stroke="var(--ink)" stroke-width="1.3"/>
    <line x1="80" y1="134" x2="80" y2="152" stroke="var(--ink)" stroke-width="1.3"/>
    <line x1="80" y1="86" x2="80" y2="130" stroke="var(--gold)" stroke-width="1"/>`,
  星币: `
    <circle cx="80" cy="120" r="22" fill="none" stroke="var(--ink)" stroke-width="1.3"/>
    <circle cx="80" cy="120" r="13" fill="none" stroke="var(--gold)" stroke-width="1"/>
    <line x1="80" y1="98" x2="80" y2="142" stroke="var(--ink)" stroke-width="0.8"/>
    <line x1="58" y1="120" x2="102" y2="120" stroke="var(--ink)" stroke-width="0.8"/>`
};

function majorGlyph() {
  const spokes = [];
  for (let i = 0; i < 12; i++) {
    const long = i % 3 === 0;
    const r1 = 10;
    const r2 = long ? 34 : 25;
    const angle = (i * 30 * Math.PI) / 180;
    spokes.push(
      `<line x1="${(80 + r1 * Math.cos(angle)).toFixed(1)}" y1="${(120 + r1 * Math.sin(angle)).toFixed(1)}" x2="${(80 + r2 * Math.cos(angle)).toFixed(1)}" y2="${(120 + r2 * Math.sin(angle)).toFixed(1)}" stroke="var(--gold)" stroke-width="1"/>`
    );
  }
  return `<circle cx="80" cy="120" r="10" fill="none" stroke="var(--ink)" stroke-width="1.2"/>${spokes.join('')}`;
}

function cardFace(card) {
  const meta = tarotMeta(card.card);
  const reversed = card.orientation === '逆位';
  const major = Boolean(card.is_major) || (meta && meta.major);
  const suit = meta ? meta.suit : null;
  const glyph = major ? majorGlyph() : GLYPH[suit] || GLYPH['星币'];
  const numeral = meta ? meta.numeral : '';
  const short = suit ? SUIT_SHORT[suit] : '';

  const art = `<g transform="rotate(${reversed ? 180 : 0} 80 120)">${glyph}</g>`;

  const seal = reversed
    ? `<g><rect x="126" y="14" width="14" height="14" fill="none" stroke="var(--seal)" stroke-width="1"/>
       <text x="133" y="22" text-anchor="middle" dominant-baseline="middle" font-size="8.5" fill="var(--seal-deep)">逆</text></g>`
    : '';

  return `<svg class="tarot-face" viewBox="0 0 160 272" role="img" aria-label="${esc(card.card)} ${esc(card.orientation || '')}">
    <rect x="0.6" y="0.6" width="158.8" height="270.8" fill="var(--paper-raised)" stroke="var(--ink)" stroke-opacity="0.32" stroke-width="1.2"/>
    <rect x="9" y="9" width="142" height="254" fill="none" stroke="var(--line)" stroke-width="0.8"/>
    <path d="M9 22 V9 H22 M138 9 H151 V22 M151 250 V263 H138 M22 263 H9 V250" fill="none" stroke="var(--gold)" stroke-width="1"/>
    <text x="80" y="27" text-anchor="middle" dominant-baseline="middle" font-size="10" fill="var(--muted)" font-family="var(--font-mono)">${esc(numeral)}</text>
    ${short ? `<text x="23" y="27" text-anchor="middle" dominant-baseline="middle" font-size="10" fill="var(--muted)">${short}</text>` : ''}
    ${art}
    <line x1="26" y1="206" x2="134" y2="206" stroke="var(--line)" stroke-width="0.8"/>
    <text x="80" y="232" text-anchor="middle" dominant-baseline="middle" font-size="13.5" fill="var(--ink)" font-family="var(--font-serif)">${esc(card.card)}</text>
    ${seal}
  </svg>`;
}

export function render(data) {
  const cards = (data && data.cards) || [];

  const spread = `<div class="tarot-spread" data-spread="${esc(data.spread || 'three')}">
    ${cards.map((card) => `<figure class="tarot-card">
      <figcaption class="tarot-pos">${esc(card.position || '')}</figcaption>
      ${cardFace(card)}
    </figure>`).join('')}
  </div>`;

  const noteBits = [];
  if (data.spread_name) noteBits.push(data.spread_name);
  if (data.time_factor) {
    const label = { morning: '晨', afternoon: '昼', night: '夜' }[data.time_factor] || data.time_factor;
    noteBits.push(label + '时权重');
  }
  if (data.seed !== undefined && data.seed !== null) noteBits.push('种子 ' + String(data.seed).slice(0, 8));

  return mount(
    artSection({
      title: '牌阵',
      note: noteBits.join(' · '),
      fig: spread,
      table: dataTable(
        ['牌位', '牌名', '正逆', '花色', '元素', '序号'],
        cards.map((card) => {
          const meta = tarotMeta(card.card);
          const suit = meta ? meta.suit : '';
          return [
            card.position || '',
            card.card || '',
            card.orientation || '',
            suit || '大阿卡纳',
            suit ? SUIT_ELEMENT[suit] : '',
            meta ? meta.numeral : ''
          ];
        })
      )
    })
  );
}
