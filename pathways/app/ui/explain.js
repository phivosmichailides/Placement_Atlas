/* "Why it is here", the marks on the list, and the two parts of the preferences page about the match as a whole.
 * Staging only. The words come from core/explain.js and the reasons from core/recommend.js; this only lays them out. */
import { html } from '../core/html.js?v=20261225165446-6390424edc';
import { CAVEATS, areas, emphasisOf, flag, sensitivity } from '../core/recommend.js?v=20261225165446-6390424edc';
import { TURNED, areaWords, explanation, markWords, topChoice } from '../core/explain.js?v=20261225165446-6390424edc';
import { out } from './parts.js?v=20261225165446-6390424edc';

/** The fixed statements. On the page wherever a result is, and never folded away. */
export const caveats = app => app.staging && html`<p class="small caveats" data-staging>${Object.values(CAVEATS).join(' ')}</p>`;

/** The bar runs from "50 down" to "50 up". The words beside it say the same, so colour and length are never the only sign. */
const shift = f => html`<span class="shift" role="img" aria-label="Bar from the middle: ${f.moved.replace(/^M/, 'm')}"><i style="${f.shift < 0 ? 'right' : 'left'}:50%;width:${Math.min(50, Math.abs(f.shift)).toFixed(1)}%"></i></span>`;
const origin = (cat, id) => { const s = id && cat.sources[id]; return s ? html`<span class="small">Source: ${s.url ? out(s.url, s.title) : s.title}</span>` : ''; };
/** One option's explanation. `level` is the heading it sits under. Nothing at all if they have not said what matters. */
export function whyHere(app, kind, item, level = 3) {
  if (!app.staging) return ''; const r = app.explain(kind, item); if (!r.factors.length && !r.constraints.length) return '';
  const e = explanation(r), title = app.mod.title(item), h = `h${level}`;
  return html`<details class="why-here" data-staging data-hold="why-${item.id}"><summary>Why it is here<span class="sr"> ${title}</span></summary>
    <p>${e.summary}</p>
    <${h}>The range</${h}><p>${e.range}</p>${e.widens.length > 0 && html`<p>What widens it:</p><ul class="ticks">${e.widens.map(w => html`<li>${w}</li>`)}</ul>`}${e.steady && html`<p>${e.steady}</p>`}
    <${h}>Must-haves</${h}>${e.musts.length ? html`<ul class="plain musts">${e.musts.map(m => html`<li class="${m.status}"><b>${m.label}</b><span>${m.words}. ${m.text}.</span></li>`)}</ul>` : html`<p>You have not set any.</p>`}
    <${h}>What you said matters</${h}>${e.factors.length ? html`<p class="small">Every option starts in the middle. What is known moves it up or down.</p><ul class="plain factors">${e.factors.map(f => html`<li><b>${f.label}</b> <span class="small">${f.area}</span><span>${f.text}.</span><span class="small">${f.published}. ${f.matters}.</span><span class="moved">${f.moved}.</span>${shift(f)}${origin(app.cat, f.src)}</li>`)}</ul>` : html`<p>You have not answered a question that counts.</p>`}
    <${h}>What is not known</${h}><ul class="ticks">${e.unknowns.map(u => html`<li><b>${u.label}:</b> ${u.text}</li>`)}</ul></details>`;
}

/** The marks for the rows of a list, in the order they are shown. Neighbours only mean something in the order of the match. */
export function marksFor(app, rows, byMatch) {
  if (!app.staging) return []; const nameOf = id => app.mod.title(app.cat.byId.get(id) || { name: 'another' });
  return flag(rows).map(f => markWords(byMatch ? f : { ...f, tooCloseTo: [] }, nameOf));
}
export const marks = words => words?.length > 0 && html`<ul class="chips match-marks" data-staging>${words.map(w => html`<li class="match-mark">${w}</li>`)}</ul>`;

/* The preferences page --------------------------------------------------------------------------------------------- */
/** All seven areas, each with what it does now. Only one with answers in it has buttons, because only those can move anything. */
export function areasPanel(app, kind, criteria, p, buttons) {
  const many = app.mod.KINDS[kind].many.toLowerCase();
  return html`<section class="panel areas" data-staging><h2>The seven areas</h2><p>Your answers fall into seven areas. You can turn a whole one up or down. That changes how much all your answers in it count, without changing the answers.</p>
    <ul class="plain">${areas(criteria, p, app.ctx()).map(a => html`<li><h3>${a.label}</h3><p class="small">${areaWords(a, many)}</p>${['active', 'off'].includes(a.state) && html`<div class="weights" role="group" aria-label="${a.label}">${buttons('emphasis', kind, a.id, TURNED, v => emphasisOf(p, a.id) === v, 'e')}</div>`}</li>`)}</ul></section>`;
}
/** Above this many options, trying every small change takes long enough to notice, so it waits to be asked. */
export const TRY_AT_ONCE = 1000;
let last = { key: null, words: [] };
/** What one small change of mind would do to the top choice. Hidden options are left out, as they are on the list.
 * It is worked out again unless every option is the same, in the same copy of the data: hiding one and showing another leaves as many as before. */
export function topPanel(app, kind, criteria, p) {
  const items = app.items(kind).filter(i => !app.state.hidden[i.id]), asked = Object.values(p.weights).some(w => w > 0) && Object.values(p.answers).some(a => a?.length); if (!asked || !items.length) return '';
  const key = JSON.stringify([app.profession, kind, app.sample, p, app.state.home, app.cat.made, items.map(i => i.id)]), ready = items.length <= TRY_AT_ONCE || app.tried === key || last.key === key;
  app.toTry = key; if (ready && last.key !== key) last = { key, words: topChoice(sensitivity(items, criteria, p, app.ctx()), id => app.mod.title(app.cat.byId.get(id))) };
  return html`<section class="panel top-choice" data-staging><h2 tabindex="-1" data-key="top-choice">What would change your top choice</h2>${ready ? html`<ul class="ticks">${last.words.map(w => html`<li>${w}</li>`)}</ul>` : html`<p>There are ${items.length.toLocaleString('en-GB')} ${app.mod.KINDS[kind].many.toLowerCase()} here, so this can take a moment.</p><button type="button" class="btn" data-act="try">Work it out</button>`}${caveats(app)}</section>`;
}
