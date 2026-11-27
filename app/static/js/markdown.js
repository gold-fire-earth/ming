/* 报告 / 解读用的 Markdown 渲染。
   只支持后端实际会产出的几种结构：标题、引用、表格、列表、缩进代码、**粗体**。
   安全策略：先转义，再拼结构。 */

import { esc } from './dom.js';

const LF = String.fromCharCode(10);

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
  return cells.map((cell) => cell.trim());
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

export function renderMarkdown(markdown) {
  const lines = String(markdown || '').split(LF);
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
      out.push('<pre class="md-code">' + esc(code.join(LF)) + '</pre>');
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
      while (i < lines.length && lines[i].startsWith('|')) {
        rows.push(lines[i]);
        i++;
      }
      const cells = rows.map(splitTableRow);
      if (cells.length >= 2) {
        let html = '<div class="md-table-wrap"><table class="md-table"><thead><tr>';
        html += cells[0].map((cell) => '<th>' + inlineMd(cell) + '</th>').join('');
        html += '</tr></thead><tbody>';
        for (let r = 2; r < cells.length; r++) {
          html += '<tr>' + cells[r].map((cell) => '<td>' + inlineMd(cell) + '</td>').join('') + '</tr>';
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
      out.push('<ul>' + items.map((item) => '<li>' + inlineMd(item) + '</li>').join('') + '</ul>');
      continue;
    }

    if (isOrderedItem(line)) {
      const items = [];
      while (i < lines.length && isOrderedItem(lines[i])) {
        items.push(lines[i].slice(lines[i].indexOf('. ') + 2));
        i++;
      }
      out.push('<ol>' + items.map((item) => '<li>' + inlineMd(item) + '</li>').join('') + '</ol>');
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

  return out.join(LF);
}
