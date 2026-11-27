/* 极小的 DOM 工具：没有框架，也不需要。 */

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const ESCAPES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
};

export function esc(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[&<>"']/g, (ch) => ESCAPES[ch]);
}

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

export const div = (className, text) => el('div', className, text);

export function html(fragment) {
  const template = document.createElement('template');
  template.innerHTML = String(fragment || '').trim();
  return template.content.firstElementChild || div('');
}

export function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}

export function number(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/** 中文里「38 秒」「3 年」不该在数字和单位之间换行。 */
export function nbspJoin(text) {
  return String(text || '').replace(/(\d)\s+(秒|分钟|小时|天|年|月|日|岁|个)/g, '$1\u00A0$2');
}

export function safe(fn, fallback = '') {
  try {
    return fn();
  } catch (err) {
    return fallback;
  }
}
