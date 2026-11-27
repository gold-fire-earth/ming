/* 飞星：玄空九宫数字盘。与奇门分开渲染——奇门每宫有八神/九星/八门/天地盘干，
   飞星只有山、向、运三个数字，强行合体会长出一堆条件分支。 */

import { esc } from '../dom.js';
import { artSection, dataTable, mount, PALACE_TRIGRAM } from './common.js';

const DIRS = ['巽', '离', '坤', '震', '中', '兑', '艮', '坎', '乾'];

const PALACE_OF_DIR = { 坎: 1, 坤: 2, 震: 3, 巽: 4, 中: 5, 乾: 6, 兑: 7, 艮: 8, 离: 9 };

function flightText(entry, label) {
  if (!entry) return '';
  const forward = entry.forward ? '顺飞' : '逆飞';
  return `${label}入中 ${entry.n}（${entry.by}起 · ${forward}）`;
}

export function render(data) {
  const chart = (data && data.chart) || {};
  const yunpan = chart.yunpan || {};
  const shan = chart.shan || {};
  const xiang = chart.xiang || {};

  const sitPalace = chart.sit_palace;
  const facePalace = chart.face_palace;
  const currentYun = Number(chart.yun);
  const facingDegree = data.facing_deg;

  const cells = DIRS.map((dir) => {
    const marks = [];
    if (dir === sitPalace) marks.push('is-sit');
    if (dir === facePalace) marks.push('is-face');
    const tag = dir === sitPalace ? '坐' : dir === facePalace ? '向' : '';
    const current = Number(yunpan[dir]) === currentYun;
    const palace = PALACE_OF_DIR[dir];
    const trigram = PALACE_TRIGRAM[palace] && PALACE_TRIGRAM[palace] !== '中'
      ? PALACE_TRIGRAM[palace]
      : '';

    return `<div class="fx-cell ${marks.join(' ')}">
      <span class="fx-shan">${esc(shan[dir] ?? '')}</span>
      <span class="fx-xiang">${esc(xiang[dir] ?? '')}</span>
      <span class="fx-yun ${current ? 'current' : ''}">${esc(yunpan[dir] ?? '')}</span>
      ${tag ? `<span class="fx-tag">${tag}</span>` : ''}
      ${trigram ? `<span class="fx-note" style="position:absolute;bottom:6px;right:8px">${trigram}</span>` : ''}
    </div>`;
  }).join('');

  const noteBits = [];
  if (chart.sit || chart.facing) noteBits.push(`坐${chart.sit || '?'} 向${chart.facing || '?'}`);
  if (facingDegree !== undefined && facingDegree !== null) noteBits.push(facingDegree + '°');
  if (chart.yun) noteBits.push(chart.yun + ' 运');
  if (data.annual_center) noteBits.push('年星入中 ' + data.annual_center);

  const flight = [flightText(chart.shan_entry, '山星'), flightText(chart.xiang_entry, '向星')]
    .filter(Boolean)
    .join('；');

  const patterns = (chart.patterns || []).map((item) => `<span>${esc(item)}</span>`).join('');

  return mount(
    artSection({
      title: '玄空飞星',
      note: noteBits.join(' · '),
      fig: `${flight ? `<p class="fx-note" style="margin-bottom:10px">${esc(flight)}</p>` : ''}<div class="fx-board">${cells}</div>`,
      table: dataTable(
        ['宫位', '运星', '山星', '向星'],
        DIRS.map((dir) => [dir, yunpan[dir] ?? '', shan[dir] ?? '', xiang[dir] ?? ''])
      )
    }),
    patterns
      ? artSection({
          title: '盘面格局',
          note: '按玄空规则自动检出',
          fig: `<div class="qm-patterns">${patterns}</div>`
        })
      : ''
  );
}
