/** el('p', { className: 'x' }, 'text', child): text is always set as text, never as HTML. */
export function el(tag, props = {}, ...children) { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; }
export const card = (eyebrow, title, id, ...children) => {
  const section = el('section', { id, className: 'settingsCard card atlasAppCard' }, el('div', { className: 'eyebrow' }, eyebrow), el('h2', { id: `${id}Title` }, title), ...children);
  section.setAttribute('aria-labelledby', `${id}Title`); return section;
};
