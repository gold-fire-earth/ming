/* 全局状态：单例，且不 import 任何模块，避免循环依赖。 */

export const state = {
  data: null,
  active: null,
  presetId: null,
  llm: null,
  interpretation: null
};
