/* 姻缘：只做可确定性的生肖层——两枚生肖印 + 中间的关系线。
   关系线用形状区分，不只换颜色：三合折线、六合双线、冲断开、害刑破虚线。 */

import { esc } from '../dom.js';
import { artSection, dataTable, mount } from './common.js';

const LINE_STYLE = {
  三合: { dash: '', shape: 'peak' },
  六合: { dash: '', shape: 'double' },
  冲: { dash: '', shape: 'break' },
  害: { dash: '5 4', shape: 'flat' },
  刑: { dash: '3 4', shape: 'flat' },
  破: { dash: '7 5', shape: 'flat' }
};

function relationLine(subtype) {
  const style = LINE_STYLE[subtype] || { dash: '2 5', shape: 'flat' };
  const dash = style.dash ? ` stroke-dasharray="${style.dash}"` : '';
  const stroke = 'var(--gold)';

  if (style.shape === 'peak') {
    return `<path d="M0 36 L46 18 L92 36" fill="none" stroke="${stroke}" stroke-width="1.2"${dash}/>
      <circle cx="46" cy="18" r="2.4" fill="var(--seal)"/>`;
  }
  if (style.shape === 'double') {
    return `<line x1="0" y1="30" x2="92" y2="30" stroke="${stroke}" stroke-width="1"/>
      <line x1="0" y1="38" x2="92" y2="38" stroke="${stroke}" stroke-width="1"/>`;
  }
  if (style.shape === 'break') {
    return `<line x1="0" y1="34" x2="34" y2="34" stroke="var(--seal)" stroke-width="1.4"/>
      <line x1="58" y1="34" x2="92" y2="34" stroke="var(--seal)" stroke-width="1.4"/>
      <circle cx="46" cy="34" r="2.6" fill="none" stroke="var(--seal)" stroke-width="1"/>`;
  }
  return `<line x1="0" y1="34" x2="92" y2="34" stroke="${stroke}" stroke-width="1.1"${dash}/>`;
}

function side(person, role) {
  const branch = (person && person.branch) || '';
  const zodiac = (person && person.zodiac) || '?';
  const lines = [];
  if (branch) lines.push(branch + '年');
  if (person && person.approximate) lines.push('农历近似');
  return `<div class="match-side">
    <span class="match-who">${esc(role)}</span>
    <span class="match-seal-box"><span class="match-zodiac">${esc(zodiac)}</span></span>
    <span class="match-kv">${esc(lines.join(' · ') || '—')}</span>
    <span class="match-kv">${esc((person && person.date) || '')}</span>
  </div>`;
}

export function render(data) {
  const relation = (data && data.relation) || {};
  const notes = (data && data.notes) || [];
  const score = Math.max(0, Math.min(100, Number(relation.score) || 0));
  const ticks = 5;
  const on = Math.round((score / 100) * ticks);

  const ticksMarkup = Array.from({ length: ticks }, (_, index) => `<i class="${index < on ? 'on' : ''}"></i>`).join('');

  const figure = `<div class="match">
    ${side(data.subject, '你')}
    <div class="match-mid">
      <svg class="match-line" viewBox="0 0 92 56" role="img" aria-label="${esc(relation.subtype || '')}">${relationLine(relation.subtype)}</svg>
      <span class="match-seal">${esc(relation.label || '—')}</span>
      <span class="match-score">${ticksMarkup}<span>${score}</span></span>
    </div>
    ${side(data.partner, '对方')}
  </div>`;

  const quotes = notes
    .map((note) => `<div class="note-quote">${note.pair ? `<b>${esc(note.pair)}</b>　` : ''}${esc(note.text || '')}</div>`)
    .join('');

  return mount(
    artSection({
      title: '生肖配对',
      note: [relation.subtype, relation.label].filter(Boolean).join(' · '),
      fig: `${figure}${quotes ? `<div class="qm-patterns" style="margin-top:14px">${quotes}</div>` : ''}`,
      table: dataTable(
        ['', '生肖', '地支', '公历', '农历'],
        [
          ['你', data.subject && data.subject.zodiac, data.subject && data.subject.branch, data.subject && data.subject.date, data.subject && data.subject.lunar_year_text],
          ['对方', data.partner && data.partner.zodiac, data.partner && data.partner.branch, data.partner && data.partner.date, data.partner && data.partner.lunar_year_text]
        ]
      )
    }),
    data.disclaimer
      ? artSection({ title: '口径', note: '生肖层能说到哪', fig: `<p class="subtle">${esc(data.disclaimer)}</p>` })
      : ''
  );
}
