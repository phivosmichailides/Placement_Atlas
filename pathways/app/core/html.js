/* Templates that escape by default. Anything from a spreadsheet, a data file or the person using the page is text. */
class Safe { constructor(value) { this.value = value; } toString() { return this.value; } }
const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escape = value => String(value ?? '').replace(/[&<>"']/g, c => MAP[c]);
const render = value => value instanceof Safe ? value.value : Array.isArray(value) ? value.map(render).join('') : value === false || value == null ? '' : escape(value);
export const html = (strings, ...values) => new Safe(strings.reduce((out, s, i) => out + render(values[i - 1]) + s));
/** Only for links: http, https and in-page routes. Anything else becomes "#". */
export const link = url => /^(https?:\/\/|#\/|\/)/i.test(String(url || '')) ? url : '#';
