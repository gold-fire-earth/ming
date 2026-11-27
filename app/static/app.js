/* ming · 六术排盘前端。无构建步骤，直接由 FastAPI 静态托管。 */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const form = document.getElementById('case-form');
const field = (name) => form.elements.namedItem(name);
const submitBtn = document.getElementById('submit-btn');
const resultEmpty = document.getElementById('result-empty');
const resultContent = document.getElementById('result-content');
const resultError = document.getElementById('result-error');
const resultErrorText = document.getElementById('result-error-text');
const view = document.getElementById('view');
const tabs = document.getElementById('tabs');
const formError = document.getElementById('form-error');

const state = { data: null, active: null, presetId: null, llm: null, interpretation: null };

const ART_ORDER = [
  ['bazi', '八字'],
  ['ziwei', '紫微'],
  ['qimen', '奇门'],
  ['liuyao', '六爻'],
  ['tarot', '塔罗'],
  ['feixing', '飞星'],
  ['yinyuan', '姻缘']
];

const GAN_ELEMENT = {
  '甲': '木', '乙': '木', '丙': '火', '丁': '火', '戊': '土',
  '己': '土', '庚': '金', '辛': '金', '壬': '水', '癸': '水'
};
const ZHI_ELEMENT = {
  '寅': '木', '卯': '木', '巳': '火', '午': '火',
  '辰': '土', '戌': '土', '丑': '土', '未': '土',
  '申': '金', '酉': '金', '亥': '水', '子': '水'
};
const ELEMENT_CLASS = { '木': 'el-wood', '火': 'el-fire', '土': 'el-earth', '金': 'el-metal', '水': 'el-water' };
const ELEMENT_VAR = { '木': 'wood', '火': 'fire', '土': 'earth', '金': 'metal', '水': 'water' };

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}

function div(cls, html) {
  const node = document.createElement('div');
  if (cls) node.className = cls;
  if (html != null) node.innerHTML = html;
  return node;
}

function sectionTitle(text) {
  return el('h3', 'section-title', text);
}

function elementClass(char) {
  const element = GAN_ELEMENT[char] || ZHI_ELEMENT[char] || '';
  return ELEMENT_CLASS[element] || '';
}

function dataTable(headers, rows) {
  const head = '<thead><tr>' + headers.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead>';
  const body = '<tbody>' + rows.map(function (row) {
    return '<tr>' + row.map(function (cell) {
      return '<td>' + (cell == null ? '' : esc(cell)) + '</td>';
    }).join('') + '</tr>';
  }).join('') + '</tbody>';
  return '<div class="table-wrap"><table class="data-table">' + head + body + '</table></div>';
}

/* ------------------------------------------------------------------ */
/* 主题与健康检查                                                       */
/* ------------------------------------------------------------------ */

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem('ming-theme', theme); } catch (err) { /* ignore */ }
}

function initTheme() {
  let saved = null;
  try { saved = localStorage.getItem('ming-theme'); } catch (err) { /* ignore */ }
  const params = new URLSearchParams(window.location.search);
  const forced = params.get('theme');
  if (forced === 'dark' || forced === 'light') saved = forced;
  if (saved !== 'dark' && saved !== 'light') {
    saved = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  applyTheme(saved);
  document.getElementById('theme-toggle').addEventListener('click', function () {
    applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  });
}

async function checkHealth() {
  const health = document.getElementById('health');
  const text = document.getElementById('health-text');
  try {
    const response = await fetch('/api/health');
    const body = await response.json();
    state.llm = body.llm || { configured: false };
    if (!response.ok || !body.ready) throw new Error('bad');
    health.classList.add('ok');
    text.textContent = state.llm.configured ? '引擎就绪 · 可生成解读' : '引擎就绪';
  } catch (err) {
    health.classList.add('bad');
    text.textContent = '后端未连接';
  }
}

/* ------------------------------------------------------------------ */
/* 表单                                                                */
/* ------------------------------------------------------------------ */

function pad(number) { return String(number).padStart(2, '0'); }

function defaultAskedAt() {
  const now = new Date();
  return now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()) +
    'T' + pad(now.getHours()) + ':' + pad(now.getMinutes());
}

function selectedEngines() {
  return $$('input[name="engine"]:checked').map(function (input) { return input.value; });
}

function buildPayload() {
  const data = new FormData(form);
  const question = String(data.get('question') || '').trim();
  if (!question) throw new Error('请先写下要问的事。');
  const date = String(data.get('date') || '');
  if (!date) throw new Error('请填写阳历生日。');

  const engines = selectedEngines();
  if (!engines.length) throw new Error('至少勾选一个流派。');

  const payload = {
    id: state.presetId || null,
    subject: {
      name: String(data.get('name') || '').trim() || null,
      gender: String(data.get('gender') || '男'),
      birth: {
        date: date,
        time: String(data.get('time') || '') || null,
        place: String(data.get('place') || '').trim() || null
      }
    },
    question: {
      text: question,
      type: String(data.get('qtype') || '综合'),
      asked_at: String(data.get('asked_at') || '') || null
    },
    tarot: { spread: 'three' },
    engines: engines
  };

  if (data.get('house_on')) {
    const facing = String(data.get('facing') || '').trim();
    const moveIn = String(data.get('move_in_year') || '').trim();
    if (!facing || !moveIn) throw new Error('勾选了飞星，请补全朝向与入住年份。');
    payload.house = { facing: /^[0-9]+(\.[0-9]+)?$/.test(facing) ? Number(facing) : facing, move_in_year: Number(moveIn) };
  }

  const partnerDate = String(data.get('partner_date') || '');
  if (engines.indexOf('yinyuan') >= 0 && !partnerDate) {
    throw new Error('勾选了姻缘，请补全对方的生日。');
  }
  if (partnerDate) {
    payload.partner = {
      gender: String(data.get('partner_gender') || '女'),
      birth: {
        date: partnerDate,
        time: String(data.get('partner_time') || '') || null
      }
    };
  }

  return payload;
}

function setLoading(loading) {
  submitBtn.disabled = loading;
  submitBtn.querySelector('.btn-label').textContent = loading ? '起盘中' : '起 盘';
  submitBtn.querySelector('.spinner').hidden = !loading;
}

function showFormError(message) {
  formError.textContent = message;
  formError.hidden = false;
}

function clearFormError() {
  formError.hidden = true;
  formError.textContent = '';
}

/* ------------------------------------------------------------------ */
/* 运行与状态                                                          */
/* ------------------------------------------------------------------ */

async function runCase() {
  clearFormError();
  let payload;
  try {
    payload = buildPayload();
  } catch (err) {
    showFormError(err.message);
    return;
  }

  setLoading(true);
  showLoading();
  resultError.hidden = true;
  try {
    const response = await fetch('/api/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const body = await response.json();
    if (!response.ok) {
      let detail = body && body.detail;
      if (Array.isArray(detail)) detail = detail.map(function (d) { return d.msg; }).join('；');
      throw new Error(detail || ('HTTP ' + response.status));
    }
    state.data = body;
    renderResults(body);
  } catch (err) {
    showRunError(err.message || '未知错误');
  } finally {
    setLoading(false);
  }
}

function showLoading() {
  resultEmpty.hidden = true;
  resultError.hidden = true;
  resultContent.hidden = false;
  document.getElementById('result-title').textContent = '正在起盘…';
  document.getElementById('result-meta').textContent = '本地脚本计算中，通常不到 1 秒';
  tabs.innerHTML = '';
  view.innerHTML = '<div class="loading"><span class="loading-bar"></span>正在排盘…</div>';
}

function showRunError(message) {
  resultEmpty.hidden = true;
  resultContent.hidden = true;
  resultError.hidden = false;
  resultErrorText.textContent = message;
}

function renderResults(data) {
  const available = ART_ORDER.filter(function (pair) {
    const item = data.results[pair[0]];
    return item && item.ok;
  });
  if (!available.length) {
    const errors = Object.keys(data.results).map(function (key) {
      return key + '：' + (data.results[key].error || '失败');
    }).join(String.fromCharCode(10));
    showRunError('所有流派都没有出盘。' + String.fromCharCode(10) + errors);
    return;
  }

  resultEmpty.hidden = true;
  resultError.hidden = true;
  resultContent.hidden = false;

  const caseData = data.case;
  document.getElementById('result-title').textContent = caseData.title || caseData.id;
  const okCount = available.length;
  document.getElementById('result-meta').textContent =
    '生成于 ' + (data.generated_at || '').replace('T', ' ').slice(0, 19) +
    ' · ' + okCount + ' 个流派出盘 · ' + (caseData.id || '');

  const requested = new URLSearchParams(window.location.search).get('tab');
  const validKeys = available.map(function (pair) { return pair[0]; }).concat(['prompt', 'report']);
  const initialKey = validKeys.indexOf(requested) >= 0 ? requested : available[0][0];

  const allTabs = available.concat([['prompt', '解读'], ['report', '报告']]);
  tabs.innerHTML = '';
  allTabs.forEach(function (pair) {
    const isActive = pair[0] === initialKey;
    const button = el('button', 'tab' + (isActive ? ' active' : ''), pair[1]);
    button.type = 'button';
    button.dataset.key = pair[0];
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-selected', isActive ? 'true' : 'false');
    button.addEventListener('click', function () { activateTab(pair[0]); });
    tabs.appendChild(button);
  });

  const failures = Object.keys(data.results).filter(function (key) {
    const item = data.results[key];
    return item && !item.ok && !item.skipped && key !== 'bazi_classic';
  });

  state.active = initialKey;
  state.interpretation = null;
  renderView(initialKey, failures);

  const panel = document.getElementById('result-panel');
  const rect = panel.getBoundingClientRect();
  if (rect.top < 0 || rect.top > window.innerHeight * 0.5 || rect.bottom < 200) {
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function activateTab(key) {
  if (state.active === key) return;
  state.active = key;
  $$('.tab', tabs).forEach(function (button) {
    const active = button.dataset.key === key;
    button.classList.toggle('active', active);
    button.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  renderView(key, []);
}

function renderView(key, failures) {
  if (!state.data) return;
  view.innerHTML = '';
  if (failures && failures.length) {
    const note = div('failure-note');
    note.textContent = '这些流派未出盘：' + failures.map(function (name) {
      return name + '（' + (state.data.results[name].error || '').split(String.fromCharCode(10))[0] + '）';
    }).join('；');
    view.appendChild(note);
  }
  if (key === 'prompt') {
    renderPromptTab();
    return;
  }
  if (key === 'report') {
    const reportText = reportWithInterpretation();
    const toolbar = div('prompt-toolbar');
    const copyButton = el('button', 'ghost', '复制 Markdown');
    copyButton.type = 'button';
    copyButton.addEventListener('click', function () { copyText(reportText, copyButton); });
    const downloadButton = el('button', 'ghost', '下载 .md');
    downloadButton.type = 'button';
    downloadButton.addEventListener('click', function () {
      downloadText(reportText, (state.data.case.id || 'ming-case') + '-report.md');
    });
    toolbar.appendChild(copyButton);
    toolbar.appendChild(downloadButton);
    view.appendChild(toolbar);
    const article = div('md');
    article.innerHTML = renderMarkdown(reportText);
    view.appendChild(article);
    return;
  }
  const data = state.data.results[key] && state.data.results[key].data;
  if (!data) {
    view.appendChild(div('subtle', '没有可展示的数据。'));
    return;
  }
  const renderers = {
    bazi: renderBazi,
    ziwei: renderZiwei,
    qimen: renderQimen,
    liuyao: renderLiuyao,
    tarot: renderTarot,
    feixing: renderFeixing,
    yinyuan: renderYinyuan
  };
  renderers[key](data);
}

/* ------------------------------------------------------------------ */
/* 八字                                                                */
/* ------------------------------------------------------------------ */

function renderBazi(d) {
  const root = div('');
  const labels = ['年柱', '月柱', '日柱', '时柱'];

  root.appendChild(sectionTitle('四柱'));
  const grid = div('pillars');
  (d.pillars || []).forEach(function (pillar, index) {
    const ganzhi = pillar.ganzhi || '';
    const gan = ganzhi.charAt(0);
    const zhi = ganzhi.charAt(1);
    const hidden = (pillar.hidden || []).map(function (h) {
      return '<span>' + esc(h.gan) + '·' + esc(h.shishen) + '</span>';
    }).join('');
    const card = div('pillar' + (index === 2 ? ' day' : ''));
    card.innerHTML =
      '<div class="pillar-label">' + labels[index] + '</div>' +
      '<div class="pillar-gz">' +
        '<span class="gan ' + elementClass(gan) + '">' + esc(gan) + '</span>' +
        '<span class="zhi ' + elementClass(zhi) + '">' + esc(zhi) + '</span>' +
      '</div>' +
      '<div class="pillar-shishen">' + esc(pillar.gan_shishen || '') + '</div>' +
      '<div class="hidden-stems">' + hidden + '</div>' +
      '<dl class="pillar-meta">' +
        '<div><dt>纳音</dt><dd>' + esc(pillar.nayin) + '</dd></div>' +
        '<div><dt>长生</dt><dd>' + esc(pillar.changsheng) + '</dd></div>' +
        '<div><dt>旬空</dt><dd>' + esc(pillar.xunkong) + '</dd></div>' +
      '</dl>';
    grid.appendChild(card);
  });
  root.appendChild(grid);

  const counts = d.wuxing_count || {};
  const hiddenCounts = d.wuxing_hidden || {};
  const keys = ['木', '火', '土', '金', '水'];
  let max = 1;
  keys.forEach(function (key) {
    max = Math.max(max, counts[key] || 0, hiddenCounts[key] || 0);
  });
  root.appendChild(sectionTitle('五行分布'));
  const wuxing = div('wuxing');
  keys.forEach(function (key) {
    const visible = counts[key] || 0;
    const hidden = hiddenCounts[key] || 0;
    const pct = Math.round((visible / max) * 100);
    wuxing.innerHTML +=
      '<div class="wx-row">' +
        '<span class="' + ELEMENT_CLASS[key] + '">' + key + '</span>' +
        '<span class="wx-bar"><i style="width:' + pct + '%;background:var(--' + ELEMENT_VAR[key] + ')"></i></span>' +
        '<span class="wx-val">' + visible + ' 明 / ' + hidden + ' 藏</span>' +
      '</div>';
  });
  root.appendChild(wuxing);

  const siling = d.siling || {};
  if (siling.jie) {
    const p = el('p', 'subtle', '月令：' + siling.jie + ' 后第 ' + siling.day_n + ' 天，司令 ' + (siling.ruler || '—'));
    p.style.marginTop = '10px';
    root.appendChild(p);
  }

  if (d.shensha && d.shensha.length) {
    root.appendChild(sectionTitle('神煞'));
    const row = div('tag-row');
    d.shensha.forEach(function (item) {
      const tag = div('tag');
      tag.innerHTML = '<b>' + esc(item.name) + '</b><span>' + esc((item.hits || []).join('、')) + '</span>';
      row.appendChild(tag);
    });
    root.appendChild(row);
  }

  if (d.tiaohou && d.tiaohou.passages && d.tiaohou.passages.length) {
    root.appendChild(sectionTitle('调候参考'));
    const quote = el('blockquote', '', d.tiaohou.passages[0].text || '');
    root.appendChild(quote);
    root.appendChild(div('subtle', '来源：' + (d.tiaohou.book || '') + '。只作原文参考，不代表旺衰结论。'));
  }

  if (d.dayun && d.dayun.length) {
    root.appendChild(sectionTitle('大运'));
    const row = div('dayun');
    const focusAge = d.focus && d.focus.age;
    d.dayun.forEach(function (run) {
      const startAge = run.start_age && run.start_age[0];
      const current = focusAge != null && startAge != null && focusAge >= startAge && focusAge < startAge + 10;
      const item = div('dayun-item' + (current ? ' current' : ''));
      item.innerHTML =
        '<b>' + esc(run.ganzhi) + '</b>' +
        '<span>' + (startAge == null ? '—' : startAge + ' 岁起') + '</span><br>' +
        '<span>' + esc(run.gan_shishen || '') + '</span>';
      row.appendChild(item);
    });
    root.appendChild(row);
  }

  if (d.focus) {
    root.appendChild(sectionTitle('关注流年'));
    const focus = d.focus;
    const card = div('focus-card');
    card.innerHTML =
      '<div><div class="k">年份</div><div class="v">' + esc(focus.year) + '</div></div>' +
      '<div><div class="k">干支</div><div class="v">' + esc(focus.ganzhi) + '</div></div>' +
      '<div><div class="k">虚岁</div><div class="v">' + esc(focus.age) + '</div></div>' +
      '<div><div class="k">十神</div><div class="v">' + esc(focus.gan_shishen) + '</div></div>' +
      '<div style="grid-column:1/-1"><div class="k">与原局关系</div><div class="v small">' +
        esc((focus.relations || []).join('；') || '无') + '</div></div>';
    root.appendChild(card);
  }

  if (d.warnings && d.warnings.length) {
    root.appendChild(div('subtle', '脚本警告：' + d.warnings.join('；')));
  }
  view.appendChild(root);
}

/* ------------------------------------------------------------------ */
/* 紫微                                                                */
/* ------------------------------------------------------------------ */

function renderZiwei(d) {
  const chart = d.chart || {};
  const root = div('');
  const byBranch = {};
  (chart.palaces || []).forEach(function (palace) { byBranch[palace.branch] = palace; });

  const layout = [
    ['巳', '午', '未', '申'],
    ['辰', null, null, '酉'],
    ['卯', null, null, '戌'],
    ['寅', '丑', '子', '亥']
  ];

  root.appendChild(sectionTitle('十二宫'));
  const wrap = div('ziwei-wrap');

  const center = div('zw-center');
  center.style.gridColumn = '2 / 4';
  center.style.gridRow = '2 / 4';
  const sihuaTags = (chart.year_sihua || []).map(function (item) {
    return '<span class="sihua sihua-' + esc(item.type) + '">' + esc(item.type.charAt(1)) + ' ' + esc(item.star) + '</span>';
  }).join(' ');
  center.innerHTML =
    '<div class="kv">五行局</div>' +
    '<div class="big">' + esc((chart.wuxing_ju && chart.wuxing_ju.name) || '—') + '</div>' +
    '<div class="kv">命主 ' + esc(chart.ming_zhu) + ' · 身主 ' + esc(chart.shen_zhu) + '</div>' +
    '<div class="kv">大限 ' + esc(chart.decadal_direction) + '</div>' +
    '<div class="tag-row" style="justify-content:center;margin-top:6px">' + sihuaTags + '</div>';
  wrap.appendChild(center);

  layout.forEach(function (row, r) {
    row.forEach(function (branch, c) {
      if (!branch) return;
      const palace = byBranch[branch];
      if (!palace) return;
      const cell = div('zw-cell' + (palace.name === '命宫' ? ' ming' : ''));
      cell.style.gridColumn = String(c + 1);
      cell.style.gridRow = String(r + 1);
      const majors = (palace.major_stars || []).map(function (star) {
        const sihua = star.sihua ? '<span class="sihua sihua-' + esc(star.sihua) + '">' + esc(star.sihua.charAt(1)) + '</span>' : '';
        return '<span class="star major">' + esc(star.name) +
          '<span class="bright"> ' + esc(star.brightness || '') + '</span>' + sihua + '</span>';
      }).join('');
      const minors = (palace.minor_stars || []).map(function (star) {
        return '<span class="star">' + esc(star.name) + '</span>';
      }).join('');
      const decade = palace.decadal || {};
      cell.innerHTML =
        '<div class="zw-head"><span>' + esc(branch) + '</span><span>' +
          (palace.is_shen_gong ? '身宫' : '') + '</span></div>' +
        '<div class="zw-name">' + esc(palace.name) + '</div>' +
        '<div class="zw-stars">' + majors + minors + '</div>' +
        '<div class="zw-foot">' + esc(decade.start_age) + '–' + esc(decade.end_age) + ' 岁</div>';
      wrap.appendChild(cell);
    });
  });
  root.appendChild(wrap);

  const horoscope = d.horoscope || {};
  const rows = [];
  if (horoscope.decadal) {
    rows.push([
      '大限', horoscope.decadal.ganzhi,
      horoscope.decadal.start_age + '–' + horoscope.decadal.end_age + ' 虚岁',
      horoscope.decadal.natal_palace,
      (horoscope.decadal.sihua || []).map(function (s) { return s.type + s.star; }).join('；')
    ]);
  }
  if (horoscope.yearly) {
    rows.push([
      '流年 ' + horoscope.yearly.ganzhi, String(horoscope.query_lunar_year || ''),
      '虚岁 ' + (horoscope.nominal_age || ''),
      horoscope.yearly.ming_on_natal_palace,
      (horoscope.yearly.sihua || []).map(function (s) { return s.type + s.star; }).join('；')
    ]);
  }
  if (rows.length) {
    root.appendChild(sectionTitle('大限 / 流年'));
    root.appendChild(div('', dataTable(['层级', '干支', '年龄', '命宫落宫', '四化'], rows)));
  }

  const check = chart.self_check || {};
  root.appendChild(div('subtle', '自检：十四主星 ' + (check.major_star_count || 0) + ' 颗，紫微在 ' +
    (check.ziwei_branch || '—') + '，' + (check.passed ? '通过' : '未通过') + '。'));

  view.appendChild(root);
}

/* ------------------------------------------------------------------ */
/* 奇门                                                                */
/* ------------------------------------------------------------------ */

const QIMEN_ORDER = [4, 9, 2, 3, 5, 7, 8, 1, 6];

function doorNature(door) {
  if (door === '开门' || door === '休门' || door === '生门') return '吉';
  if (door === '死门' || door === '惊门' || door === '伤门') return '凶';
  return '中';
}

function renderQimen(d) {
  const chart = d.chart || {};
  const root = div('');
  const info = div('tag-row');
  const items = [
    ['局', (chart.dun_type || '') + ' · ' + (chart.yuan || '') + ' · ' + (chart.ju_number || '') + ' 局'],
    ['值符', (chart.zhifu && chart.zhifu.star) || '—'],
    ['值使', (chart.zhishi && chart.zhishi.door) || '—'],
    ['空亡', (chart.kongwang || []).join('、') || '无'],
    ['节气', ((d.calendar && d.calendar.jieqi && d.calendar.jieqi.active_jie) || '—')]
  ];
  items.forEach(function (pair) {
    const tag = div('tag');
    tag.innerHTML = '<b>' + esc(pair[0]) + '</b><span>' + esc(pair[1]) + '</span>';
    info.appendChild(tag);
  });
  root.appendChild(info);

  const byNumber = {};
  (chart.palaces || []).forEach(function (palace) { byNumber[palace.palace] = palace; });

  root.appendChild(sectionTitle('九宫盘'));
  const grid = div('grid3');
  QIMEN_ORDER.forEach(function (number) {
    const palace = byNumber[number];
    if (!palace) return;
    if (palace.is_center) {
      const cell = div('qm-cell qm-center');
      cell.innerHTML =
        '<div class="qm-top"><span>中 ' + number + '</span><span>寄坤</span></div>' +
        '<div class="qm-mid"><span class="star-name">' + esc(palace.earth_stem || '') + '</span></div>' +
        '<div class="qm-stems"><span>地盘 · 中宫</span></div>';
      grid.appendChild(cell);
      return;
    }
    const nature = doorNature(palace.door);
    const cell = div('qm-cell');
    cell.innerHTML =
      '<div class="qm-top"><span>' + esc(palace.trigram) + number + ' 宫</span><span>' + esc(palace.god || '') + '</span></div>' +
      '<div class="qm-mid">' +
        '<span class="star-name">' + esc(palace.star || '—') + '</span>' +
        '<span class="door-name door-' + nature + '">' + esc(palace.door || '—') + '</span>' +
      '</div>' +
      '<div class="qm-stems"><span>天 ' + esc(palace.sky_stem || '—') + '</span><span>地 ' + esc(palace.earth_stem || '—') + '</span></div>';
    grid.appendChild(cell);
  });
  root.appendChild(grid);

  if (chart.detected_patterns && chart.detected_patterns.length) {
    root.appendChild(sectionTitle('格局'));
    const list = div('pattern-list');
    chart.detected_patterns.forEach(function (item) {
      const row = div('pattern');
      row.innerHTML = '<span class="nature nature-' + esc(item.nature) + '">' + esc(item.nature) + '</span>' +
        '<span><b>' + esc(item.name) + '</b> · ' + esc(item.detail) + '（' + esc(item.palace) + ' 宫）</span>';
      list.appendChild(row);
    });
    root.appendChild(list);
  }

  if (d.warnings && d.warnings.length) {
    root.appendChild(div('subtle', '脚本警告：' + d.warnings.join('；')));
  }
  view.appendChild(root);
}

/* ------------------------------------------------------------------ */
/* 六爻                                                                */
/* ------------------------------------------------------------------ */

function liuyaoLineLabel(line) {
  const names = ['初', '二', '三', '四', '五', '上'];
  const position = Number(line.position);
  const number = line.yin_yang === 'yang' ? '九' : '六';
  if (position === 1) return '初' + number;
  if (position === 6) return '上' + number;
  return number + names[position - 1];
}

function renderLiuyao(d) {
  const chart = d.chart || {};
  const primary = chart.primary || {};
  const changed = chart.changed || {};
  const palace = chart.palace || {};
  const four = chart.four_pillars || {};
  const root = div('');

  const info = div('tag-row');
  const items = [
    ['本卦', primary.name || '—'],
    ['变卦', changed.name || '无'],
    ['宫', (palace.gua || '—') + '宫 · ' + (palace.type || '—')],
    ['动爻', (chart.moving_lines || []).join('、') || '无'],
    ['旬空', (chart.xunkong || []).join('、') || '无']
  ];
  items.forEach(function (pair) {
    const tag = div('tag');
    tag.innerHTML = '<b>' + esc(pair[0]) + '</b><span>' + esc(pair[1]) + '</span>';
    info.appendChild(tag);
  });
  root.appendChild(info);

  root.appendChild(sectionTitle('六爻盘'));
  const changedByPosition = {};
  (changed.lines || []).forEach(function (line) { changedByPosition[line.position] = line; });
  const rows = [];
  (chart.lines || []).slice().sort(function (a, b) { return b.position - a.position; }).forEach(function (line) {
    const changedLine = changedByPosition[line.position] || {};
    let symbol = line.yin_yang === 'yang' ? '▬▬▬' : '▬ ▬';
    if (line.changing) symbol += line.changing_label === '老阳' ? ' ○' : ' ×';
    const changedText = line.changing && changedLine.najia
      ? changedLine.najia + ' ' + changedLine.relative : '';
    rows.push([
      liuyaoLineLabel(line),
      line.spirit,
      line.relative,
      line.najia,
      symbol,
      line.shi_ying || '',
      changedText
    ]);
  });
  root.appendChild(div('', dataTable(['爻位', '六神', '六亲', '纳甲', '本卦', '世应', '变卦'], rows)));
  root.appendChild(div('subtle', '四柱：' + (four.year || '') + ' ' + (four.month || '') + ' ' + (four.day || '') + ' ' + (four.hour || '') +
    ' · 月建 ' + (chart.month_branch || '—') + ' · seed ' + esc(d.seed)));

  if (d.text) {
    const details = document.createElement('details');
    details.className = 'fold';
    const summary = document.createElement('summary');
    summary.textContent = '装卦原文';
    const pre = el('pre', 'report-pre', d.text);
    details.appendChild(summary);
    details.appendChild(pre);
    root.appendChild(details);
  }

  root.appendChild(div('subtle', '六爻脚本只装卦，不代取用神；用神与吉凶需按所问之事另取。来源：' + (d.source || '')));
  view.appendChild(root);
}

/* ------------------------------------------------------------------ */
/* 塔罗                                                                */
/* ------------------------------------------------------------------ */

function tarotGlyph(name) {
  if (name.indexOf('权杖') === 0) return '杖';
  if (name.indexOf('圣杯') === 0) return '杯';
  if (name.indexOf('宝剑') === 0) return '剑';
  if (name.indexOf('星币') === 0) return '币';
  return '✦';
}

function renderTarot(d) {
  const root = div('');
  const info = div('tag-row');
  const items = [
    ['seed', String(d.seed)],
    ['time_factor', String(d.time_factor)],
    ['牌阵', d.spread_name || d.spread]
  ];
  items.forEach(function (pair) {
    const tag = div('tag');
    tag.innerHTML = '<b>' + esc(pair[0]) + '</b><span>' + esc(pair[1]) + '</span>';
    info.appendChild(tag);
  });
  root.appendChild(info);

  root.appendChild(sectionTitle('牌面'));
  const row = div('tarot-row');
  (d.cards || []).forEach(function (card) {
    const reversed = card.orientation === '逆位';
    let suit = 'major';
    if (card.card.indexOf('权杖') === 0) suit = '权杖';
    else if (card.card.indexOf('圣杯') === 0) suit = '圣杯';
    else if (card.card.indexOf('宝剑') === 0) suit = '宝剑';
    else if (card.card.indexOf('星币') === 0) suit = '星币';
    const node = div('tarot-card suit-' + suit + (reversed ? ' reversed' : ''));
    node.innerHTML =
      '<div class="tarot-pos">' + esc(card.position) + '</div>' +
      '<div class="tarot-glyph">' + tarotGlyph(card.card) + '</div>' +
      '<div class="tarot-name">' + esc(card.card) + '</div>' +
      '<div class="tarot-badges"><span>' + esc(card.orientation) + '</span><span>' +
        (card.is_major ? '大阿卡纳' : '小阿卡纳') + '</span></div>';
    row.appendChild(node);
  });
  root.appendChild(row);
  root.appendChild(div('subtle', '抽牌由脚本固定 seed 与 time_factor，可复现；牌义按 tarot-skill 的纪律由模型解读。'));
  view.appendChild(root);
}

/* ------------------------------------------------------------------ */
/* 飞星                                                                */
/* ------------------------------------------------------------------ */

function renderFeixing(d) {
  const chart = d.chart || {};
  const root = div('');
  const info = div('tag-row');
  const items = [
    ['元运', String(chart.yun) + ' 运'],
    ['坐向', (chart.sit || '') + ' / ' + (chart.facing || '')],
    ['度数', d.facing_deg == null ? '—' : String(d.facing_deg)],
    ['流年入中', String(d.annual_center == null ? '—' : d.annual_center)]
  ];
  items.forEach(function (pair) {
    const tag = div('tag');
    tag.innerHTML = '<b>' + esc(pair[0]) + '</b><span>' + esc(pair[1]) + '</span>';
    info.appendChild(tag);
  });
  root.appendChild(info);

  root.appendChild(sectionTitle('飞星盘'));
  const grid = div('grid3');
  const order = ['巽', '离', '坤', '震', '中', '兑', '艮', '坎', '乾'];
  const yun = chart.yunpan || {};
  const shan = chart.shan || {};
  const xiang = chart.xiang || {};
  order.forEach(function (key) {
    const cell = div('fx-cell');
    cell.innerHTML =
      '<div class="qm-top"><span>' + esc(key) + '</span><span>' + (chart.sit_palace === key || chart.face_palace === key ? '坐/向' : '') + '</span></div>' +
      '<div class="fx-nums">' +
        '<div><span>运</span><b>' + esc(yun[key]) + '</b></div>' +
        '<div><span>山</span><b>' + esc(shan[key]) + '</b></div>' +
        '<div><span>向</span><b>' + esc(xiang[key]) + '</b></div>' +
      '</div>';
    grid.appendChild(cell);
  });
  root.appendChild(grid);

  if (chart.patterns && chart.patterns.length) {
    root.appendChild(sectionTitle('盘式'));
    root.appendChild(div('subtle', chart.patterns.join('；')));
  }
  view.appendChild(root);
}

/* ------------------------------------------------------------------ */
/* 姻缘                                                                */
/* ------------------------------------------------------------------ */

function renderYinyuan(d) {
  const root = div('');
  const subject = d.subject || {};
  const partner = d.partner || {};
  const relation = d.relation || {};
  const label = relation.subtype || relation.label || '—';

  const match = div('match');
  const side = function (title, info) {
    const node = div('match-side');
    node.innerHTML =
      '<div class="k">' + esc(title) + '</div>' +
      '<div class="match-big ' + elementClass(info.branch) + '">' + esc(info.zodiac || '—') + '</div>' +
      '<div class="kv">' + esc(info.branch || '') + ' · ' + esc(info.date || '') + '</div>' +
      '<div class="kv subtle">' + esc(info.lunar_year_text || '') + '</div>';
    return node;
  };
  match.appendChild(side('你', subject));
  const middle = div('match-rel');
  middle.innerHTML =
    '<span class="match-badge">' + esc(label) + '</span>' +
    (relation.score == null ? '<span class="kv subtle">速查表：' + esc(relation.cell || '—') + '</span>'
      : '<span class="kv subtle">参考文献分档 ' + esc(relation.score) + '</span>');
  match.appendChild(middle);
  match.appendChild(side('对方', partner));
  root.appendChild(match);

  if (d.notes && d.notes.length) {
    root.appendChild(sectionTitle('原文摘录'));
    d.notes.forEach(function (note) {
      const quote = el('blockquote', '', note.pair + '：' + note.text);
      root.appendChild(quote);
    });
  }

  root.appendChild(div('subtle', (d.disclaimer || '') + ' 来源：' + (d.source || '')));
  view.appendChild(root);
}

/* ------------------------------------------------------------------ */
/* 剪贴板与下载                                                        */
/* ------------------------------------------------------------------ */

async function copyText(text, button) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
    }
    const original = button.textContent;
    button.textContent = '已复制';
    setTimeout(function () { button.textContent = original; }, 1600);
  } catch (err) {
    button.textContent = '复制失败';
  }
}

function downloadText(text, filename, mime) {
  const blob = new Blob([text], { type: (mime || 'text/markdown') + ';charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/* ------------------------------------------------------------------ */
/* 报告 Markdown 渲染（安全：先转义，再拼有限的几种结构）                */
/* ------------------------------------------------------------------ */

function inlineMd(text) {
  const escaped = esc(text).replace(/&lt;br&gt;/g, '<br>');
  const parts = escaped.split('**');
  let result = '';
  for (let i = 0; i < parts.length; i++) {
    result += i % 2 === 1 ? '<strong>' + parts[i] + '</strong>' : parts[i];
  }
  return result;
}

function splitTableRow(line) {
  let value = line.trim();
  if (value.charAt(0) === '|') value = value.slice(1);
  if (value.charAt(value.length - 1) === '|') value = value.slice(0, -1);
  const cells = [];
  let current = '';
  for (let i = 0; i < value.length; i++) {
    if (value.charAt(i) === '\\' && value.charAt(i + 1) === '|') {
      current += '|';
      i++;
    } else if (value.charAt(i) === '|') {
      cells.push(current);
      current = '';
    } else {
      current += value.charAt(i);
    }
  }
  cells.push(current);
  return cells.map(function (cell) { return cell.trim(); });
}

function isOrderedItem(line) {
  const dot = line.indexOf('. ');
  if (dot < 1) return false;
  for (let i = 0; i < dot; i++) {
    const code = line.charCodeAt(i);
    if (code < 48 || code > 57) return false;
  }
  return true;
}

function isMarkdownBlock(line) {
  return line.startsWith('#') || line.startsWith('>') || line.startsWith('|') ||
    line.startsWith('- ') || line.startsWith('* ') || line.startsWith('    ') ||
    isOrderedItem(line);
}

function renderMarkdown(markdown) {
  const lines = String(markdown || '').split(String.fromCharCode(10));
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }

    if (line.startsWith('    ')) {
      const code = [];
      while (i < lines.length && (lines[i].startsWith('    ') || !lines[i].trim())) {
        code.push(lines[i].slice(4));
        i++;
      }
      out.push('<pre class="md-code">' + esc(code.join(String.fromCharCode(10))) + '</pre>');
      continue;
    }

    if (line.startsWith('#')) {
      let level = 0;
      while (line.charAt(level) === '#') level++;
      const tag = 'h' + Math.min(level + 1, 4);
      out.push('<' + tag + '>' + inlineMd(line.slice(level).trim()) + '</' + tag + '>');
      i++;
      continue;
    }

    if (line.startsWith('>')) {
      const quote = [];
      while (i < lines.length && lines[i].startsWith('>')) {
        let text = lines[i].slice(1);
        if (text.charAt(0) === ' ') text = text.slice(1);
        quote.push(text);
        i++;
      }
      out.push('<blockquote>' + inlineMd(quote.join('<br>')) + '</blockquote>');
      continue;
    }

    if (line.startsWith('|')) {
      const rows = [];
      while (i < lines.length && lines[i].startsWith('|')) { rows.push(lines[i]); i++; }
      const cells = rows.map(splitTableRow);
      if (cells.length >= 2) {
        let html = '<div class="md-table-wrap"><table class="md-table"><thead><tr>';
        html += cells[0].map(function (cell) { return '<th>' + inlineMd(cell) + '</th>'; }).join('');
        html += '</tr></thead><tbody>';
        for (let r = 2; r < cells.length; r++) {
          html += '<tr>' + cells[r].map(function (cell) { return '<td>' + inlineMd(cell) + '</td>'; }).join('') + '</tr>';
        }
        html += '</tbody></table></div>';
        out.push(html);
      }
      continue;
    }

    if (line.startsWith('- ') || line.startsWith('* ')) {
      const items = [];
      while (i < lines.length && (lines[i].startsWith('- ') || lines[i].startsWith('* '))) {
        items.push(lines[i].slice(2));
        i++;
      }
      out.push('<ul>' + items.map(function (item) { return '<li>' + inlineMd(item) + '</li>'; }).join('') + '</ul>');
      continue;
    }

    if (isOrderedItem(line)) {
      const items = [];
      while (i < lines.length && isOrderedItem(lines[i])) {
        items.push(lines[i].slice(lines[i].indexOf('. ') + 2));
        i++;
      }
      out.push('<ol>' + items.map(function (item) { return '<li>' + inlineMd(item) + '</li>'; }).join('') + '</ol>');
      continue;
    }

    const paragraph = [];
    while (i < lines.length && lines[i].trim() && !isMarkdownBlock(lines[i])) {
      paragraph.push(lines[i].trim());
      i++;
    }
    if (paragraph.length) {
      out.push('<p>' + inlineMd(paragraph.join(' ')) + '</p>');
    } else {
      out.push('<p>' + inlineMd(line.trim()) + '</p>');
      i++;
    }
  }
  return out.join(String.fromCharCode(10));
}

/* ------------------------------------------------------------------ */
/* 解读 tab：默认收起提示词，可调用已配置的 LLM                          */
/* ------------------------------------------------------------------ */

function reportWithInterpretation() {
  const report = state.data.report || '';
  if (!state.interpretation) return report;
  const marker = '> 尚未生成解读';
  const markerIndex = report.indexOf(marker);
  if (markerIndex < 0) return report;
  const appendixIndex = report.indexOf('## 十、附录');
  const head = appendixIndex >= 0 ? report.slice(0, appendixIndex) : report;
  const tail = appendixIndex >= 0 ? report.slice(appendixIndex) : '';
  const headMarker = head.indexOf(marker);
  if (headMarker < 0) return report;
  return head.slice(0, headMarker) + state.interpretation.text.trim() + String.fromCharCode(10, 10) + tail;
}

function paintInterpretation(box) {
  box.innerHTML = '';
  if (!state.interpretation) {
    box.appendChild(div('subtle', state.llm && state.llm.configured
      ? '点「生成解读」，由已配置的模型基于这份盘面写；结果只作参考。'
      : '还没有解读。展开下方提示词，可复制给任意 LLM。'));
    return;
  }
  const head = div('prompt-result-head');
  const model = state.interpretation.model || state.interpretation.provider || 'LLM';
  head.appendChild(el('span', 'subtle', '生成自 ' + model));
  const copy = el('button', 'ghost', '复制解读');
  copy.type = 'button';
  copy.addEventListener('click', function () {
    copyText(state.interpretation.text || '', copy);
  });
  head.appendChild(copy);
  box.appendChild(head);
  const article = div('md');
  article.innerHTML = renderMarkdown(state.interpretation.text || '');
  box.appendChild(article);
}

async function generateInterpretation(prompt, button, box) {
  const original = button.textContent;
  button.disabled = true;
  button.textContent = '生成中…';
  box.innerHTML = '';
  const loading = div('loading');
  loading.innerHTML = '<span class="loading-bar"></span>正在生成解读…';
  box.appendChild(loading);
  try {
    const response = await fetch('/api/interpret', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: prompt })
    });
    const body = await response.json();
    if (!response.ok) throw new Error(body.detail || ('HTTP ' + response.status));
    state.interpretation = body;
    paintInterpretation(box);
  } catch (err) {
    box.innerHTML = '';
    box.appendChild(el('p', 'prompt-error', err.message || '生成失败'));
  } finally {
    button.disabled = false;
    button.textContent = original;
  }
}

function renderPromptTab() {
  const prompt = state.data.prompt || '';
  const root = div('');
  const toolbar = div('prompt-toolbar');
  const canGenerate = state.llm && state.llm.configured;
  const box = div('prompt-result');

  if (canGenerate) {
    const generateButton = el('button', 'ghost generate-btn', '生成解读');
    generateButton.type = 'button';
    generateButton.addEventListener('click', function () {
      generateInterpretation(prompt, generateButton, box);
    });
    toolbar.appendChild(generateButton);
  }

  const copyButton = el('button', 'ghost', '复制提示词');
  copyButton.type = 'button';
  copyButton.addEventListener('click', function () { copyText(prompt, copyButton); });
  toolbar.appendChild(copyButton);

  const downloadButton = el('button', 'ghost', '下载 .md');
  downloadButton.type = 'button';
  downloadButton.addEventListener('click', function () {
    downloadText(prompt, (state.data.case.id || 'ming-case') + '-prompt.md');
  });
  toolbar.appendChild(downloadButton);

  if (canGenerate) {
    toolbar.appendChild(el('span', 'subtle', '已连接 ' + (state.llm.model || state.llm.provider) + '；生成结果只读盘面。'));
  } else {
    toolbar.appendChild(el('span', 'subtle', '未配置 LLM：展开提示词，复制给任意模型。'));
  }

  root.appendChild(toolbar);
  root.appendChild(box);
  paintInterpretation(box);

  const details = document.createElement('details');
  details.className = 'fold prompt-details';
  const summary = document.createElement('summary');
  summary.textContent = '查看提示词（' + prompt.length + ' 字）';
  details.appendChild(summary);
  details.appendChild(el('pre', 'report-pre prompt-pre', prompt));
  root.appendChild(details);

  view.appendChild(root);
}

/* ------------------------------------------------------------------ */
/* 示例数据                                                            */
/* ------------------------------------------------------------------ */

async function loadDemo(thenRun, caseId) {
  try {
    const id = caseId || 'demo-001';
    const response = await fetch('/api/demo?case=' + encodeURIComponent(id));
    if (!response.ok) throw new Error('示例案例不可用');
    const demo = await response.json();
    state.presetId = demo.id || id;
    field('name').value = (demo.subject && demo.subject.name) || '';
    field('gender').value = (demo.subject && demo.subject.gender) || '男';
    field('date').value = demo.subject.birth.date || '';
    field('time').value = demo.subject.birth.time || '';
    field('place').value = demo.subject.birth.place || '';
    field('question').value = (demo.question && demo.question.text) || '';
    field('qtype').value = (demo.question && demo.question.type) || '综合';
    field('asked_at').value = demo.question && demo.question.asked_at ? demo.question.asked_at.slice(0, 16) : defaultAskedAt();
    document.getElementById('house_on').checked = false;
    field('facing').value = '';
    field('move_in_year').value = '';
    field('partner_date').value = '';
    field('partner_time').value = '';

    const engines = ['bazi', 'ziwei', 'qimen', 'liuyao', 'tarot'];
    if (demo.house) {
      field('facing').value = demo.house.facing;
      field('move_in_year').value = demo.house.move_in_year;
      document.getElementById('house_on').checked = true;
      document.getElementById('house-fold').open = true;
      engines.push('feixing');
    }
    if (demo.partner) {
      field('partner_gender').value = demo.partner.gender || '女';
      field('partner_date').value = (demo.partner.birth && demo.partner.birth.date) || '';
      field('partner_time').value = (demo.partner.birth && demo.partner.birth.time) || '';
      document.getElementById('partner-fold').open = true;
      engines.push('yinyuan');
    }
    $$('input[name="engine"]').forEach(function (input) {
      input.checked = engines.indexOf(input.value) >= 0;
    });
    if (thenRun) await runCase();
    else form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    if (thenRun) showRunError(err.message);
    else showFormError(err.message);
  }
}

/* ------------------------------------------------------------------ */
/* 绑定                                                                */
/* ------------------------------------------------------------------ */

function init() {
  initTheme();
  checkHealth();

  field('asked_at').value = defaultAskedAt();
  document.getElementById('house_on').addEventListener('change', function (event) {
    const fold = document.getElementById('house-fold');
    if (event.target.checked) fold.open = true;
  });

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    runCase();
  });

  document.getElementById('load-demo').addEventListener('click', function () { loadDemo(false); });
  document.getElementById('empty-demo').addEventListener('click', function () { loadDemo(true); });
  document.getElementById('retry-btn').addEventListener('click', function () { runCase(); });

  document.getElementById('download-report').addEventListener('click', function () {
    if (!state.data) return;
    downloadText(reportWithInterpretation(), (state.data.case.id || 'ming-case') + '-report.md');
  });

  document.getElementById('download-case').addEventListener('click', function () {
    if (!state.data) return;
    downloadText(JSON.stringify(state.data.case, null, 2),
      (state.data.case.id || 'ming-case') + '.json', 'application/json');
  });

  // 可分享的演示链接：/?demo=1 或 /?demo=2 自动载入示例并起盘。
  const params = new URLSearchParams(window.location.search);
  if (params.get('debug') === '1') {
    setTimeout(function () {
      const wide = [];
      document.querySelectorAll('*').forEach(function (node) {
        const rect = node.getBoundingClientRect();
        if (rect.right > window.innerWidth + 1) {
          wide.push(node.tagName + '.' + String(node.className) + '=' + Math.round(rect.right));
        }
      });
      const pre = document.createElement('pre');
      pre.id = 'debug-info';
      const checked = $$('input[name="engine"]:checked').map(function (input) { return input.value; });
      pre.textContent = 'inner=' + window.innerWidth + ' scroll=' + document.documentElement.scrollWidth +
        ' body=' + document.body.scrollWidth + ' checked=' + checked.join(',') +
        String.fromCharCode(10) + wide.slice(0, 24).join(String.fromCharCode(10));
      document.body.appendChild(pre);
    }, 1800);
  }
  const demoParam = params.get('demo');
  if (demoParam) {
    let caseId = 'demo-001';
    if (demoParam !== '1') {
      caseId = demoParam.indexOf('demo-') === 0 ? demoParam : 'demo-' + String(demoParam).padStart(3, '0');
    }
    loadDemo(true, caseId);
  }
}

init();
