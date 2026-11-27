/* 六爻：本卦 / 变卦线绘。
   爻自下而上：第 1 位是初爻。primary.bits 形如 "011101"，索引 0 即初爻。
   六神在左、六亲纳甲在右，都画进同一张 SVG，保证与爻位严格对齐。 */

import { esc } from '../dom.js';
import { artSection, dataTable, mount } from './common.js';

const ROW_TOP = 184;
const ROW_STEP = 29;
const HEX_LEFT = 38;
const HEX_WIDTH = 124;
const YIN_GAP = 14;
const VIEW_W = 240;

const rowY = (index) => ROW_TOP - index * ROW_STEP;

function yinYangOf(line) {
  if (line.yin_yang) return line.yin_yang === 'yang' ? 1 : 0;
  return Number(line.value) % 2 === 1 ? 1 : 0;
}

function lineMarkup(line, index) {
  const y = rowY(index);
  const changing = Boolean(line.changing) || Number(line.value) === 6 || Number(line.value) === 9;
  const color = changing ? 'var(--seal)' : 'var(--ink)';
  const thickness = changing ? 8 : 7;
  const parts = [];

  if (yinYangOf(line) === 1) {
    parts.push(`<line x1="${HEX_LEFT}" y1="${y}" x2="${HEX_LEFT + HEX_WIDTH}" y2="${y}" stroke="${color}" stroke-width="${thickness}" stroke-linecap="square"/>`);
  } else {
    const half = (HEX_WIDTH - YIN_GAP) / 2;
    parts.push(`<line x1="${HEX_LEFT}" y1="${y}" x2="${HEX_LEFT + half}" y2="${y}" stroke="${color}" stroke-width="${thickness}" stroke-linecap="square"/>`);
    parts.push(`<line x1="${HEX_LEFT + half + YIN_GAP}" y1="${y}" x2="${HEX_LEFT + HEX_WIDTH}" y2="${y}" stroke="${color}" stroke-width="${thickness}" stroke-linecap="square"/>`);
  }

  if (changing) {
    const cx = HEX_LEFT + HEX_WIDTH + 10;
    if (Number(line.value) === 9) {
      parts.push(`<circle cx="${cx}" cy="${y}" r="3.6" fill="none" stroke="var(--seal)" stroke-width="1.2"/>`);
    } else {
      parts.push(`<path d="M ${cx - 3.4} ${y - 3.4} L ${cx + 3.4} ${y + 3.4} M ${cx + 3.4} ${y - 3.4} L ${cx - 3.4} ${y + 3.4}" stroke="var(--seal)" stroke-width="1.2" fill="none"/>`);
    }
  }

  return parts.join('');
}

function gutterMarkup(line, index) {
  const y = rowY(index);
  const parts = [];

  if (line.spirit) {
    parts.push(`<text x="10" y="${y}" text-anchor="middle" dominant-baseline="middle" font-size="10" fill="var(--muted)">${esc(line.spirit)}</text>`);
  }
  if (line.shi_ying) {
    parts.push(`<text x="28" y="${y}" text-anchor="middle" dominant-baseline="middle" font-size="10.5" fill="var(--seal-deep)">${esc(line.shi_ying)}</text>`);
  }
  if (line.relative) {
    parts.push(`<text x="180" y="${y - 6}" dominant-baseline="middle" font-size="11" fill="var(--ink-2)">${esc(line.relative)}</text>`);
  }
  if (line.najia) {
    parts.push(`<text x="180" y="${y + 8}" dominant-baseline="middle" font-size="10" fill="var(--muted)">${esc(line.najia)}</text>`);
  }
  return parts.join('');
}

function primarySvg(hex) {
  const lines = hex.lines || [];
  const body = lines.map((line, index) => lineMarkup(line, index)).join('');
  const gutters = lines.map((line, index) => gutterMarkup(line, index)).join('');
  return `<svg class="hex-svg" viewBox="0 0 ${VIEW_W} 210" role="img" aria-label="${esc(hex.name || '本卦')}">
    <line x1="${HEX_LEFT}" y1="18" x2="${HEX_LEFT}" y2="196" stroke="var(--line)" stroke-width="0.5"/>
    <line x1="${HEX_LEFT + HEX_WIDTH + 8}" y1="18" x2="${HEX_LEFT + HEX_WIDTH + 8}" y2="196" stroke="var(--line)" stroke-width="0.5"/>
    ${gutters}${body}
  </svg>`;
}

function changedSvg(hex) {
  if (!hex || !hex.bits) return '';
  const bits = String(hex.bits);
  const left = Math.round((VIEW_W - HEX_WIDTH) / 2);
  const width = HEX_WIDTH;
  const parts = [];

  for (let index = 0; index < 6; index++) {
    const y = rowY(index);
    const bit = Number(bits.charAt(index));
    const pieces = [];
    if (bit === 1) {
      pieces.push(`<line x1="${left}" y1="${y}" x2="${left + width}" y2="${y}" stroke="var(--ink)" stroke-width="7" stroke-linecap="square"/>`);
    } else {
      const half = (width - YIN_GAP) / 2;
      pieces.push(`<line x1="${left}" y1="${y}" x2="${left + half}" y2="${y}" stroke="var(--ink)" stroke-width="7" stroke-linecap="square"/>`);
      pieces.push(`<line x1="${left + half + YIN_GAP}" y1="${y}" x2="${left + width}" y2="${y}" stroke="var(--ink)" stroke-width="7" stroke-linecap="square"/>`);
    }
    parts.push(pieces.join(''));
  }

  return `<svg class="hex-svg" viewBox="0 0 ${VIEW_W} 210" role="img" aria-label="${esc(hex.name || '变卦')}">
    ${parts.join('')}
  </svg>`;
}

export function render(data) {
  const chart = (data && data.chart) || {};
  const primary = chart.primary || {};
  const changed = chart.changed || {};
  const palace = chart.palace || {};
  const moving = chart.moving_lines || [];

  const noteBits = [];
  if (chart.month_branch) noteBits.push('月建 ' + chart.month_branch);
  if (chart.day_pillar) noteBits.push('日辰 ' + chart.day_pillar);
  if ((chart.xunkong || []).length) noteBits.push('旬空 ' + chart.xunkong.join(''));
  if (data.method) noteBits.push(data.method);

  const movingText = moving.length ? '动爻 ' + moving.join('、') + ' 位' : '静卦';

  const figure = `<div class="hex-pair">
    <div class="hex-side">
      ${primarySvg(primary)}
      <div class="hex-caption">
        <span class="hex-name">${esc(primary.name || '')}</span>
        <span class="hex-meta">本卦</span>
      </div>
    </div>
    <div class="hex-arrow" aria-hidden="true">之</div>
    <div class="hex-side">
      ${changedSvg(changed)}
      <div class="hex-caption">
        <span class="hex-name">${esc(changed.name || '—')}</span>
        <span class="hex-meta">变卦</span>
      </div>
    </div>
  </div>`;

  const summary = [
    palace.gua ? palace.gua + '宫' + (palace.element ? '（' + palace.element + '）' : '') : '',
    palace.type || '',
    palace.shi_position ? '世在' + palace.shi_position + '爻' : '',
    palace.ying_position ? '应在' + palace.ying_position + '爻' : '',
    movingText
  ].filter(Boolean).join(' · ');

  const rows = (primary.lines || []).map((line) => {
    const change = (changed.lines || []).find((item) => Number(item.position) === Number(line.position));
    return [
      line.position + ' 爻',
      line.spirit || '',
      line.relative || '',
      line.najia || '',
      (yinYangOf(line) === 1 ? '阳' : '阴') + '（' + (line.value || '') + '）',
      line.shi_ying || '',
      change ? change.najia || '' : '',
      line.changing_label || (line.changing ? '动' : '')
    ];
  });

  return mount(
    artSection({
      title: '卦象',
      note: noteBits.join(' · '),
      fig: `${figure}<p class="fx-note" style="margin-top:10px">${esc(summary || '—')}</p>`,
      table: dataTable(['爻位', '六神', '六亲', '纳甲', '爻', '世应', '变爻', '动'], rows)
    })
  );
}
