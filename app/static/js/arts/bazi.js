/* 八字：四柱竖向命盘 · 五行双环 · 大运轴 */

import { esc, nbspJoin } from '../dom.js';
import { artSection, dataTable, listOfTags, mount } from './common.js';

const ELEMENT_OF_GAN = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水'
};

const ELEMENT_OF_ZHI = {
  子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火',
  午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水'
};

const EL_CLASS = { 木: 'el-wood', 火: 'el-fire', 土: 'el-earth', 金: 'el-metal', 水: 'el-water' };
const EL_VAR = { 木: 'wood', 火: 'fire', 土: 'earth', 金: 'metal', 水: 'water' };
const EL_ORDER = ['木', '火', '土', '金', '水'];

const cls = (element) => EL_CLASS[element] || '';

function polar(cx, cy, r, deg) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

function arcPath(cx, cy, r, from, to) {
  const [x0, y0] = polar(cx, cy, r, from);
  const [x1, y1] = polar(cx, cy, r, to);
  const large = to - from > 180 ? 1 : 0;
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

function nameLabel(pillar) {
  return esc(pillar.name || '') + '柱';
}

function board(data) {
  const pillars = data.pillars || [];
  if (!pillars.length) return '<p class="subtle">没有四柱数据。</p>';

  const rows = [];

  rows.push(
    '<div class="bz-row"><div class="bz-label">四柱</div>' +
      pillars.map((p) => `<div class="bz-name">${nameLabel(p)}</div>`).join('') +
      '</div>'
  );

  const glyphRow = (label, className, pick, elementOf) => {
    const cells = pillars.map((pillar, index) => {
      const char = String(pillar.ganzhi || '').charAt(className === 'is-gan' ? 0 : 1) || pick;
      const color = cls(elementOf[char]);
      return `<div class="${index === 2 ? 'is-day' : ''}"><span class="bz-glyph ${color}">${esc(char)}</span></div>`;
    });
    return `<div class="bz-row ${className}"><div class="bz-label">${label}</div>${cells.join('')}</div>`;
  };

  rows.push(glyphRow('天干', 'is-gan', '?', ELEMENT_OF_GAN));
  rows.push(glyphRow('地支', 'is-zhi', '?', ELEMENT_OF_ZHI));

  rows.push(
    '<div class="bz-row"><div class="bz-label">藏干</div>' +
      pillars.map((pillar, index) => {
        const hidden = (pillar.hidden || [])
          .map((item) => `<span><b class="${cls(ELEMENT_OF_GAN[item.gan])}">${esc(item.gan)}</b><em>${esc(item.shishen)}</em></span>`)
          .join('');
        return `<div class="${index === 2 ? 'is-day' : ''}"><div class="bz-hidden">${hidden || '<span class="bz-muted">—</span>'}</div></div>`;
      }).join('') +
      '</div>'
  );

  const smallRow = (label, className, value) => {
    const cells = pillars.map((pillar, index) => {
      const text = value(pillar) || '—';
      return `<div class="${index === 2 ? 'is-day' : ''}"><span class="${className}">${esc(text)}</span></div>`;
    });
    return `<div class="bz-row"><div class="bz-label">${label}</div>${cells.join('')}</div>`;
  };

  rows.push(smallRow('十神', 'bz-small', (p) => p.gan_shishen));
  rows.push(smallRow('纳音', 'bz-small bz-muted', (p) => p.nayin));
  rows.push(smallRow('长生', 'bz-small', (p) => p.changsheng));
  rows.push(smallRow('旬空', 'bz-small bz-muted', (p) => p.xunkong));

  return `<div class="bazi-board">${rows.join('')}</div>`;
}

function ziAltNote(data) {
  const alt = data.zi_alt;
  if (!alt) return '';
  return '<p class="bazi-alt">另一说：日柱 ' + esc(alt.day || '—') +
    ' · 时柱 ' + esc(alt.time || '—') + '（' + esc(alt.rule_desc || '') + '）</p>';
}

function wuxingRing(data) {
  const counts = data.wuxing_count || {};
  const hidden = data.wuxing_hidden || {};
  const max = Math.max(1, ...EL_ORDER.map((element) => counts[element] || 0));
  const cx = 100;
  const cy = 100;
  const span = 70;
  const gap = 2;
  const parts = [];

  EL_ORDER.forEach((element, index) => {
    const start = index * 72 + gap;
    const end = (index + 1) * 72 - gap;
    const ratio = (counts[element] || 0) / max;
    const ratioHidden = (hidden[element] || 0) / Math.max(1, ...EL_ORDER.map((e) => hidden[e] || 0));
    const color = `var(--el-${EL_VAR[element]})`;

    parts.push(`<path d="${arcPath(cx, cy, 78, start, end)}" fill="none" stroke="var(--line)" stroke-width="9"/>`);
    if (ratio > 0) {
      parts.push(
        `<path d="${arcPath(cx, cy, 78, start, start + span * ratio)}" fill="none" stroke="${color}" stroke-width="9" stroke-linecap="butt"/>`
      );
    }
    if (ratioHidden > 0) {
      parts.push(
        `<path d="${arcPath(cx, cy, 63, start, start + span * ratioHidden)}" fill="none" stroke="${color}" stroke-width="3" opacity="0.45"/>`
      );
    }

    const [lx, ly] = polar(cx, cy, 96, index * 72 + 36);
    parts.push(
      `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-size="12" fill="currentColor">${element}</text>`,
      `<text x="${lx.toFixed(1)}" y="${(ly + 13).toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-size="9" fill="var(--muted)">${counts[element] || 0}</text>`
    );
  });

  const dayElement = ELEMENT_OF_GAN[data.day_gan] || '';
  const dayState = (data.wangxiang && data.wangxiang.day) || '';
  parts.push(
    `<text x="${cx}" y="${cy - 8}" text-anchor="middle" font-size="22" fill="currentColor" font-family="var(--font-serif)">${esc(data.day_gan || '')}</text>`,
    `<text x="${cx}" y="${cy + 12}" text-anchor="middle" font-size="10" fill="var(--muted)">${esc(dayElement)}${dayState ? ' · ' + esc(dayState) : ''}</text>`
  );

  return `<svg class="wuxing-ring" viewBox="0 0 200 200" role="img" aria-label="五行配比">${parts.join('')}</svg>`;
}

function wuxingLegend(data) {
  const counts = data.wuxing_count || {};
  const hidden = data.wuxing_hidden || {};
  const total = EL_ORDER.reduce((sum, element) => sum + (counts[element] || 0), 0) || 8;

  const rows = EL_ORDER.map((element) => {
    const value = counts[element] || 0;
    const width = Math.round((value / total) * 100);
    return `<div class="wx-row">
      <i class="wx-swatch" data-el="${EL_VAR[element]}"></i>
      <span>${element}</span>
      <span class="wx-bar"><i data-el="${EL_VAR[element]}" style="width:${width}%;background:var(--el-${EL_VAR[element]})"></i></span>
      <span class="wx-num">${value} / ${hidden[element] || 0}</span>
    </div>`;
  }).join('');

  const wang = data.wangxiang && data.wangxiang.states
    ? EL_ORDER.map((element) => element + (data.wangxiang.states[element] || '')).join(' ')
    : '';

  return `<div class="wuxing-legend">${rows}
    <p class="subtle" style="margin-top:4px">明数 ${total} 字 · 右侧为「明 / 藏」${wang ? ' · ' + esc(wang) : ''}</p>
  </div>`;
}

function yearsSpans(dayun, focusYear) {
  const years = (dayun && dayun.years) || [];
  return years.map((year) => {
    const current = Number(year.year) === Number(focusYear);
    return `<span class="${current ? 'current' : ''}">${esc(String(year.year).slice(2))}<br>${esc(year.ganzhi || '')}</span>`;
  }).join('');
}

function dayunYears(dayun, focusYear) {
  return `<div class="dayun-years" data-role="years">${yearsSpans(dayun, focusYear)}</div>`;
}

function dayunAxis(data) {
  const list = data.dayun || [];
  if (!list.length) return null;

  const currentIndex = Math.max(0, list.findIndex((item) => item.ganzhi === data.focus_dayun));
  const parts = [];
  const y = 56;
  parts.push(`<line x1="24" y1="${y}" x2="736" y2="${y}" stroke="var(--line-strong)" stroke-width="1"/>`);

  list.forEach((item, index) => {
    const x = 56 + index * 72;
    const active = index === currentIndex;
    const age = Array.isArray(item.start_age) ? item.start_age : [];
    const ageText = age.length ? nbspJoin(age[0] + ' 岁' + (age[1] ? age[1] + ' 月' : '')) : '';

    parts.push(`<g class="dy-node" data-index="${index}" role="button" tabindex="0" aria-label="${esc(item.ganzhi)} 大运">
      <line x1="${x}" y1="${y - 6}" x2="${x}" y2="${y + 6}" stroke="${active ? 'var(--seal)' : 'var(--line-strong)'}" stroke-width="1"/>
      <circle cx="${x}" cy="${y}" r="${active ? 5 : 3.5}" fill="${active ? 'var(--seal)' : 'var(--paper-raised)'}" stroke="${active ? 'var(--seal)' : 'var(--line-strong)'}" stroke-width="1"/>
      <text x="${x}" y="${y - 18}" text-anchor="middle" font-size="12" font-family="var(--font-serif)" fill="${active ? 'var(--ink)' : 'var(--ink-2)'}">${esc(item.ganzhi)}</text>
      <text x="${x}" y="${y + 20}" text-anchor="middle" font-size="9.5" fill="var(--muted)">${esc(ageText)}</text>
    </g>`);
  });

  return `<div class="art-scroll">
    <svg class="dayun-axis" viewBox="0 0 760 92" role="img" aria-label="大运时间轴">${parts.join('')}</svg>
    ${dayunYears(list[currentIndex], data.focus_year)}
  </div>`;
}

export function render(data) {
  const pillars = data.pillars || [];
  const dayPillar = pillars[2] || {};
  const noteBits = [];
  const moment = data.moment || {};
  if (data.day_gan) noteBits.push('日主 ' + data.day_gan);
  if (dayPillar.ganzhi) noteBits.push(esc(dayPillar.ganzhi));
  if (moment.solar) noteBits.push('真太阳时 ' + String(moment.solar).slice(11, 16));
  else if (moment.clock) noteBits.push('北京时间');
  if (data.zi_rule) noteBits.push(data.zi_rule === 'same' ? '00:00换日' : '23:00换日');
  if (data.siling && data.siling.ruler) noteBits.push('司令 ' + data.siling.ruler);
  if (data.mingua && data.mingua.gua) noteBits.push('命卦 ' + data.mingua.gua + '（' + (data.mingua.group || '') + '）');

  const sections = [];

  sections.push(
    artSection({
      title: '四柱命盘',
      note: noteBits.join(' · '),
      fig: board(data) + ziAltNote(data),
      table: dataTable(
        ['柱', '干支', '天干十神', '藏干', '纳音', '长生', '旬空'],
        pillars.map((pillar) => [
          nameLabel(pillar),
          pillar.ganzhi || '',
          pillar.gan_shishen || '',
          (pillar.hidden || []).map((item) => item.gan + item.shishen).join(' '),
          pillar.nayin || '',
          pillar.changsheng || '',
          pillar.xunkong || ''
        ])
      )
    })
  );

  sections.push(
    artSection({
      title: '五行与旺衰',
      note: '外环明数 · 内环藏干',
      fig: `<div class="wuxing-wrap">${wuxingRing(data)}${wuxingLegend(data)}</div>`
    })
  );

  const axis = dayunAxis(data);
  if (axis) {
    const startText = data.qiyun_date ? '起运 ' + String(data.qiyun_date).slice(0, 10) : '大运';
    sections.push(
      artSection({
        title: '大运',
        note: startText + (data.focus_year ? ' · 流年 ' + data.focus_year : ''),
        fig: axis,
        table: dataTable(
          ['大运', '起运', '起运年龄', '干支十神', '长生', '流年'],
          (data.dayun || []).map((item) => [
            item.ganzhi || '',
            item.start || '',
            Array.isArray(item.start_age) ? item.start_age.join('年') + '月' : '',
            [item.gan_shishen, item.zhi_shishen].filter(Boolean).join(' / '),
            item.changsheng || '',
            (item.years || []).map((year) => year.year + year.ganzhi).join(' ')
          ])
        )
      })
    );
  }

  const shensha = (data.shensha || []).map((item) => {
    const hits = (item.hits || []).join('、');
    return item.name + (hits ? '（' + hits + '）' : '');
  });
  if (shensha.length) {
    sections.push(artSection({ title: '神煞', note: '只列命中项', fig: listOfTags(shensha) }));
  }

  const tiaohou = data.tiaohou;
  if (tiaohou && tiaohou.passages && tiaohou.passages.length) {
    const passage = tiaohou.passages[0];
    const quote = `<div class="note-quote">${esc(passage.text || '')}</div>`;
    const source = [tiaohou.book, tiaohou.section].filter(Boolean).join(' · ');
    sections.push(artSection({ title: '调候', note: source, fig: quote }));
  }

  const root = mount(...sections);
  const yearsBox = root.querySelector('.dayun-years');
  const nodes = root.querySelectorAll('.dy-node');

  const select = (index) => {
    const list = data.dayun || [];
    if (!list[index] || !yearsBox) return;
    yearsBox.innerHTML = yearsSpans(list[index], data.focus_year);
    nodes.forEach((node) => {
      const active = Number(node.dataset.index) === index;
      const circle = node.querySelector('circle');
      const line = node.querySelector('line');
      if (circle) {
        circle.setAttribute('r', active ? '5' : '3.5');
        circle.setAttribute('fill', active ? 'var(--seal)' : 'var(--paper-raised)');
        circle.setAttribute('stroke', active ? 'var(--seal)' : 'var(--line-strong)');
      }
      if (line) line.setAttribute('stroke', active ? 'var(--seal)' : 'var(--line-strong)');
    });
  };

  nodes.forEach((node) => {
    const index = Number(node.dataset.index);
    node.addEventListener('click', () => select(index));
    node.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        select(index);
      }
    });
  });

  return root;
}
