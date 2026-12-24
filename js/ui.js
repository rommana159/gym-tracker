import { keyDate, dayKey, addDays, fromKg, timeText } from './logic.js';

export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const fmt = o => new Intl.DateTimeFormat('en-GB', o);
const LONG = fmt({ weekday: 'long', day: 'numeric', month: 'long' }), SHORT = fmt({ day: 'numeric', month: 'short' }), YEAR = fmt({ day: 'numeric', month: 'short', year: 'numeric' }), WEEK = fmt({ weekday: 'short', day: 'numeric', month: 'short' });
export const longDate = k => LONG.format(keyDate(k)).replace(',', '');
export const shortDate = k => (k.slice(0, 4) === dayKey().slice(0, 4) ? SHORT : YEAR).format(keyDate(k));
export const listDate = k => k === dayKey() ? 'Today' : k === addDays(dayKey(), -1) ? 'Yesterday'
  : k.slice(0, 4) === dayKey().slice(0, 4) ? WEEK.format(keyDate(k)).replace(',', '') : YEAR.format(keyDate(k));
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const repText = (r, timed) => timed ? timeText(r) : plural(r, 'rep');
export const setText = (s, unit, timed) => [s.w ? `${fromKg(s.w, unit)} ${unit}` : '', s.r != null ? repText(s.r, timed) : ''].filter(Boolean).join(', ') || 'no numbers entered';

export const icon = {
  tick: '<svg width="20" height="16" viewBox="0 0 20 16" aria-hidden="true"><path d="M2 8l5 6L18 2" fill="none" stroke="currentColor" stroke-width="3"/></svg>',
  back: '<svg width="10" height="16" viewBox="0 0 10 16" aria-hidden="true"><path d="M8.5 1.5L2 8l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>',
  next: '<svg class="next" width="8" height="14" viewBox="0 0 8 14" aria-hidden="true"><path d="M1 1l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
  more: '<svg width="20" height="6" viewBox="0 0 20 6" aria-hidden="true"><circle cx="3" cy="3" r="2"/><circle cx="10" cy="3" r="2"/><circle cx="17" cy="3" r="2"/></svg>',
};
export const backLink = (href, text) => `<a class="back" href="${href}">${icon.back}${esc(text)}</a>`;

let timer;
export function toast(text) {
  const t = document.getElementById('toast');
  t.textContent = text; t.classList.add('on');
  clearTimeout(timer); timer = setTimeout(() => t.classList.remove('on'), 4000);
}

// Shows a sheet of buttons and resolves to the chosen value, or null if dismissed.
export function choose({ title, body = '', options, cancel = 'Cancel' }) {
  const d = document.createElement('dialog');
  d.innerHTML = `<form method="dialog"><h2>${esc(title)}</h2>${body ? `<p>${esc(body)}</p>` : ''}
    ${options.map(o => `<button class="btn ${o.kind || 'plain'}" value="${o.value}">${esc(o.label)}</button>`).join('')}
    <button class="btn plain" value="">${esc(cancel)}</button></form>`;
  document.body.append(d);
  d.showModal();
  // Acts on the tap itself. The close event can arrive late when the screen isn't being drawn.
  return new Promise(ok => {
    const done = v => { if (d.open) d.close(); d.remove(); ok(v || null); };
    d.addEventListener('submit', e => { e.preventDefault(); done(e.submitter?.value); });
    d.addEventListener('click', e => { if (e.target === d) done(); });
    d.addEventListener('cancel', e => { e.preventDefault(); done(); });
    d.addEventListener('close', () => done());
  });
}
export const confirmBox = (title, body, yes, kind = 'main') => choose({ title, body, options: [{ value: 'yes', label: yes, kind }] }).then(v => v === 'yes');
