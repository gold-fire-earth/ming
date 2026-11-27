/* 七术共用的绘图与排版工具。 */

import { esc, html } from '../dom.js';

export const LUOSHU_ORDER = [4, 9, 2, 3, 5, 7, 8, 1, 6];

export const PALACE_TRIGRAM = {
  1: '坎',
  2: '坤',
  3: '震',
  4: '巽',
  5: '中',
  6: '乾',
  7: '兑',
  8: '艮',
  9: '离'
};

/** 八卦三爻，自下而上。 */
export const TRIGRAM_BITS = {
  乾: [1, 1, 1],
  兑: [1, 1, 0],
  离: [1, 0, 1],
  震: [1, 0, 0],
  巽: [0, 1, 1],
  坎: [0, 1, 0],
  艮: [0, 0, 1],
  坤: [0, 0, 0]
};

export function trigramMarkup(name, x, y, width, height, attrs = '') {
  const bits = TRIGRAM_BITS[name];
  if (!bits) return '';
  const step = height / 3;
  const half = width * 0.4;
  const gap = width * 0.2;
  const parts = [];
  for (let row = 0; row < 3; row++) {
    const bit = bits[2 - row];
    const cy = y + row * step + step / 2;
    if (bit) {
      parts.push(`<line x1="${x}" y1="${cy}" x2="${x + width}" y2="${cy}" ${attrs}/>`);
    } else {
      parts.push(`<line x1="${x}" y1="${cy}" x2="${x + half}" y2="${cy}" ${attrs}/>`);
      parts.push(`<line x1="${x + half + gap}" y1="${cy}" x2="${x + width}" y2="${cy}" ${attrs}/>`);
    }
  }
  return parts.join('');
}

export function dataTable(headers, rows) {
  const head = headers.map((cell) => `<th>${esc(cell)}</th>`).join('');
  const body = rows
    .map((row) => '<tr>' + row.map((cell) => `<td>${esc(cell)}</td>`).join('') + '</tr>')
    .join('');
  return `<table class="data-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

export function artSection({ title, note = '', fig = '', table = '' }) {
  const head = `<div class="art-head"><h3>${esc(title)}</h3>${note ? `<span class="art-note">${esc(note)}</span>` : ''}</div>`;
  const figure = fig ? `<div class="art-fig">${fig}</div>` : '';
  const data = table
    ? `<details class="art-data"><summary>数据表</summary><div class="table-wrap">${table}</div></details>`
    : '';
  return `<section class="art">${head}${figure}${data}</section>`;
}

export function mount(...sections) {
  const fragment = `<div class="art-stack">${sections.filter(Boolean).join('')}</div>`;
  return html(fragment);
}

export function listOfTags(items) {
  if (!items || !items.length) return '';
  return `<div class="tags">${items.map((item) => `<span>${esc(item)}</span>`).join('')}</div>`;
}

export function plainNote(text) {
  return text ? `<p class="subtle">${esc(text)}</p>` : '';
}
