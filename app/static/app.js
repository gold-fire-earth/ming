/* ming · 前端入口
   只负责：状态、表单、起盘、tab、解读、下载。
   七术怎么画，交给 js/arts/*。 */

import { $, $$, div, el, esc } from './js/dom.js';
import { state } from './js/state.js';
import { renderMarkdown } from './js/markdown.js';
import { renderers } from './js/arts/index.js';
import { buildRitual, drawHero } from './js/atlas.js';
import { start as startAmbient, stop as stopAmbient } from './js/audio.js';

const ART_ORDER = [
  ['bazi', '八字'],
  ['ziwei', '紫微'],
  ['qimen', '奇门'],
  ['liuyao', '六爻'],
  ['tarot', '塔罗'],
  ['feixing', '飞星'],
  ['yinyuan', '姻缘']
];

const ENGINE_KEY = 'ming-engines';
const ENGINE_PRESETS = {
  common: ['bazi', 'ziwei', 'qimen', 'liuyao', 'tarot'],
  all: ['bazi', 'ziwei', 'qimen', 'liuyao', 'tarot', 'feixing', 'yinyuan'],
  none: []
};

const GATE_LINES = [
  ['星汉灿烂', '若出其里', '曹操《观沧海》'],
  ['迢迢牵牛星', '皎皎河汉女', '《古诗十九首》'],
  ['天阶夜色凉如水', '卧看牵牛织女星', '杜牧《秋夕》'],
  ['观乎天文', '以察时变', '《周易·贲卦》']
];

const RITUAL_STEPS = [
  ['布盘', '立四柱、起大运'],
  ['定局', '排九宫、取八门'],
  ['观象', '布星曜、安十二宫'],
  ['起运', '配流年、写报告']
];

const form = $('#case-form');
const tabs = $('#tabs');
const view = $('#view');
const submitBtn = $('#submit-btn');
const stepRail = $('#step-rail');
const stepBack = $('#step-back');
const formError = $('#form-error');
const resultEmpty = $('#result-empty');
const resultContent = $('#result-content');
const resultError = $('#result-error');
const resultErrorText = $('#result-error-text');
const ritual = $('#ritual');

const field = (name) => form.elements[name];

const STEP_LABELS = {
  subject: '对象',
  engines: '流派',
  question: '所问',
  house: '住宅',
  partner: '对方'
};
const STEP_NUMERALS = ['一', '二', '三', '四', '五'];
const QUESTION_ENGINES = ['qimen', 'liuyao', 'tarot'];
const BIRTH_ENGINES = ['bazi', 'ziwei', 'yinyuan'];
let currentStep = 'subject';
let visitedSteps = new Set();

/* 门页：点烛入场 ------------------------------------------------------ */

let gateTimer = 0;
let gateIndex = 0;

function paintGateLine(index, animate) {
  const title = $('#gate-title');
  const poem = $('#gate-poem');
  if (!title) return;
  const [first, second, source] = GATE_LINES[index % GATE_LINES.length];
  const apply = () => {
    title.innerHTML = `<span>${first}</span><span>${second}</span>`;
    const sourceNode = $('#gate-source');
    if (sourceNode) sourceNode.textContent = source;
  };
  if (!animate || !poem) {
    apply();
    return;
  }
  poem.classList.add('is-out');
  window.setTimeout(() => {
    apply();
    poem.classList.remove('is-out');
  }, 720);
}

/* 光标本身是光源：跟随指针，点下时把星野点亮 */

const SOUND_KEY = 'ming-sound';

function soundEnabled() {
  try {
    return localStorage.getItem(SOUND_KEY) === '1';
  } catch (err) {
    return false;
  }
}

function setSound(on, gesture) {
  try {
    localStorage.setItem(SOUND_KEY, on ? '1' : '0');
  } catch (err) {
    /* 隐私模式忽略 */
  }
  document.body.classList.toggle('is-sound', on);
  const button = $('#sound-toggle');
  if (button) button.setAttribute('aria-pressed', on ? 'true' : 'false');
  if (!on) {
    stopAmbient();
    return;
  }
  if (gesture) startAmbient();
}

function initLumen() {
  const lumen = $('#lumen');
  const gate = $('#gate');
  if (!lumen || !gate) return;

  const pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  const target = { ...pointer };
  let frame = 0;

  const step = () => {
    pointer.x += (target.x - pointer.x) * 0.22;
    pointer.y += (target.y - pointer.y) * 0.22;
    lumen.style.transform = `translate3d(${pointer.x}px, ${pointer.y}px, 0)`;
    const settled = Math.abs(target.x - pointer.x) < 0.4 && Math.abs(target.y - pointer.y) < 0.4;
    frame = settled ? 0 : window.requestAnimationFrame(step);
  };

  gate.addEventListener('pointermove', (event) => {
    lumen.classList.add('is-live');
    target.x = event.clientX;
    target.y = event.clientY;
    if (!frame) frame = window.requestAnimationFrame(step);
  });

  gate.addEventListener('pointerleave', () => lumen.classList.remove('is-hot'));
  const cta = $('#gate-cta');
  if (cta) {
    cta.addEventListener('pointerenter', () => lumen.classList.add('is-hot'));
    cta.addEventListener('pointerleave', () => lumen.classList.remove('is-hot'));
  }

  step();
}

function initDial() {
  const gate = $('#gate');
  const art = $('#gate-art');
  if (!gate || !art) return;
  let timer = 0;

  const light = () => {
    gate.classList.add('is-lit');
    window.clearTimeout(timer);
    timer = window.setTimeout(() => gate.classList.remove('is-lit'), 1800);
  };

  gate.addEventListener('pointermove', (event) => {
    if (event.clientX > window.innerWidth * 0.42) {
      gate.classList.add('is-lit');
    } else {
      gate.classList.remove('is-lit');
    }
  });

  gate.addEventListener('pointerleave', () => gate.classList.remove('is-lit'));
  gate.addEventListener('pointerdown', (event) => {
    if (event.clientX > window.innerWidth * 0.42) light();
  });
}

function enterApp(origin, immediate) {
  const gate = $('#gate');
  const app = $('#app');
  const flare = $('#flare');
  if (!gate || !app || !app.hidden) return;

  if (soundEnabled()) startAmbient();

  const finish = () => {
    gate.hidden = true;
    gate.classList.remove('is-charging', 'is-out');
    document.body.classList.remove('is-gate', 'is-transition');
    window.scrollTo({ top: 0, behavior: 'auto' });
    const lumen = $('#lumen');
    if (lumen) lumen.classList.remove('is-live');
  };

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (immediate || reduced || !flare) {
    app.hidden = false;
    finish();
    return;
  }

  const x = origin && origin.x ? origin.x : window.innerWidth / 2;
  const y = origin && origin.y ? origin.y : window.innerHeight / 2;

  // 应用先藏在门页底下，等光最亮的一刻再显影
  document.body.classList.add('is-transition');
  app.hidden = false;

  flare.style.setProperty('--x', x + 'px');
  flare.style.setProperty('--y', y + 'px');
  flare.classList.add('is-on');
  gate.classList.add('is-charging');

  // 光最亮的一刻切页：门页直接收起，应用在夜色里继续淡入
  window.setTimeout(() => {
    gate.hidden = true;
    document.body.classList.remove('is-transition');
    app.classList.add('is-revealing');
  }, 420);
  window.setTimeout(finish, 900);
  window.setTimeout(() => flare.classList.remove('is-on'), 1500);
}

/* 单主题：墨夜 ------------------------------------------------------ */

function initTheme() {
  document.documentElement.dataset.theme = 'dark';
}

/* 健康检查 ------------------------------------------------------------ */

async function checkHealth() {
  const box = $('#health');
  const text = $('#health-text');
  try {
    const response = await fetch('/api/health');
    const body = await response.json();
    state.llm = body.llm || { configured: false };
    if (!response.ok || !body.ready) throw new Error('bad');
    box.classList.add('ok');
    text.textContent = state.llm.configured ? '引擎就绪 · 可生成解读' : '引擎就绪 · 解读未配置';
  } catch (err) {
    box.classList.add('bad');
    text.textContent = '后端未连接';
  }
}

/* 表单 ---------------------------------------------------------------- */

const pad = (value) => String(value).padStart(2, '0');

function defaultAskedAt() {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

function selectedEngines() {
  return $$('input[name="engine"]:checked').map((input) => input.value);
}

function stepsForEngines(engines = selectedEngines()) {
  const steps = [];
  if (!engines.length || engines.some((key) => BIRTH_ENGINES.includes(key))) steps.push('subject');
  steps.push('engines');
  if (engines.some((key) => QUESTION_ENGINES.includes(key))) steps.push('question');
  if (engines.includes('feixing')) steps.push('house');
  if (engines.includes('yinyuan')) steps.push('partner');
  return steps;
}

let autoLocatePending = false;

async function autoLocate() {
  const place = field('place');
  const longitude = field('longitude');
  const status = $('#geo-status');
  if (!place || !longitude || !status) return;
  const query = place.value.trim();
  if (longitude.value.trim()) {
    if (longitude.dataset.auto === '1') {
      status.textContent = '已自动补经度 ' + Number(longitude.value).toFixed(2) +
        (longitude.dataset.autoName ? '（' + longitude.dataset.autoName + '）' : '') + '，按真太阳时；可手动改。';
    } else {
      status.textContent = '已使用手动经度；留空才会自动查询。';
    }
    return;
  }
  if (!query) {
    status.textContent = '填出生地后自动查经度；未填则按北京时间。';
    return;
  }
  if (autoLocatePending) return;
  autoLocatePending = true;
  status.textContent = '正在按出生地查经度…';
  try {
    const response = await fetch('/api/geo?q=' + encodeURIComponent(query));
    const body = await response.json();
    if (!response.ok) throw new Error(body.detail || '未匹配到地名');
    longitude.value = Number(body.longitude).toFixed(2);
    longitude.dataset.auto = '1';
    longitude.dataset.autoName = body.name || query;
    status.textContent = '已自动补经度 ' + Number(body.longitude).toFixed(2) +
      '（' + (body.name || query) + '），按真太阳时；可手动改。';
  } catch (err) {
    status.textContent = '未自动匹配到出生地：' + (err.message || err) + '；留空按北京时间。';
  } finally {
    autoLocatePending = false;
  }
}

function refreshBaziOptions() {
  const box = $('#bazi-options');
  if (!box) return;
  box.hidden = !selectedEngines().includes('bazi');
  if (!box.hidden && !autoLocatePending) void autoLocate();
}

function refreshQimenFields() {
  const box = $('#qimen-interview');
  if (!box) return;
  const isQimen = selectedEngines().includes('qimen');
  box.hidden = !isQimen || currentStep !== 'question';
  const target = $('#qimen-target-field');
  if (target) target.hidden = field('qtype').value !== '感情';
  const self = $('#qimen-self-field');
  if (self) self.hidden = !isQimen || stepsForEngines().includes('subject');
  if (isQimen) {
    const city = field('question_city');
    const place = field('place');
    if (city && !city.value.trim() && place && place.value.trim()) {
      city.value = place.value.trim();
    }
  }
}

function refreshSteps() {
  const steps = stepsForEngines();
  if (!steps.includes(currentStep)) currentStep = 'engines';

  const current = steps.indexOf(currentStep);
  stepRail.replaceChildren();
  steps.forEach((key, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'step-tab';
    button.dataset.step = key;
    button.innerHTML = '<b>' + STEP_NUMERALS[index] + '</b><span>' + STEP_LABELS[key] + '</span>';
    button.classList.toggle('is-current', key === currentStep);
    button.classList.toggle('is-done', visitedSteps.has(key) && key !== currentStep);
    button.disabled = index > current && !visitedSteps.has(key);
    if (key === currentStep) button.setAttribute('aria-current', 'step');
    button.addEventListener('click', () => {
      if (button.disabled) return;
      currentStep = key;
      refreshSteps();
    });
    stepRail.appendChild(button);
  });

  $$('.step-page').forEach((page) => {
    page.hidden = page.dataset.step !== currentStep;
  });

  stepBack.disabled = current <= 0;
  const label = submitBtn.querySelector('.btn-label');
  if (label && submitBtn.querySelector('.spinner').hidden) {
    label.textContent = current === steps.length - 1 ? '起 盘' : '下一步';
  }

  const hints = {
    subject: '先落生辰；时间不确定可以留空。',
    engines: '只勾你想看的流派；后面的页会按选择出现。',
    question: '奇门、六爻、塔罗需要一句所问和起问时间。',
    house: '飞星需要向首与入住年份，不记录具体地址。',
    partner: '姻缘只看对方生辰，生肖配对不替代合八字。'
  };
  const hint = $('#step-hint');
  if (hint) hint.textContent = hints[currentStep] || '';
  refreshBaziOptions();
  refreshQimenFields();
}

function validateStep(key) {
  clearFormError();
  const fail = (message, name) => {
    showFormError(message);
    const node = field(name);
    if (node && node.focus) node.focus();
    return false;
  };

  if (key === 'engines' && !selectedEngines().length) {
    return fail('至少勾选一个流派。', 'engine');
  }

  if (key === 'question') {
    if (!String(field('question').value || '').trim()) {
      return fail('写一句眼下想问的事。', 'question');
    }
    if (!field('asked_at').value) field('asked_at').value = defaultAskedAt();
    if (selectedEngines().includes('qimen')) {
      if (!String(field('question_city').value || '').trim()) {
        return fail('奇门需要起局城市；写不下具体地点，至少写到市。', 'question_city');
      }
    }
  }

  if (key === 'house') {
    const facing = String(field('facing').value || '').trim();
    const moveIn = String(field('move_in_year').value || '').trim();
    if (!facing) return fail('飞星需要向首，填度数或山名都可以。', 'facing');
    if (!moveIn) return fail('飞星需要入住年份。', 'move_in_year');
    const year = Number(moveIn);
    if (!Number.isInteger(year) || year < 1900 || year > 2100) {
      return fail('入住年份请填 1900–2100 之间的整数。', 'move_in_year');
    }
  }

  if (key === 'partner' && !String(field('partner_date').value || '').trim()) {
    return fail('姻缘需要对方生日。', 'partner_date');
  }

  return true;
}

function handlePrimary() {
  if (submitBtn.disabled) return;
  const steps = stepsForEngines();
  const last = steps[steps.length - 1];
  if (!validateStep(currentStep)) return;
  if (currentStep !== last) {
    visitedSteps.add(currentStep);
    currentStep = steps[steps.indexOf(currentStep) + 1];
    refreshSteps();
    return;
  }
  runCase();
}

function syncEngines(save) {
  $$('.engine input').forEach((input) => {
    const label = input.closest('.engine');
    if (label) label.classList.toggle('is-on', input.checked);
  });
  if (save) storeEngines();
}

function applyEngines(list) {
  const picked = new Set(list);
  $$('input[name="engine"]').forEach((input) => {
    input.checked = picked.has(input.value);
  });
  syncEngines();
}

function readStoredEngines() {
  try {
    const raw = localStorage.getItem(ENGINE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) ? parsed : null;
  } catch (err) {
    return null;
  }
}

function storeEngines() {
  try {
    localStorage.setItem(ENGINE_KEY, JSON.stringify(selectedEngines()));
  } catch (err) {
    /* 隐私模式忽略 */
  }
}

function buildPayload() {
  const data = new FormData(form);
  const question = String(data.get('question') || '').trim() || '看盘';
  const engines = selectedEngines();
  if (!engines.length) throw new Error('至少勾选一个流派。');

  const usesSubject = stepsForEngines().includes('subject');
  const date = String(data.get('date') || '');
  if (usesSubject && !date) throw new Error('请填写阳历生日。');
  const name = usesSubject ? String(data.get('name') || '').trim() : '';
  const gender = usesSubject
    ? String(data.get('gender') || '男')
    : String(data.get('qimen_self_gender') || data.get('gender') || '男');
  const longitudeText = String(data.get('longitude') || '').trim();
  const longitude = longitudeText ? Number(longitudeText) : null;
  if (longitudeText && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)) {
    throw new Error('经度请填 -180 到 180 之间的数字，例如 108.93。');
  }

  const payload = {
    id: state.presetId || null,
    title: (name || '求测者') + ' · ' + question,
    subject: {
      name: name || null,
      gender,
      birth: {
        date: usesSubject ? date : null,
        time: usesSubject ? (String(data.get('time') || '') || null) : null,
        place: usesSubject ? (String(data.get('place') || '').trim() || null) : null,
        longitude: usesSubject ? longitude : null,
        zi_rule: String(data.get('zi_rule') || 'next')
      }
    },
    question: {
      text: question,
      type: String(data.get('qtype') || '综合'),
      asked_at: String(data.get('asked_at') || '') || null,
      city: String(data.get('question_city') || '').trim() || null,
      goal: String(data.get('qimen_goal') || '').trim() || null,
      stage: String(data.get('qimen_stage') || '').trim() || null,
      mode: String(data.get('qimen_mode') || 'brief'),
      target_gender: String(data.get('qimen_target_gender') || '') || null
    },
    tarot: { spread: 'three' },
    engines
  };

  if (engines.includes('feixing')) {
    const facing = String(data.get('facing') || '').trim();
    const moveIn = String(data.get('move_in_year') || '').trim();
    if (!facing || !moveIn) throw new Error('勾选了飞星，请补全向首与入住年份。');
    payload.house = {
      facing: /^[0-9]+(\.[0-9]+)?$/.test(facing) ? Number(facing) : facing,
      move_in_year: Number(moveIn)
    };
  }

  const partnerDate = String(data.get('partner_date') || '');
  if (engines.indexOf('yinyuan') >= 0 && !partnerDate) {
    throw new Error('勾选了姻缘，请补全对方的生日。');
  }
  if (partnerDate) {
    payload.partner = {
      gender: String(data.get('partner_gender') || '女'),
      birth: { date: partnerDate, time: String(data.get('partner_time') || '') || null }
    };
  }

  return payload;
}

function setLoading(loading) {
  submitBtn.disabled = loading;
  const steps = stepsForEngines();
  const isLast = currentStep === steps[steps.length - 1];
  submitBtn.querySelector('.btn-label').textContent = loading ? '起盘中' : (isLast ? '起 盘' : '下一步');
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

/* 起盘 ---------------------------------------------------------------- */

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
  showRitual();
  const startedAt = performance.now();
  try {
    const response = await fetch('/api/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const body = await response.json();
    if (!response.ok) {
      let detail = body && body.detail;
      if (Array.isArray(detail)) detail = detail.map((item) => item.msg).join('；');
      throw new Error(detail || `HTTP ${response.status}`);
    }
    const elapsed = performance.now() - startedAt;
    if (elapsed < 1100) await wait(1100 - elapsed);
    stopRitual();
    state.data = body;
    renderResults(body);
  } catch (err) {
    stopRitual();
    showRunError(err.message || '未知错误');
  } finally {
    setLoading(false);
  }
}

let ritualTimer = 0;
let ritualIndex = 0;

function setRitualStep(index) {
  const [title, sub] = RITUAL_STEPS[index % RITUAL_STEPS.length];
  const step = $('#ritual-step');
  step.textContent = title;
  $('#ritual-sub').textContent = sub;
  $$('#ritual-dots i').forEach((dot, i) => {
    dot.classList.toggle('on', i === index % RITUAL_STEPS.length);
  });
  step.classList.remove('step-in');
  void step.offsetWidth;
  step.classList.add('step-in');
}

function showRitual() {
  resultEmpty.hidden = true;
  resultContent.hidden = true;
  resultError.hidden = true;
  ritual.hidden = false;
  const panel = $('#result-panel');
  const rect = panel.getBoundingClientRect();
  if (rect.top > window.innerHeight * 0.55 || rect.bottom < 0) {
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  ritualIndex = 0;
  setRitualStep(0);
  window.clearInterval(ritualTimer);
  ritualTimer = window.setInterval(() => {
    ritualIndex += 1;
    setRitualStep(ritualIndex);
  }, 620);
}

function stopRitual() {
  window.clearInterval(ritualTimer);
  ritualTimer = 0;
  ritual.hidden = true;
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function showRunError(message) {
  stopRitual();
  resultEmpty.hidden = true;
  resultContent.hidden = true;
  resultError.hidden = false;
  resultErrorText.textContent = message;
}

function renderResults(data) {
  const available = ART_ORDER.filter(([key]) => {
    const item = data.results[key];
    return item && item.ok;
  });

  if (!available.length) {
    const lines = Object.keys(data.results).map((key) => `${key}：${data.results[key].error || '失败'}`);
    showRunError('所有流派都没有出盘。\n' + lines.join('\n'));
    return;
  }

  stopRitual();
  resultEmpty.hidden = true;
  resultError.hidden = true;
  resultContent.hidden = false;

  const caseData = data.case || {};
  $('#result-title').textContent = caseData.title || caseData.id || '盘';
  $('#result-meta').textContent =
    '生成于 ' + String(data.generated_at || '').replace('T', ' ').slice(0, 19) +
    ' · ' + available.length + ' 个流派出盘';

  const requested = new URLSearchParams(window.location.search).get('tab');
  const keys = available.map(([key]) => key).concat(['prompt', 'report']);
  const initialKey = keys.indexOf(requested) >= 0 ? requested : available[0][0];

  const allTabs = available.concat([['prompt', '解读'], ['report', '报告']]);
  tabs.replaceChildren();
  allTabs.forEach(([key, label]) => {
    const button = el('button', 'tab' + (key === initialKey ? ' active' : ''), label);
    button.type = 'button';
    button.dataset.key = key;
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-selected', key === initialKey ? 'true' : 'false');
    button.tabIndex = key === initialKey ? 0 : -1;
    button.addEventListener('click', () => activateTab(key));
    tabs.appendChild(button);
  });

  const failures = Object.keys(data.results).filter((key) => {
    const item = data.results[key];
    return item && !item.ok && !item.skipped && key !== 'bazi_classic';
  });

  state.active = initialKey;
  state.interpretation = null;
  renderView(initialKey, failures);
  syncEngines();

  const panel = $('#result-panel');
  const rect = panel.getBoundingClientRect();
  if (rect.top < 0 || rect.top > window.innerHeight * 0.6) {
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function activateTab(key) {
  if (!state.data) return;
  state.active = key;
  $$('.tab', tabs).forEach((button) => {
    const active = button.dataset.key === key;
    button.classList.toggle('active', active);
    button.setAttribute('aria-selected', active ? 'true' : 'false');
    button.tabIndex = active ? 0 : -1;
  });
  renderView(key, []);
}

function failureNote(failures) {
  const note = div('failure-note');
  note.textContent = '这些流派未出盘：' + failures
    .map((name) => `${name}（${String(state.data.results[name].error || '').split('\n')[0]}）`)
    .join('；');
  return note;
}

function renderView(key, failures) {
  if (!state.data) return;
  const fragment = document.createDocumentFragment();

  if (failures && failures.length) fragment.appendChild(failureNote(failures));

  if (key === 'prompt') {
    fragment.appendChild(promptTab());
  } else if (key === 'report') {
    fragment.appendChild(reportTab());
  } else {
    const item = state.data.results[key];
    const data = item && item.data;
    if (!data) {
      fragment.appendChild(el('p', 'subtle', '没有可展示的数据。'));
    } else {
      try {
        fragment.appendChild(renderers[key](data));
      } catch (err) {
        const box = div('prompt-error');
        box.textContent = '这个流派渲染失败：' + (err && err.message ? err.message : String(err)) +
          '\n可切到「报告」查看文字版。';
        fragment.appendChild(box);
      }
    }
  }

  view.replaceChildren(fragment);
}

/* 报告 ---------------------------------------------------------------- */

function reportWithInterpretation() {
  const report = (state.data && state.data.report) || '';
  if (!state.interpretation) return report;
  const marker = '> 尚未生成解读';
  const markerIndex = report.indexOf(marker);
  if (markerIndex < 0) return report;
  const appendixIndex = report.indexOf('## 十、附录');
  const head = appendixIndex >= 0 ? report.slice(0, appendixIndex) : report;
  const tail = appendixIndex >= 0 ? report.slice(appendixIndex) : '';
  const headMarker = head.indexOf(marker);
  if (headMarker < 0) return report;
  return head.slice(0, headMarker) + state.interpretation.text.trim() + '\n\n' + tail;
}

function reportTab() {
  const text = reportWithInterpretation();
  const root = div('');

  const toolbar = div('prompt-toolbar');
  const copy = el('button', 'ghost', '复制 Markdown');
  copy.type = 'button';
  copy.addEventListener('click', () => copyText(text, copy));
  const download = el('button', 'ghost', '下载 .md');
  download.type = 'button';
  download.addEventListener('click', () => downloadText(text, (state.data.case.id || 'ming-case') + '-report.md'));
  toolbar.appendChild(copy);
  toolbar.appendChild(download);
  root.appendChild(toolbar);

  const article = div('md');
  article.innerHTML = renderMarkdown(text);
  root.appendChild(article);
  return root;
}

/* 解读 ---------------------------------------------------------------- */

function interpretationModel() {
  const llm = state.llm || {};
  return llm.model || llm.provider || 'LLM';
}

function configHint() {
  const llm = state.llm || {};
  const file = llm.config_file || 'config.env';
  if (llm.error) return llm.error + '（项目根目录的 ' + file + '）';
  return `未配置解读模型：在项目根目录创建 ${file}（可复制 config.example.env），填入 MING_LLM_API_KEY。`;
}

function paintInterpretation(box) {
  box.replaceChildren();
  if (!state.interpretation) {
    box.appendChild(el('p', 'subtle', state.llm && state.llm.configured
      ? '点「生成解读」，由已配置的模型基于这份盘面写；结论只作参考。'
      : configHint()));
    return;
  }

  const head = div('prompt-result-head');
  head.appendChild(el('span', 'subtle', '生成自 ' + interpretationModel()));
  const copy = el('button', 'ghost', '复制解读');
  copy.type = 'button';
  copy.addEventListener('click', () => copyText(state.interpretation.text || '', copy));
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
  box.replaceChildren(el('div', 'loading', '正在生成解读…'));

  try {
    const response = await fetch('/api/interpret', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt })
    });
    const body = await response.json();
    if (!response.ok) throw new Error(body.detail || `HTTP ${response.status}`);
    state.interpretation = body;
    paintInterpretation(box);
  } catch (err) {
    box.replaceChildren(el('p', 'prompt-error', err.message || '生成失败'));
  } finally {
    button.disabled = false;
    button.textContent = original;
  }
}

const QIMEN_PLAN_USE_GOD = {
  '事业': '开门 · 值符 · 日干',
  '财运': '生门 · 戊 · 日干',
  '感情': '乙 / 庚 / 六合 · 日干 · 时干',
  '学业': '景门 · 天辅 · 丁',
  '健康': '天芮 · 死门 · 日干',
  '出行': '目标方位宫 · 开门 · 生门',
  '诉讼': '开门 · 惊门 · 天心',
  '综合': '日干 · 时干 · 按目标补主用神'
};

function qimenPlan() {
  const data = state.data || {};
  const q = (data.case && data.case.question) || {};
  const type = q.type || '综合';
  const root = div('qimen-plan');

  const head = div('qimen-plan-head');
  head.appendChild(el('strong', 'qimen-plan-title', '奇门解盘路径'));
  head.appendChild(el('span', 'qimen-plan-note', '先取用神，再查盘，最后落判断'));
  root.appendChild(head);

  const grid = div('qimen-plan-grid');
  const add = (label, value) => {
    const row = div('qimen-plan-row');
    row.appendChild(el('span', 'qimen-plan-label', label));
    row.appendChild(el('span', 'qimen-plan-value', value || '未填写'));
    grid.appendChild(row);
  };
  add('取用神', QIMEN_PLAN_USE_GOD[type] || QIMEN_PLAN_USE_GOD['综合']);
  add('判断目标', q.goal || '未填写');
  add('当前进展', q.stage || '未填写');
  add('起局城市', q.city || '未填写');
  add('输出方式', q.mode === 'detail' ? '详细讲解' : '直接结论');
  add('求测者', (data.case && data.case.subject && data.case.subject.gender) || '未填写');
  root.appendChild(grid);

  const checks = div('qimen-plan-checks');
  ['日干 / 时干', '值符 / 值使', '主用神宫', '空亡 · 驿马', '门迫 · 反吟', '脚本 warnings'].forEach((text) => {
    checks.appendChild(el('span', 'qimen-chip', text));
  });
  root.appendChild(checks);

  const missing = [];
  if (!q.city) missing.push('缺城市');
  if (type === '感情' && !q.target_gender) missing.push('缺对方性别');
  if (!q.goal) missing.push('缺判断目标');
  if (missing.length) {
    root.appendChild(el('p', 'qimen-plan-warn', '未收齐：' + missing.join('、') + '；解读中必须标成未知。'));
  }
  return root;
}

function promptTab() {
  const prompt = (state.data && state.data.prompt) || '';
  const root = div('');
  const canGenerate = Boolean(state.llm && state.llm.configured);
  const box = div('prompt-result');
  const toolbar = div('prompt-toolbar');

  if (state.data && state.data.results && state.data.results.qimen && state.data.results.qimen.ok) {
    root.appendChild(qimenPlan());
  }

  if (canGenerate) {
    const generate = el('button', 'ghost', '生成解读');
    generate.type = 'button';
    generate.addEventListener('click', () => generateInterpretation(prompt, generate, box));
    toolbar.appendChild(generate);
  }

  const copy = el('button', 'ghost', '复制提示词');
  copy.type = 'button';
  copy.addEventListener('click', () => copyText(prompt, copy));
  toolbar.appendChild(copy);

  const download = el('button', 'ghost', '下载 .md');
  download.type = 'button';
  download.addEventListener('click', () => downloadText(prompt, (state.data.case.id || 'ming-case') + '-prompt.md'));
  toolbar.appendChild(download);

  if (canGenerate) {
    toolbar.appendChild(el('span', 'subtle', '已连接 ' + interpretationModel() + '；生成结果只读盘面。'));
  }

  root.appendChild(toolbar);
  root.appendChild(box);
  paintInterpretation(box);

  const details = document.createElement('details');
  details.className = 'fold';
  details.style.marginTop = '20px';
  const summary = document.createElement('summary');
  summary.textContent = '查看提示词（' + prompt.length + ' 字）';
  details.appendChild(summary);
  const pre = el('pre', 'report-pre', prompt);
  pre.style.marginTop = '8px';
  details.appendChild(pre);
  root.appendChild(details);

  return root;
}

/* 剪贴板与下载 -------------------------------------------------------- */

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
    setTimeout(() => { button.textContent = original; }, 1600);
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

/* 示例 ---------------------------------------------------------------- */

function setRadio(name, value) {
  $$('input[name="' + name + '"]').forEach((input) => {
    input.checked = input.value === value;
  });
}

async function loadDemo(thenRun, caseId) {
  try {
    const id = caseId || 'demo-003';
    const response = await fetch('/api/demo?case=' + encodeURIComponent(id));
    if (!response.ok) throw new Error('示例案例不可用');
    const demo = await response.json();
    state.presetId = demo.id || id;

    field('name').value = (demo.subject && demo.subject.name) || '';
    setRadio('gender', (demo.subject && demo.subject.gender) || '男');
    field('qimen_self_gender').value = (demo.subject && demo.subject.gender) || '男';
    field('date').value = demo.subject.birth.date || '';
    field('time').value = demo.subject.birth.time || '';
    field('place').value = demo.subject.birth.place || '';
    field('longitude').value = demo.subject.birth.longitude ?? '';
    field('zi_rule').value = demo.subject.birth.zi_rule || 'next';
    if (!field('longitude').value) await autoLocate();
    field('question').value = (demo.question && demo.question.text) || '';
    field('qtype').value = (demo.question && demo.question.type) || '综合';
    field('asked_at').value = demo.question && demo.question.asked_at
      ? demo.question.asked_at.slice(0, 16)
      : defaultAskedAt();
    field('question_city').value = (demo.question && demo.question.city) || '';
    field('qimen_goal').value = (demo.question && demo.question.goal) || '综合判断';
    field('qimen_stage').value = (demo.question && demo.question.stage) || '进行中';
    field('qimen_mode').value = (demo.question && demo.question.mode) || 'brief';
    field('qimen_target_gender').value = (demo.partner && demo.partner.gender) || '';

    field('facing').value = '';
    field('move_in_year').value = '';
    field('partner_date').value = '';
    field('partner_time').value = '';
    setRadio('partner_gender', '女');

    const engines = ['bazi', 'ziwei', 'qimen', 'liuyao', 'tarot'];
    if (demo.house) {
      field('facing').value = demo.house.facing;
      field('move_in_year').value = demo.house.move_in_year;
      engines.push('feixing');
    }
    if (demo.partner) {
      setRadio('partner_gender', demo.partner.gender || '女');
      field('partner_date').value = (demo.partner.birth && demo.partner.birth.date) || '';
      field('partner_time').value = (demo.partner.birth && demo.partner.birth.time) || '';
      engines.push('yinyuan');
    }

    $$('input[name="engine"]').forEach((input) => {
      input.checked = engines.indexOf(input.value) >= 0;
    });
    syncEngines();

    const steps = stepsForEngines();
    currentStep = steps[steps.length - 1];
    visitedSteps = new Set(steps);
    refreshSteps();

    if (thenRun) {
      await runCase();
    } else {
      currentStep = 'subject';
      refreshSteps();
    }
  } catch (err) {
    if (thenRun) showRunError(err.message);
    else showFormError(err.message);
  }
}

/* 绑定 ---------------------------------------------------------------- */

function initTabsKeyboard() {
  tabs.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    const buttons = $$('.tab', tabs);
    if (!buttons.length) return;
    const current = buttons.findIndex((button) => button.dataset.key === state.active);
    const step = event.key === 'ArrowRight' ? 1 : -1;
    const next = buttons[(current + step + buttons.length) % buttons.length];
    if (!next) return;
    event.preventDefault();
    next.focus();
    activateTab(next.dataset.key);
  });
}

function checkOverflow() {
  const wide = [];
  document.querySelectorAll('*').forEach((node) => {
    const rect = node.getBoundingClientRect();
    if (rect.right > window.innerWidth + 1) {
      wide.push(node.tagName + '.' + String(node.className) + '=' + Math.round(rect.right));
    }
  });
  const pre = document.createElement('pre');
  pre.id = 'debug-info';
  pre.textContent = 'inner=' + window.innerWidth +
    ' scroll=' + document.documentElement.scrollWidth +
    ' body=' + document.body.scrollWidth +
    '\n' + wide.slice(0, 24).join('\n');
  document.body.appendChild(pre);
}

function init() {
  initTheme();
  checkHealth();
  initTabsKeyboard();

  drawHero($('#gate-art'));
  buildRitual($('#ritual-ring'));
  paintGateLine(0, false);
  initLumen();
  initDial();

  setSound(soundEnabled(), false);

  const soundButton = $('#sound-toggle');
  if (soundButton) {
    soundButton.addEventListener('click', () => {
      const next = !document.body.classList.contains('is-sound');
      setSound(next, next);
    });
  }

  const gate = $('#gate');
  const gateCta = $('#gate-cta');
  if (gateCta) {
    gateCta.addEventListener('click', (event) => {
      event.stopPropagation();
      enterApp({ x: event.clientX, y: event.clientY });
    });
  }
  if (gate) {
    gate.addEventListener('click', (event) => {
      enterApp({ x: event.clientX, y: event.clientY });
    });
  }
  gateTimer = window.setInterval(() => {
    gateIndex += 1;
    paintGateLine(gateIndex, true);
  }, 60000);

  const stored = readStoredEngines();
  applyEngines(stored || []);
  refreshSteps();

  $$('.engine input').forEach((input) => {
    input.addEventListener('change', () => {
      syncEngines(true);
      refreshSteps();
    });
  });

  $$('[data-preset]').forEach((button) => {
    button.addEventListener('click', () => {
      applyEngines(ENGINE_PRESETS[button.dataset.preset] || []);
      storeEngines();
      refreshSteps();
    });
  });

  field('asked_at').value = defaultAskedAt();

  field('qtype').addEventListener('change', refreshQimenFields);
  field('place').addEventListener('change', () => {
    field('longitude').value = '';
    delete field('longitude').dataset.auto;
    void autoLocate();
  });
  field('longitude').addEventListener('input', () => {
    delete field('longitude').dataset.auto;
    const status = $('#geo-status');
    if (status) status.textContent = '手动经度；清空后会重新按出生地查询。';
  });

  stepBack.addEventListener('click', () => {
    const steps = stepsForEngines();
    const index = steps.indexOf(currentStep);
    if (index <= 0) return;
    currentStep = steps[index - 1];
    refreshSteps();
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    handlePrimary();
  });

  $('#load-demo').addEventListener('click', () => loadDemo(false));
  $('#empty-demo').addEventListener('click', () => loadDemo(true));
  $('#retry-btn').addEventListener('click', () => runCase());

  $('#download-report').addEventListener('click', () => {
    if (!state.data) return;
    downloadText(reportWithInterpretation(), (state.data.case.id || 'ming-case') + '-report.md');
  });

  $('#download-case').addEventListener('click', () => {
    if (!state.data) return;
    downloadText(
      JSON.stringify(state.data.case, null, 2),
      (state.data.case.id || 'ming-case') + '.json',
      'application/json'
    );
  });

  const params = new URLSearchParams(window.location.search);

  if (params.get('enter') === '1') {
    window.clearInterval(gateTimer);
    enterApp(null);
  }

  if (params.get('demo') || params.get('tab') || params.get('app') === '1') {
    window.clearInterval(gateTimer);
    enterApp(null, true);
  }

  if (params.get('debug') === '1') {
    setTimeout(checkOverflow, 1800);
  }

  const demoParam = params.get('demo');
  if (demoParam) {
    let caseId = 'demo-003';
    if (demoParam === '2') {
      caseId = 'demo-002';
    } else if (demoParam !== '1') {
      caseId = demoParam.indexOf('demo-') === 0 ? demoParam : 'demo-' + String(demoParam).padStart(3, '0');
    }
    loadDemo(true, caseId);
  }
}

init();
