/* Templates that escape by default. Anything from a spreadsheet, a data file or the person using the page is text. */
/* Marked with a shared symbol, not checked by class: this file could be loaded twice while a release is going out. Data cannot carry a symbol. */
const SAFE = Symbol.for('atlas-pathways-safe');
class Safe { constructor(value) { this.value = value; this[SAFE] = true; } toString() { return this.value; } }
const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escape = value => String(value ?? '').replace(/[&<>"']/g, c => MAP[c]);
const render = value => value?.[SAFE] === true ? value.value : Array.isArray(value) ? value.map(render).join('') : value === false || value == null ? '' : escape(value);
export const html = (strings, ...values) => new Safe(strings.reduce((out, s, i) => out + (values[i - 1] === false && /\saria-[a-z]+="$/.test(strings[i - 1]) ? 'false' : render(values[i - 1])) + s)); // aria-pressed needs the word "false"
/** Only for links: http, https and in-page routes. Anything else becomes "#". */
export const link = url => /^(https?:\/\/|#\/|\/)/i.test(String(url || '')) ? url : '#';
