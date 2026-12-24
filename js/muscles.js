import { S, active, startWorkout, addItem, saveWorkout, saveSettings } from './state.js';
import { MUSCLES, countSets, contributions, level, needs, ranked, targetOf, suggest, dayKey, backupDue } from './logic.js';
import { bodyMap, only, STEP } from './body.js';
import { esc, plural, backLink, icon, toast } from './ui.js';
import { installHint, backUp } from './settings.js';

let showAll = false;
const row = ({ m, n, target }) => `<li><a class="need" href="#muscle/${m}"><span>${MUSCLES[m]}</span>
  <span class="bar" aria-hidden="true"><i style="width:${Math.min(100, 100 * n / target)}%;background:${STEP[level(n, target)]}"></i></span>
  <span class="num"><b>${n}</b> of ${target}</span></a></li>`;

export function muscles(el, _, render) {
  const today = dayKey(), n = countSets(S.workouts, S.ex, today), t = S.settings.targets;
  const short = needs(n, t), list = showAll ? ranked(n, t) : short.slice(0, 5);
  const due = backupDue(S.workouts, S.settings.lastBackup, Date.now());
  el.innerHTML = `<header class="top"><div><h1>Last 7 days</h1><p class="sub">Sets per muscle against your target</p></div><a class="link" href="#settings">Settings</a></header>
    ${installHint()}
    ${due ? `<div class="box"><b>Time for a backup</b><p>Your workouts are only on this phone.</p><button class="link" data-do="backup">Back up now</button></div>` : ''}
    ${bodyMap(m => STEP[level(n[m], targetOf(t, m))])}
    <ul class="legend"><li><i style="background:var(--none)"></i>None</li><li><i style="background:var(--l1)"></i>Under half</li><li><i style="background:var(--l2)"></i>Over half</li><li><i style="background:var(--l3)"></i>Target met</li></ul>
    ${S.workouts.length ? '' : `<div class="box"><b>Nothing logged yet</b><p>Tick off sets in a workout and the muscles they work fill in here.</p><a class="link" href="#workout">Go to Workout</a></div>`}
    <h2>${showAll ? 'All muscles' : 'Needs more work'}</h2>
    ${list.length ? `<ul class="rows">${list.map(row).join('')}</ul>` : '<p class="sub">Every muscle has met its target.</p>'}
    <button class="link" data-do="all">${showAll ? 'Show only what needs work' : 'Show all muscles'}</button>`;
  el.addEventListener('click', async e => {
    const m = e.target.closest('[data-m]')?.dataset.m, act = e.target.closest('[data-do]')?.dataset.do;
    if (m) location.hash = '#muscle/' + m;
    if (act === 'all') { showAll = !showAll; render(); }
    if (act === 'backup') { await backUp(); render(); }
  });
}

export function muscle(el, [m], render) {
  if (!MUSCLES[m]) { location.replace('#muscles'); return; }
  const today = dayKey(), n = countSets(S.workouts, S.ex, today)[m], target = targetOf(S.settings.targets, m);
  const from = contributions(S.workouts, S.ex, m, today), inWorkout = new Set(active()?.items.map(i => i.ex));
  el.innerHTML = `${backLink('#muscles', 'Muscles')}<h1>${MUSCLES[m]}</h1>
    <p class="sub">${target ? `${n} of ${plural(target, 'set')} in the last 7 days` : `${plural(n, 'set')} in the last 7 days, no target`}</p>
    <div class="small">${only(m)}</div>
    <h2>Where the sets came from</h2>
    ${from.length ? `<ul class="rows">${from.map(c => `<li class="line"><span>${esc(S.ex.get(c.ex).name)}<small>${plural(c.sets, 'set')}${c.credit < c.sets ? ', counted as half' : ''}</small></span><b>${c.credit}</b></li>`).join('')}</ul>` : '<p class="sub">No sets in the last 7 days.</p>'}
    <h2>Exercises for ${MUSCLES[m].toLowerCase()}</h2>
    <ul class="rows">${suggest(S.exercises, S.workouts, m).map(e => `<li class="line"><span>${esc(e.name)}</span>${inWorkout.has(e.id) ? '<small>In workout</small>' : `<button class="link" data-add="${e.id}" aria-label="Add ${esc(e.name)}">Add</button>`}</li>`).join('')}</ul>
    <a class="link" href="#add/active/${encodeURIComponent(MUSCLES[m].toLowerCase())}">See more</a>
    <h2>Weekly target</h2>
    <div class="line"><span>Sets in 7 days<small>0 hides this muscle from the list</small></span>${stepper(m, target)}</div>`;
  el.addEventListener('click', e => {
    const add = e.target.closest('[data-add]')?.dataset.add;
    if (add) {
      const w = startWorkout(); addItem(w, add); saveWorkout(w); render(); toast(`${S.ex.get(add).name} added to your workout`);
    }
    if (step(e)) render();
  });
}
export const stepper = (m, v) => `<span class="step"><button data-step="${m}" data-by="-1" aria-label="Lower ${MUSCLES[m]} target" ${v <= 0 ? 'disabled' : ''}>−</button><b>${v}</b><button data-step="${m}" data-by="1" aria-label="Raise ${MUSCLES[m]} target" ${v >= 40 ? 'disabled' : ''}>+</button></span>`;
export function step(e) {
  const b = e.target.closest('[data-step]'); if (!b) return false;
  const m = b.dataset.step, v = Math.min(40, Math.max(0, targetOf(S.settings.targets, m) + Number(b.dataset.by)));
  saveSettings({ targets: { ...S.settings.targets, [m]: v } });
  return true;
}
