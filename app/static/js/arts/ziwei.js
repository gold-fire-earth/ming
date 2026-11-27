/* 紫微：十二宫围合盘 + 三方四正。
   宫位坐标只在这里定义一次（BRANCH_GRID），CSS 不再写 12 条定位；
   连线层用同一份坐标算百分比，不读 DOM，窗口变化也不会错位。 */

import { esc } from '../dom.js';
import { artSection, dataTable, mount } from './common.js';

const BRANCH_GRID = {
  巳: [1, 1], 午: [1, 2], 未: [1, 3], 申: [1, 4],
  辰: [2, 1], 酉: [2, 4],
  卯: [3, 1], 戌: [3, 4],
  寅: [4, 1], 丑: [4, 2], 子: [4, 3], 亥: [4, 4]
};

const BRANCH_RING = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

const TRIADS = [
  ['申', '子', '辰'],
  ['巳', '酉', '丑'],
  ['寅', '午', '戌'],
  ['亥', '卯', '未']
];

const BRIGHT_WIDTH = { 庙: 4, 旺: 3.4, 得: 2.8, 利: 2.2, 平: 1.7, 陷: 1.3 };

const SIHUA_CLASS = { 禄: 'lu', 权: 'quan', 科: 'ke', 忌: 'ji' };

function sihuaMark(value) {
  if (!value) return '';
  const char = String(value).replace('化', '').charAt(0);
  const key = SIHUA_CLASS[char] || 'ji';
  return `<i class="zw-sihua ${key}">${esc(char)}</i>`;
}

function starLine(star, major) {
  const width = BRIGHT_WIDTH[star.brightness] || 0;
  const bar = width ? `<i class="zw-bright" style="width:${width}px" aria-hidden="true"></i>` : '';
  return `<span class="zw-star ${major ? 'is-major' : ''}">${bar}${esc(star.name)}${sihuaMark(star.sihua)}</span>`;
}

function layoutOf(branch) {
  return BRANCH_GRID[branch] || null;
}

function centerOf(branch) {
  const grid = layoutOf(branch);
  if (!grid) return null;
  return [(grid[1] - 0.5) * 100, (grid[0] - 0.5) * 100];
}

function triadOf(branch) {
  return TRIADS.find((group) => group.indexOf(branch) >= 0) || [branch];
}

function oppositeOf(branch) {
  const index = BRANCH_RING.indexOf(branch);
  if (index < 0) return null;
  return BRANCH_RING[(index + 6) % 12];
}

function linesMarkup(anchorBranch) {
  const anchor = centerOf(anchorBranch);
  if (!anchor) return '';
  const opposite = oppositeOf(anchorBranch);
  const group = triadOf(anchorBranch).filter((branch) => branch !== anchorBranch);
  const points = group.map((branch) => centerOf(branch)).filter(Boolean);

  const parts = [];
  if (points.length === 2) {
    const path = [anchor, ...points, anchor]
      .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point[0]} ${point[1]}`)
      .join(' ');
    parts.push(`<path d="${path}" fill="none" stroke="var(--gold)" stroke-width="1" opacity="0.6" vector-effect="non-scaling-stroke"/>`);
  }
  const oppositePoint = opposite ? centerOf(opposite) : null;
  if (oppositePoint) {
    parts.push(
      `<line x1="${anchor[0]}" y1="${anchor[1]}" x2="${oppositePoint[0]}" y2="${oppositePoint[1]}" stroke="var(--gold)" stroke-width="0.75" opacity="0.4" stroke-dasharray="4 5" vector-effect="non-scaling-stroke"/>`
    );
  }
  parts.push(`<circle cx="${anchor[0]}" cy="${anchor[1]}" r="3.2" fill="var(--seal)"/>`);
  return parts.join('');
}

export function render(data) {
  const chart = (data && data.chart) || {};
  const palaces = chart.palaces || [];
  const mingBranch = (chart.ming_gong && chart.ming_gong.branch) || '';

  const cells = palaces.map((palace) => {
    const grid = layoutOf(palace.branch);
    if (!grid) return '';
    const majors = (palace.major_stars || []).map((star) => starLine(star, true)).join('');
    const minors = (palace.minor_stars || []).map((star) => starLine(star, false)).join('');
    const decadal = palace.decadal
      ? `${palace.decadal.start_age}–${palace.decadal.end_age}`
      : '';
    const classes = ['zw-cell'];
    if (palace.name === '命宫') classes.push('is-ming');
    if (palace.branch === mingBranch) classes.push('is-anchor');

    return `<div class="${classes.join(' ')}" style="grid-area:${grid[0]} / ${grid[1]}" data-branch="${esc(palace.branch)}" data-palace="${esc(palace.name)}" role="button" tabindex="0">
      <div class="zw-top">
        <span class="zw-name">${esc(palace.name || '')}</span>
        <span class="zw-branch">${esc(palace.branch || '')}${palace.is_shen_gong ? ' · 身' : ''}</span>
      </div>
      <div class="zw-stars">${majors}${minors}</div>
      <div class="zw-decadal">${esc(decadal)}${decadal ? ' 岁' : ''}</div>
    </div>`;
  }).join('');

  const centerRows = [
    ['五行局', chart.wuxing_ju && chart.wuxing_ju.name],
    ['命主', chart.ming_zhu],
    ['身主', chart.shen_zhu],
    ['身宫', chart.shen_gong && chart.shen_gong.branch],
    ['大限', chart.decadal_direction],
    ['流年', data.horoscope && data.horoscope.yearly && data.horoscope.yearly.ganzhi]
  ]
    .filter((row) => row[1])
    .map((row) => `<div class="zw-c-row"><b>${esc(row[0])}</b><span>${esc(row[1])}</span></div>`)
    .join('');

  const sihua = (chart.year_sihua || [])
    .map((item) => {
      const char = String(item.type || '').replace('化', '');
      return `<span>${sihuaMark(item.type)}${esc(item.star || '')}</span>`;
    })
    .join('');

  const center = `<div class="zw-center">
    <div class="zw-c-title">${esc(mingBranch ? mingBranch + '宫 · 命' : '中宫')}</div>
    ${centerRows}
    ${sihua ? `<div class="zw-c-sihua">${sihua}</div>` : ''}
  </div>`;

  const board = `<div class="ziwei-board">
    <svg class="zw-lines" viewBox="0 0 400 400" preserveAspectRatio="none" aria-hidden="true">${linesMarkup(mingBranch)}</svg>
    ${cells}
    ${center}
  </div>`;

  const noteBits = [];
  if (chart.wuxing_ju && chart.wuxing_ju.name) noteBits.push(chart.wuxing_ju.name);
  if (chart.ming_zhu) noteBits.push('命主 ' + chart.ming_zhu);
  if (chart.shen_zhu) noteBits.push('身主 ' + chart.shen_zhu);
  if (data.horoscope && data.horoscope.yearly && data.horoscope.yearly.ganzhi) {
    noteBits.push('流年 ' + data.horoscope.yearly.ganzhi);
  }

  const root = mount(
    artSection({
      title: '紫微十二宫',
      note: noteBits.join(' · '),
      fig: `${board}<p class="fx-note" style="margin-top:8px">点任一宫位可切换三方四正：实线为本宫与三合，虚线为对宫。</p>`,
      table: dataTable(
        ['宫位', '地支', '主星', '辅星', '杂曜', '大限'],
        palaces.map((palace) => [
          palace.name || '',
          palace.branch || '',
          (palace.major_stars || []).map((star) => star.name + (star.brightness ? '（' + star.brightness + '）' : '')).join(' '),
          (palace.minor_stars || []).map((star) => star.name).join(' '),
          (palace.adjective_stars || []).join(' '),
          palace.decadal ? palace.decadal.start_age + '–' + palace.decadal.end_age : ''
        ])
      )
    })
  );

  const boardNode = root.querySelector('.ziwei-board');
  const svg = root.querySelector('.zw-lines');
  if (boardNode && svg) {
    const select = (branch) => {
      if (!layoutOf(branch)) return;
      svg.innerHTML = linesMarkup(branch);
      boardNode.querySelectorAll('.zw-cell').forEach((cell) => {
        cell.classList.toggle('is-anchor', cell.dataset.branch === branch);
      });
    };
    boardNode.querySelectorAll('.zw-cell').forEach((cell) => {
      cell.addEventListener('click', () => select(cell.dataset.branch));
      cell.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          select(cell.dataset.branch);
        }
      });
    });
  }

  return root;
}
