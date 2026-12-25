import { S, active, byId, startWorkout, addItem, saveWorkout, deleteWorkout, saveExercise, removeExercise, newId } from './state.js';
import { MUSCLES, mains, shares, countSets, needs, lastSets, counted, cleanWorkout, parseNum, parseTime, toKg, fromKg, search, dayKey } from './logic.js';
import { esc, longDate, listDate, setText, plural, icon, backLink, toast, choose, confirmBox } from './ui.js';

const names = w => w.items.map(i => S.ex.get(i.ex)?.name || 'Deleted exercise');
const setCount = w => w.items.reduce((n, i) => n + i.sets.filter(s => s.done).length, 0);
let shown = 20;

export function workout(el, [id], render) {
  const w = id ? byId(id) : active();
  if (id && (!w || w.end === null)) { location.replace('#workout'); return; }
  if (w) editor(el, w, render); else home(el, render);
}

const pastRow = w => {
  const n = names(w), more = n.length > 3 ? ` and ${n.length - 3} more` : '';
  return `<li><a class="line" href="#workout/${w.id}"><span>${listDate(w.date)}<small>${esc(n.slice(0, 3).join(', ') + more)}</small></span><span class="num">${plural(setCount(w), 'set')}</span></a></li>`;
};
function home(el, render) {
  const past = S.workouts.filter(w => w.end !== null).sort((a, b) => b.date.localeCompare(a.date) || b.start - a.start);
  const short = needs(countSets(S.workouts, S.ex, dayKey()), S.settings.targets).slice(0, 3);
  el.innerHTML = `<h1>Workout</h1>
    ${past.length && short.length ? `<p class="sub">Furthest from target: ${short.map(x => `<a href="#muscle/${x.m}">${MUSCLES[x.m].toLowerCase()}</a>`).join(', ')}</p>` : ''}
    <button class="btn main" data-do="start">Start workout</button>
    <h2>Past workouts</h2>
    ${past.length ? `<ul class="rows">${past.slice(0, shown).map(pastRow).join('')}</ul>` : '<p class="sub">Finished workouts are kept here. You can open one to correct it or do it again.</p>'}
    ${past.length > shown ? '<button class="link" data-do="more">Show older</button>' : ''}`;
  el.addEventListener('click', e => {
    const act = e.target.closest('[data-do]')?.dataset.do;
    if (act === 'start') { saveWorkout(startWorkout()); location.hash = '#add/active'; }
    if (act === 'more') { shown += 40; render(); }
  });
}

function editor(el, w, render) {
  const live = w.end === null, unit = S.settings.unit, today = dayKey();
  const label = (s, k, sets) => s.warm ? 'W' : sets.slice(0, k + 1).filter(x => !x.warm).length;
  const timed = i => !!S.ex.get(w.items[i].ex)?.timed;
  const setRow = (i, k, s, sets) => `<div class="set ${s.done ? 'done' : ''}" data-i="${i}" data-k="${k}">
    <button class="no" data-do="warm" aria-pressed="${s.warm}" aria-label="Set ${k + 1}, ${s.warm ? 'warm-up' : 'working set'}. Tap to change">${label(s, k, sets)}</button>
    <label class="f"><input data-f="w" inputmode="decimal" autocomplete="off" value="${fromKg(s.w, unit) ?? ''}" aria-label="Weight, set ${k + 1}"><small>${unit}</small></label>
    <label class="f"><input data-f="r" inputmode="numeric" autocomplete="off" value="${s.r ?? ''}" aria-label="${timed(i) ? 'Seconds' : 'Reps'}, set ${k + 1}"><small>${timed(i) ? 'sec' : 'reps'}</small></label>
    <button class="ck" data-do="tick" aria-pressed="${s.done}" aria-label="Set ${k + 1} done">${icon.tick}</button></div>`;
  const item = (it, i) => {
    const e = S.ex.get(it.ex), last = lastSets(S.workouts, it.ex, w);
    return `<section class="ex"><header><div><h2>${esc(e?.name || 'Deleted exercise')}</h2>
      <p class="sub">${last ? `Last time: ${setText(last.sets[0], unit, timed(i))}, ${plural(last.sets.length, 'set')}` : e ? `Works ${shares(e).map(([m]) => MUSCLES[m].toLowerCase()).join(', ')}` : ''}</p></div>
      <button class="dots" data-do="item" data-i="${i}" aria-label="Options for ${esc(e?.name || 'exercise')}">${icon.more}</button></header>
      ${it.sets.map((s, k) => setRow(i, k, s, it.sets)).join('')}
      <div class="links"><button class="link" data-do="addset" data-i="${i}">Add set</button>${it.sets.length > 1 ? `<button class="link quiet" data-do="dropset" data-i="${i}">Remove last set</button>` : ''}</div></section>`;
  };
  el.innerHTML = `${live ? '' : backLink('#workout', 'Workouts')}<h1>${live ? (w.date === today ? 'Today' : 'Unfinished workout') : 'Past workout'}</h1>
    ${live ? `<p class="sub">${longDate(w.date)}</p>` : `<label class="line"><span>Date</span><input type="date" value="${w.date}" max="${today}"></label>`}
    ${w.items.map(item).join('')}
    ${w.items.length ? '<p class="sub hint">Tap a set number to mark it as a warm-up (W). Warm-ups don\'t count towards your targets.</p>' : ''}
    <a class="btn plain" href="#add/${live ? 'active' : w.id}">Add exercise</a>
    <div class="box" data-sum aria-live="polite"></div>
    ${live ? '<button class="btn main" data-do="finish">Finish workout</button>' : '<button class="btn main" data-do="done">Done</button><button class="btn plain" data-do="again">Do this workout again</button>'}
    <button class="btn plain danger" data-do="delete">Delete workout</button>`;
  const sum = () => {
    const n = {};
    for (const it of w.items) { const e = S.ex.get(it.ex), c = counted(it).length; if (e && c) for (const [m, k] of shares(e)) n[m] = (n[m] || 0) + c * k; }
    const t = Object.entries(n).sort((a, b) => b[1] - a[1]).map(([m, v]) => `${MUSCLES[m]} ${v}`).join(', ');
    el.querySelector('[data-sum]').innerHTML = `<b>${live ? 'Counted so far' : 'Sets counted'}</b><p>${t || 'Tick a set when you finish it.'}</p>`;
  };
  sum();
  const at = t => { const r = t.closest('.set'); return { i: +r.dataset.i, k: +r.dataset.k, r }; };

  el.addEventListener('focusin', e => { if (e.target.dataset.f) e.target.select(); });
  el.addEventListener('change', e => {
    if (e.target.type === 'date') {
      if (e.target.value && e.target.value <= today) { w.date = e.target.value; saveWorkout(w); } else e.target.value = w.date;
      return;
    }
    const f = e.target.dataset.f; if (!f) return;
    const { i, k } = at(e.target), sets = w.items[i].sets, s = sets[k], old = s[f];
    const v = e.target.value.trim() === '' ? null : f === 'r' && timed(i) ? parseTime(e.target.value) : parseNum(e.target.value, f === 'r');
    if (v === null && e.target.value.trim() !== '') {
      toast(f === 'r' ? (timed(i) ? 'Enter the time in seconds, or like 1:30.' : 'Reps need to be a whole number.') : 'Enter the weight as a number, like 72.5.');
    } else {
      s[f] = f === 'w' ? toKg(v, unit) : v;
      // Carry the change to the sets still to do, if they had the same number.
      if (!s.done) for (let j = k + 1; j < sets.length; j++) if (!sets[j].done && !sets[j].warm && sets[j][f] === old) sets[j][f] = s[f];
      saveWorkout(w);
    }
    el.querySelectorAll(`.set[data-i="${i}"]`).forEach((r, j) => { r.querySelector(`[data-f="${f}"]`).value = (f === 'w' ? fromKg(sets[j].w, unit) : sets[j].r) ?? ''; });
  });
  el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.f) e.target.blur(); });
  el.addEventListener('click', async e => {
    const b = e.target.closest('[data-do]'); if (!b) return;
    const act = b.dataset.do, i = +b.dataset.i;
    if (act === 'tick') {
      const { i, k, r } = at(b), s = w.items[i].sets[k];
      s.done = !s.done; r.classList.toggle('done', s.done); b.setAttribute('aria-pressed', s.done); saveWorkout(w); sum();
    } else if (act === 'warm') {
      const { i, k } = at(b), s = w.items[i].sets[k]; s.warm = !s.warm; saveWorkout(w); render();
    } else if (act === 'addset') {
      const p = w.items[i].sets.at(-1); w.items[i].sets.push({ w: p?.w ?? null, r: p?.r ?? null, done: false, warm: false }); saveWorkout(w); render();
    } else if (act === 'dropset') {
      const s = w.items[i].sets.at(-1);
      if (s.done && !await confirmBox('Remove this set?', `${setText(s, unit, timed(i))} is ticked as done.`, 'Remove set', 'danger')) return;
      w.items[i].sets.pop(); saveWorkout(w); render();
    } else if (act === 'item') {
      const ex = S.ex.get(w.items[i].ex);
      const v = await choose({ title: ex?.name || 'Deleted exercise', options: [...(ex ? [{ value: 'progress', label: 'See progress' }, { value: 'timed', label: ex.timed ? 'Count reps instead of time' : 'Count time instead of reps' }, { value: 'edit', label: 'Change the muscles it works' }] : []), { value: 'remove', label: 'Remove from this workout', kind: 'plain danger' }] });
      if (v === 'progress') location.hash = '#progress/' + ex.id;
      if (v === 'timed') {
        saveExercise({ id: ex.id, name: ex.name, p: ex.p, also: mains(ex).slice(1), s: ex.s, equip: ex.equip, custom: !!ex.custom, timed: !ex.timed }); render();
        toast(ex.timed ? 'Now counted in reps. Times you already logged show as reps.' : 'Now counted in time. Reps you already logged show as seconds.');
      }
      if (v === 'edit') location.hash = '#exercise/' + ex.id;
      if (v === 'remove') {
        const n = w.items[i].sets.filter(s => s.done).length;
        if (n && !await confirmBox('Remove this exercise?', `${plural(n, 'ticked set')} will be deleted.`, 'Remove exercise', 'danger')) return;
        w.items.splice(i, 1); saveWorkout(w); render();
      }
    } else if (act === 'finish' || act === 'done') {
      const c = cleanWorkout(w);
      if (!c.items.length) {
        if (!await confirmBox('No sets are ticked', 'There is nothing to save. Delete this workout?', 'Delete workout', 'danger')) return;
        await deleteWorkout(w.id); location.hash = '#workout'; if (live) render(); return;
      }
      const left = w.items.reduce((n, it) => n + it.sets.length, 0) - setCount(w);
      if (left && !await confirmBox(live ? 'Finish workout?' : 'Leave out unticked sets?', `${plural(left, 'unticked set')} won't be saved.`, live ? 'Finish workout' : 'Leave them out')) return;
      await saveWorkout({ ...c, end: live ? Date.now() : w.end });
      location.hash = live ? '#muscles' : '#workout'; if (live) toast('Workout saved');
    } else if (act === 'again') {
      const a = startWorkout(), had = a.items.length;
      for (const it of w.items) if (S.ex.has(it.ex) && !a.items.some(x => x.ex === it.ex)) addItem(a, it.ex);
      saveWorkout(a); location.hash = '#workout'; if (had) toast('Added to the workout you have open');
    } else if (act === 'delete') {
      const n = setCount(w);
      if (!await confirmBox('Delete this workout?', n ? `${plural(n, 'set')} from ${listDate(w.date).toLowerCase() === 'today' ? 'today' : longDate(w.date)} will be deleted. This can't be undone.` : 'No sets are ticked in it.', 'Delete workout', 'danger')) return;
      await deleteWorkout(w.id); if (live) render(); else location.hash = '#workout';
    }
  });
}

// Choose an exercise to add to a workout.
export function picker(el, [target, q = '']) {
  const back = target === 'active' ? '#workout' : '#workout/' + target;
  el.innerHTML = `${backLink(back, 'Workout')}<h1>Add exercise</h1>
    <label class="find"><span class="hide">Search exercises or muscles</span><input type="search" placeholder="Search exercises or muscles" value="${esc(q)}" autocomplete="off" enterkeyhint="search"></label>
    <ul class="rows"></ul><p class="sub" data-more></p><a class="btn plain" data-new></a>`;
  const input = el.querySelector('input'), list = el.querySelector('ul');
  const recent = new Map(); for (const w of S.workouts) for (const i of w.items) if ((recent.get(i.ex) || '') < w.date) recent.set(i.ex, w.date);
  const draw = () => {
    const t = input.value.trim(); let r = search(S.exercises, t);
    if (!t) r = [...r].sort((a, b) => (recent.get(b.id) || '').localeCompare(recent.get(a.id) || ''));
    list.innerHTML = r.slice(0, 40).map(e => `<li><button class="line" data-ex="${esc(e.id)}"><span>${esc(e.name)}<small>${mains(e).map((m, i) => i ? MUSCLES[m].toLowerCase() : MUSCLES[m]).join(', ')}${e.equip && e.equip !== 'other' ? ', ' + esc(e.equip) : ''}</small></span></button></li>`).join('');
    el.querySelector('[data-more]').textContent = !r.length ? `No exercise matches “${t}”.` : r.length > 40 ? `${r.length - 40} more. Type to narrow the list.` : '';
    const n = el.querySelector('[data-new]');
    n.textContent = t && !r.length ? `Create “${t}”` : 'Create your own exercise';
    n.href = `#exercise/new/${target}/${encodeURIComponent(r.length ? '' : t)}`;
  };
  draw(); input.addEventListener('input', draw);
  list.addEventListener('click', e => { const id = e.target.closest('[data-ex]')?.dataset.ex; if (id) addTo(target, id); });
}
function addTo(target, exId) {
  const w = target === 'active' ? startWorkout() : byId(target);
  if (!w) { location.hash = '#workout'; return; }
  addItem(w, exId); saveWorkout(w);
  location.hash = target === 'active' ? '#workout' : '#workout/' + target;
  requestAnimationFrame(() => setTimeout(() => document.querySelector('.ex:last-of-type')?.scrollIntoView({ block: 'center' }), 0));
}

// Create an exercise, or change which muscles one works.
export function exercise(el, [id, target = 'active', name = '']) {
  const fresh = id === 'new', e = fresh ? { name, p: '', s: [], custom: true } : S.ex.get(id);
  if (!e) { location.replace('#workout'); return; }
  const used = !fresh && S.workouts.some(w => w.items.some(i => i.ex === id));
  const main = e.p ? mains(e) : [];
  const boxes = (name, on) => `<div class="checks">${Object.entries(MUSCLES).map(([m, n]) => `<label><input type="checkbox" name="${name}" value="${m}" ${on.includes(m) ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div>`;
  el.innerHTML = `<button class="back" data-do="back">${icon.back}Back</button><h1>${fresh ? 'New exercise' : esc(e.name)}</h1><form novalidate>
    ${e.custom ? `<label class="field"><span>Name</span><input name="name" value="${esc(e.name)}" maxlength="60" autocomplete="off"></label>` : ''}
    <fieldset><legend>Measure each set by</legend><div class="seg">${[['', 'Reps'], ['1', 'Time']].map(([v, n]) => `<label><input type="radio" name="timed" value="${v}" ${!!v === !!e.timed ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></fieldset>
    <fieldset><legend>Main muscles<small>Tick one or more. Each set counts as 1 for each.</small></legend>${boxes('p', main)}</fieldset>
    <fieldset><legend>Helper muscles<small>Each set counts as 0.5</small></legend>${boxes('s', e.s)}</fieldset>
    <p class="error" role="alert"></p>
    <button class="btn main">${fresh ? 'Save and add to workout' : 'Save'}</button>
    ${e.edited ? '<button type="button" class="btn plain" data-do="reset">Put back the original settings</button>' : ''}
    ${e.custom && !fresh && !used ? '<button type="button" class="btn plain danger" data-do="delete">Delete exercise</button>' : ''}</form>
    ${fresh ? '' : '<p class="sub hint">Changes also apply to sets you have already logged.</p>'}`;
  const form = el.querySelector('form');
  // A main muscle can't also be a helper. Its helper tick comes back if you change your mind.
  const sync = b => {
    const h = form.querySelector(`[name=s][value=${b.value}]`);
    if (b.checked) { h.dataset.was = h.checked ? '1' : ''; h.checked = false; } else if (h.disabled) h.checked = !!h.dataset.was;
    h.disabled = b.checked;
  };
  form.querySelectorAll('[name=p]:checked').forEach(sync);
  form.addEventListener('change', ev => { if (ev.target.name === 'p') sync(ev.target); });
  form.addEventListener('submit', ev => {
    ev.preventDefault();
    const d = new FormData(form), [p, ...also] = d.getAll('p'), nm = e.custom ? d.get('name').trim() : e.name;
    const clash = e.custom && S.exercises.some(x => x.id !== id && x.name.toLowerCase() === nm.toLowerCase());
    const err = !nm ? 'Give the exercise a name.' : clash ? 'You already have an exercise with that name.' : !p ? 'Tick at least one main muscle.' : '';
    form.querySelector('.error').textContent = err; if (err) return;
    const rec = { id: fresh ? 'c-' + newId() : id, name: nm, p, also, s: d.getAll('s'), equip: e.equip || 'other', custom: !!e.custom, timed: !!d.get('timed') };
    saveExercise(rec);
    if (fresh) addTo(target, rec.id); else { toast('Saved'); history.back(); }
  });
  el.addEventListener('click', async ev => {
    const act = ev.target.closest('[data-do]')?.dataset.do;
    if (act === 'back') history.back();
    if (act === 'reset') { await removeExercise(id); toast('Original settings are back'); history.back(); }
    if (act === 'delete' && await confirmBox('Delete this exercise?', `${e.name} will be removed from your list.`, 'Delete exercise', 'danger')) { await removeExercise(id); location.hash = '#workout'; }
  });
}
