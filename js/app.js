import { load, active } from './state.js';
import { dayKey } from './logic.js';
import { muscles, muscle } from './muscles.js';
import { workout, picker, exercise } from './workout.js';
import { progress } from './progress.js';
import { settings } from './settings.js';

const VIEWS = { muscles, muscle, workout, add: picker, exercise, progress, settings };
const TAB = { muscles: 'muscles', muscle: 'muscles', settings: 'muscles', workout: 'workout', add: 'workout', exercise: 'workout', progress: 'progress' };
let day = dayKey(), shownHash = null, worker = null;

function render() {
  const [name, ...args] = location.hash.slice(1).split('/').map(decodeURIComponent);
  const view = VIEWS[name] ? name : 'muscles', same = shownHash === location.hash, y = scrollY;
  const f = document.activeElement, key = same && f?.dataset ? focusKey(f) : null;
  const el = document.createElement('div'); el.className = 'view ' + view;
  document.querySelector('main').replaceChildren(el);
  shownHash = location.hash; day = dayKey();
  VIEWS[view](el, args, render);
  for (const a of document.querySelectorAll('nav a')) a.dataset.tab === TAB[view] ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  document.querySelector('nav [data-tab=workout]').classList.toggle('live', !!active());
  scrollTo(0, same ? y : 0);
  if (key) el.querySelector(key)?.focus({ preventScroll: true });
}
// Keeps keyboard and screen-reader focus in place when a screen is redrawn.
function focusKey(f) {
  const d = f.dataset, at = f.closest('.set');
  const own = Object.entries(d).map(([k, v]) => `[data-${k}="${CSS.escape(v)}"]`).join('');
  return own && (at ? `.set[data-i="${at.dataset.i}"][data-k="${at.dataset.k}"] ` : '') + own;
}

addEventListener('hashchange', render);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { document.activeElement?.blur(); return; } // saves a number still being typed
  worker?.update().catch(() => {}); // phones keep apps open for days, so look for a new version on return
  if (day !== dayKey() && !document.querySelector('dialog')) render();
});

try { await load(); render(); } catch (e) {
  console.error(e);
  document.querySelector('main').innerHTML = '<div class="view"><h1>Your workouts can\'t be opened</h1><p>The browser is blocking storage on this phone. If you are in a private window, open the app in a normal one.</p></div>';
}
if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker; let had = !!sw.controller;
  sw.register('sw.js').then(r => { worker = r; }).catch(console.error);
  // A new version has taken over: show it, but never while something is being typed or filled in.
  // On a first visit the first change is only the offline copy starting up, so nothing needs showing.
  const busy = () => document.querySelector('dialog') || document.activeElement?.matches('input,select') || /^#(add|exercise)/.test(location.hash);
  sw.addEventListener('controllerchange', () => {
    if (!had) { had = true; return; }
    const t = setInterval(() => { if (!busy()) { clearInterval(t); location.reload(); } }, 500);
  });
}
