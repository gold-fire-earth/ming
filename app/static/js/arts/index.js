/* 渲染器入口：七术各一个模块，签名统一为 render(data) -> HTMLElement。 */

import { render as bazi } from './bazi.js';
import { render as ziwei } from './ziwei.js';
import { render as qimen } from './qimen.js';
import { render as liuyao } from './liuyao.js';
import { render as tarot } from './tarot.js';
import { render as feixing } from './feixing.js';
import { render as yinyuan } from './yinyuan.js';

export const renderers = { bazi, ziwei, qimen, liuyao, tarot, feixing, yinyuan };
