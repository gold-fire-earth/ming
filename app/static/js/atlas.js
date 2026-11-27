/* 主视觉与起盘仪式用到的两张 SVG。
   星图是程序画的：固定随机种子，每次刷新同一张天，不依赖任何图片资源。 */

const TAU = Math.PI * 2;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function polar(cx, cy, r, deg) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

function arc(cx, cy, r, from, to) {
  const [x0, y0] = polar(cx, cy, r, from);
  const [x1, y1] = polar(cx, cy, r, to);
  const large = to - from > 180 ? 1 : 0;
  return `M ${x0.toFixed(1)} ${y0.toFixed(1)} A ${r} ${r} 0 ${large} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
}

/** 二十八宿刻环 + 星野 + 两组星座连线。 */
export function drawHero(svg) {
  if (!svg) return;
  const width = 1440;
  const height = 720;
  const cx = 1082;
  const cy = 360;
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');

  const random = mulberry32(20261127);
  const parts = [];
  const orbit = [];
  const labels = [];

  for (let i = 0; i < 28; i++) {
    const deg = i * (360 / 28);
    const major = i % 7 === 0;
    const [x1, y1] = polar(cx, cy, major ? 250 : 266, deg);
    const [x2, y2] = polar(cx, cy, 292, deg);
    orbit.push(
      `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="var(--hero-gold)" stroke-width="${major ? 1.3 : 0.7}" opacity="${major ? 0.95 : 0.5}"/>`
    );
  }

  orbit.push(`<circle cx="${cx}" cy="${cy}" r="314" fill="none" stroke="var(--hero-line)" stroke-width="0.9" opacity="0.7"/>`);
  orbit.push(`<circle cx="${cx}" cy="${cy}" r="242" fill="none" stroke="var(--hero-line)" stroke-width="0.6" stroke-dasharray="2 7" opacity="0.82"/>`);
  orbit.push(`<circle cx="${cx}" cy="${cy}" r="154" fill="none" stroke="var(--hero-line)" stroke-width="0.6" opacity="0.52"/>`);
  orbit.push(`<circle cx="${cx}" cy="${cy}" r="396" fill="none" stroke="var(--hero-line)" stroke-width="0.7" opacity="0.34"/>`);

  const branches = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  branches.forEach((name, index) => {
    const [x, y] = polar(cx, cy, 340, index * 30);
    labels.push(
      `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-family="var(--font-serif)" font-size="12" fill="var(--night-muted)" opacity="0.9">${name}</text>`
    );
  });

  // 一条细弧只做方位提示，不画成一个“神秘符号”
  orbit.push(`<path d="${arc(cx, cy, 300, -28, 38)}" fill="none" stroke="var(--gate-accent)" stroke-width="1.4" opacity="0.6"/>`);
  parts.push(`<g class="gate-orbit">${orbit.join('')}</g>`);
  parts.push(labels.join(''));

  // 北极星：让盘心有“眼睛”
  parts.push(`<circle cx="${cx}" cy="${cy}" r="1.8" fill="var(--night-ink)" opacity="0.95"/>`);
  parts.push(`<circle cx="${cx}" cy="${cy}" r="13" fill="none" stroke="var(--hero-line)" stroke-width="0.7" opacity="0.75"/>`);
  parts.push(`<circle cx="${cx}" cy="${cy}" r="30" fill="none" stroke="var(--hero-line)" stroke-width="0.5" opacity="0.34"/>`);

  const sky = [];

  // 北斗：只画一组真实星座，给“观星”一个落点
  const dipper = [[846, 148], [900, 120], [960, 164], [1018, 222], [1086, 202], [1152, 264], [1228, 242]];
  const dipperPath = dipper
    .map(([x, y], index) => `${index === 0 ? 'M' : 'L'} ${x} ${y}`)
    .join(' ');
  sky.push(`<path d="${dipperPath}" fill="none" stroke="var(--hero-line)" stroke-width="0.9" opacity="0.42"/>`);
  dipper.forEach(([x, y], index) => {
    sky.push(
      `<circle cx="${x}" cy="${y}" r="${index % 3 === 0 ? 2.8 : 2.1}" fill="var(--night-ink)" opacity="0.95"/>`
    );
  });

  for (let i = 0; i < 280; i++) {
    const angle = random() * TAU;
    const radius = 28 + Math.sqrt(random()) * 370;
    const x = cx + Math.cos(angle) * radius * 1.24;
    const y = cy + Math.sin(angle) * radius * 0.84;
    if (x < 300 || y < 12 || y > height - 12) continue;
    const r = 0.65 + random() * 1.9;
    const opacity = 0.38 + random() * 0.57;
    const delay = (random() * 8).toFixed(2);
    const duration = (4 + random() * 5).toFixed(2);
    sky.push(
      `<circle class="star" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="var(--night-ink)" opacity="${opacity.toFixed(2)}" style="--o:${opacity.toFixed(2)};animation-delay:${delay}s;animation-duration:${duration}s"/>`
    );
  }

  parts.push(`<g class="gate-stars">${sky.join('')}</g>`);
  svg.innerHTML = parts.join('');
}

/** 起盘用的罗盘：24 刻、虚线圈、旋转弧、摆动指针。 */
export function buildRitual(svg) {
  if (!svg) return;
  const c = 120;
  const parts = [];

  for (let i = 0; i < 24; i++) {
    const deg = i * 15;
    const major = i % 3 === 0;
    const [x1, y1] = polar(c, c, major ? 96 : 102, deg);
    const [x2, y2] = polar(c, c, 110, deg);
    parts.push(
      `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="var(--line-strong)" stroke-width="${major ? 1.2 : 0.7}" opacity="${major ? 0.9 : 0.5}"/>`
    );
  }

  const trigrams = [
    [1, 1, 1],
    [1, 1, 0],
    [1, 0, 1],
    [1, 0, 0],
    [0, 1, 1],
    [0, 1, 0],
    [0, 0, 1],
    [0, 0, 0]
  ];
  trigrams.forEach((bits, index) => {
    const [tx, ty] = polar(c, c, 128, index * 45);
    const lines = bits
      .map((bit, row) => {
        const ly = ty - 9 + row * 9;
        if (bit) {
          return `<line x1="${tx - 7}" y1="${ly}" x2="${tx + 7}" y2="${ly}"/>`;
        }
        return `<line x1="${tx - 7}" y1="${ly}" x2="${tx - 2.6}" y2="${ly}"/><line x1="${tx + 2.6}" y1="${ly}" x2="${tx + 7}" y2="${ly}"/>`;
      })
      .join('');
    parts.push(`<g stroke="var(--line-strong)" stroke-width="1" opacity="0.55">${lines}</g>`);
  });

  parts.push(`<circle cx="${c}" cy="${c}" r="88" fill="none" stroke="var(--line)" stroke-width="0.6" stroke-dasharray="2 6"/>`);
  parts.push(`<circle cx="${c}" cy="${c}" r="64" fill="none" stroke="var(--line)" stroke-width="0.6" opacity="0.7"/>`);

  parts.push(`<g class="ritual-spin">
    <path d="${arc(c, c, 76, 8, 128)}" fill="none" stroke="var(--gold)" stroke-width="2" stroke-linecap="round" opacity="0.9"/>
    <path d="${arc(c, c, 76, 188, 248)}" fill="none" stroke="var(--seal)" stroke-width="1.4" stroke-linecap="round" opacity="0.75"/>
  </g>`);

  parts.push(`<g class="ritual-needle">
    <line x1="${c}" y1="${c + 18}" x2="${c}" y2="${c - 70}" stroke="var(--seal)" stroke-width="1.2"/>
    <path d="M ${c} ${c - 82} L ${c + 5} ${c - 66} L ${c} ${c - 70} L ${c - 5} ${c - 66} Z" fill="var(--seal)"/>
    <circle cx="${c}" cy="${c}" r="18" fill="none" stroke="var(--seal)" stroke-width="0.8" opacity="0.55"/>
  </g>`);

  parts.push(`<circle cx="${c}" cy="${c}" r="4" fill="var(--seal)"/>`);

  svg.innerHTML = parts.join('');
}



