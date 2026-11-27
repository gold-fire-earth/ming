/* 奇门：洛书九宫。每宫四层信息——八神 / 九星 + 天盘干 / 八门 / 地盘干 + 宫位。
   空间关系就是信息本身，所以小屏也保留 3×3，只缩字号、把细节挪进数据表。 */

import { esc } from '../dom.js';
import { artSection, dataTable, mount, PALACE_TRIGRAM } from './common.js';

const DEFAULT_ORDER = [4, 9, 2, 3, 5, 7, 8, 1, 6];

const DOOR_NATURE = {
  开门: 'ji',
  休门: 'ji',
  生门: 'ji',
  死门: 'xiong',
  惊门: 'xiong',
  伤门: 'xiong',
  杜门: 'zhong',
  景门: 'zhong',
  中门: 'zhong'
};

function natureClass(nature) {
  if (nature === '吉') return 'nature-ji';
  if (nature === '凶') return 'nature-xiong';
  return 'nature-zhong';
}

export function render(data) {
  const chart = (data && data.chart) || {};
  const palaces = chart.palaces || [];
  const byNumber = new Map(palaces.map((palace) => [Number(palace.palace), palace]));
  const order = Array.isArray(chart.grid_order) && chart.grid_order.length === 9 ? chart.grid_order : DEFAULT_ORDER;
  const kongwang = new Set((chart.kongwang_palaces || []).map(Number));
  const zhifuStar = chart.zhifu && chart.zhifu.star;
  const zhishiDoor = chart.zhishi && chart.zhishi.door;

  const cells = order.map((number) => {
    const palace = byNumber.get(Number(number));
    if (!palace) return '<div class="qm-cell"></div>';

    const isCenter = Boolean(palace.is_center);
    const doorNature = DOOR_NATURE[palace.door] || 'zhong';
    const trigram = palace.trigram && palace.trigram !== '中'
      ? palace.trigram
      : PALACE_TRIGRAM[Number(palace.palace)] || '';

    const starMark = zhifuStar && palace.star === zhifuStar ? '<i class="qm-mark"></i>' : '';
    const doorMark = zhishiDoor && palace.door === zhishiDoor ? '<i class="qm-mark"></i>' : '';

    const stem = palace.sky_stem || (palace.sky_stems || []).join('');
    const hosted = palace.hosted_sky_stem
      ? `<span class="qm-host">寄 ${esc(palace.hosted_sky_stem)}</span>`
      : '';

    return `<div class="qm-cell ${isCenter ? 'is-center' : ''}">
      ${kongwang.has(Number(palace.palace)) ? '<span class="qm-kong" aria-hidden="true"></span>' : ''}
      <span class="qm-god">${esc(palace.god || '')}</span>
      <span class="qm-stem">${esc(stem)}</span>
      <span class="qm-star">${esc(palace.star || '')}${starMark}</span>
      <span class="qm-door ${doorNature}">${esc(palace.door || '')}${doorMark}</span>
      ${hosted}
      ${isCenter && palace.hosting_note ? `<span class="qm-host">${esc(palace.hosting_note)}</span>` : ''}
      <span class="qm-foot">
        <span>${esc(palace.earth_stem || '')}</span>
        <span>${esc(palace.name || '')}</span>
        ${trigram ? `<span class="qm-trigram">${trigram}</span>` : ''}
      </span>
    </div>`;
  }).join('');

  const noteBits = [];
  if (chart.dun_type) noteBits.push(chart.dun_type + (chart.ju_number ? chart.ju_number + '局' : ''));
  if (chart.yuan) noteBits.push(chart.yuan);
  if (chart.zhifu && chart.zhifu.star) noteBits.push('值符 ' + chart.zhifu.star);
  if (chart.zhishi && chart.zhishi.door) noteBits.push('值使 ' + chart.zhishi.door);
  if (chart.xunshou) noteBits.push('旬首 ' + chart.xunshou);

  const kong = (chart.kongwang || []).length ? '空亡 ' + chart.kongwang.join('、') : '';

  const patterns = (chart.detected_patterns || []).map((item) => {
    const target = item.palace ? item.palace + '宫 · ' : '';
    return `<div class="qm-pattern">
      <span class="nature ${natureClass(item.nature)}">${esc(item.nature || '')}</span>
      <span>${esc(item.name || '')}　${esc(target + (item.detail || ''))}</span>
    </div>`;
  }).join('');

  return mount(
    artSection({
      title: '奇门九宫',
      note: noteBits.join(' · '),
      fig: `<div class="qm-board">${cells}</div>${kong ? `<p class="qm-host" style="margin-top:8px">${esc(kong)}（虚线格）</p>` : ''}`,
      table: dataTable(
        ['宫', '方位', '八神', '九星', '天盘干', '八门', '地盘干', '星宫关系', '门宫关系'],
        order
          .map((number) => byNumber.get(Number(number)))
          .filter(Boolean)
          .map((palace) => [
            palace.name || String(palace.palace),
            palace.direction || '',
            palace.god || '',
            palace.star || '',
            (palace.sky_stems || [palace.sky_stem]).filter(Boolean).join(''),
            palace.door || '',
            palace.earth_stem || '',
            palace.star_palace_relation || '',
            palace.door_palace_relation || ''
          ])
      )
    }),
    patterns
      ? artSection({
          title: '格局',
          note: '按脚本规则检出',
          fig: `<div class="qm-patterns">${patterns}</div>`
        })
      : ''
  );
}
