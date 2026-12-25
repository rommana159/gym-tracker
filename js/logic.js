// Rules of the app. No page or storage access here, so all of it can be tested with Node.

// `glutes` meant both glutes before version 6. It stays as glute max so saved workouts and targets still fit.
export const MUSCLES = {
  chest: 'Chest', frontdelts: 'Front delts', sidedelts: 'Side delts', reardelts: 'Rear delts',
  biceps: 'Biceps', triceps: 'Triceps', forearms: 'Forearms', traps: 'Traps', upperback: 'Upper back',
  lats: 'Lats', lowerback: 'Lower back', core: 'Core', glutes: 'Glute max', glutemed: 'Glute med', quads: 'Quads',
  hamstrings: 'Hamstrings', calves: 'Calves', adductors: 'Adductors',
};
const IDS = Object.keys(MUSCLES);
const LOW = ['forearms', 'traps', 'lowerback', 'adductors', 'glutemed'];
export const HELPER = 0.5;

export const targetOf = (targets, m) => targets?.[m] ?? (LOW.includes(m) ? 5 : 10);

// Days are kept as local 'YYYY-MM-DD' text, so clock changes cannot move a workout.
const pad = n => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const keyDate = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (key, n) => { const d = keyDate(key); d.setDate(d.getDate() + n); return dayKey(d); };
const inWindow = (w, today) => w.date <= today && w.date >= addDays(today, -6);

export const counted = item => item.sets.filter(s => s.done && !s.warm);
// An exercise has one or more main muscles (`p`, then any others in `also`) and helpers (`s`).
export const mains = e => [...new Set([e.p, ...(e.also || [])])];
// Every muscle an exercise works, with how much of a set it gets. A main muscle is never also a helper.
export function shares(e) {
  const main = mains(e);
  return [...main.map(m => [m, 1]), ...e.s.filter(m => !main.includes(m)).map(m => [m, HELPER])];
}
const newest = (a, b) => b.date.localeCompare(a.date) || b.start - a.start;

export function countSets(workouts, exMap, today) {
  const n = Object.fromEntries(IDS.map(m => [m, 0]));
  for (const w of workouts) if (inWindow(w, today)) for (const it of w.items) {
    const e = exMap.get(it.ex); if (!e) continue;
    const c = counted(it).length;
    for (const [m, k] of shares(e)) n[m] += c * k;
  }
  return n;
}

export function contributions(workouts, exMap, muscle, today) {
  const by = new Map();
  for (const w of workouts) if (inWindow(w, today)) for (const it of w.items) {
    const e = exMap.get(it.ex); if (!e) continue;
    const k = shares(e).find(x => x[0] === muscle)?.[1], c = counted(it).length;
    if (!k || !c) continue;
    const r = by.get(it.ex) || { ex: it.ex, sets: 0, credit: 0 };
    r.sets += c; r.credit += c * k; by.set(it.ex, r);
  }
  return [...by.values()].sort((a, b) => b.credit - a.credit);
}

// -1 not tracked, 0 none, 1 under half, 2 over half, 3 target met
export const level = (n, target) => !target ? -1 : n <= 0 ? 0 : n < target / 2 ? 1 : n < target ? 2 : 3;

export const ranked = (counts, targets) => IDS
  .map(m => ({ m, n: counts[m], target: targetOf(targets, m) }))
  .filter(x => x.target > 0)
  .sort((a, b) => a.n / a.target - b.n / b.target || b.target - a.target);
export const needs = (counts, targets) => ranked(counts, targets).filter(x => x.n < x.target);

const KG_PER_LB = 0.45359237;
const round2 = n => Math.round(n * 100) / 100;
export const toKg = (v, unit) => v == null ? null : unit === 'lb' ? v * KG_PER_LB : v;
export const fromKg = (kg, unit) => kg == null ? null : round2(unit === 'lb' ? kg / KG_PER_LB : kg);

// Timed exercises keep seconds in the same place other exercises keep reps (`r`), so an
// exercise can be switched either way without losing anything already logged.
export function parseTime(text) {
  const t = String(text).trim(), m = /^(\d{1,3}):([0-5]\d)$/.exec(t);
  return m ? m[1] * 60 + Number(m[2]) : parseNum(t, true);
}
export function timeText(sec) {
  const m = Math.floor(sec / 60), s = sec % 60;
  return [m ? `${m} min` : '', s || !m ? `${s} sec` : ''].filter(Boolean).join(' ');
}
export const clock = sec => `${Math.floor(sec / 60)}:${pad(sec % 60)}`;

export function parseNum(text, whole = false) {
  const t = String(text).trim().replace(',', '.');
  if (!(whole ? /^\d{1,4}$/ : /^(\d{1,4}(\.\d*)?|\.\d+)$/).test(t)) return null;
  return Number(t);
}

// Sets from the latest workout before this one that has this exercise.
export function lastSets(workouts, exId, current) {
  for (const w of [...workouts].sort(newest)) {
    if (w.id === current?.id || (current && newest(w, current) < 0)) continue;
    const sets = w.items.filter(i => i.ex === exId).flatMap(counted);
    if (sets.length) return { date: w.date, sets };
  }
  return null;
}

export function history(workouts, exId, timed = false) {
  const rows = [];
  for (const w of [...workouts].sort(newest).reverse()) {
    const sets = w.items.filter(i => i.ex === exId).flatMap(counted);
    if (sets.length) rows.push({ id: w.id, date: w.date, sets });
  }
  const by = !timed && rows.some(r => r.sets.some(s => s.w > 0)) ? 'w' : 'r';
  const other = by === 'w' ? 'r' : 'w';
  return { by, points: rows.map(({ id, date, sets }) => {
    const best = sets.reduce((a, b) => ((b[by] || 0) - (a[by] || 0) || (b[other] || 0) - (a[other] || 0)) > 0 ? b : a);
    return { id, date, w: best.w, r: best.r };
  }) };
}

const called = m => MUSCLES[m] + (m.startsWith('glute') ? ' glutes' : ''); // so "glutes" finds both parts
const squash = s => s.toLowerCase().replace(/[^a-z0-9 ]/g, '');
export function search(list, q) {
  const words = squash(q).split(' ').filter(Boolean);
  const score = e => {
    const name = squash(e.name), all = `${name} ${squash(mains(e).map(called).join(' '))} ${e.equip || ''}`;
    if (!words.every(x => all.includes(x))) return -1;
    return (e.custom ? 40 : e.common ? 30 : 0) + (words.every(x => name.includes(x)) ? 10 : 0)
      + (words.length && name.startsWith(words[0]) ? 5 : 0) - name.length / 100;
  };
  return list.map(e => [score(e), e]).filter(x => x[0] >= 0 || !words.length)
    .sort((a, b) => b[0] - a[0] || a[1].name.localeCompare(b[1].name)).map(x => x[1]);
}

export function useCounts(workouts) {
  const n = new Map();
  for (const w of workouts) for (const i of w.items) if (counted(i).length) n.set(i.ex, (n.get(i.ex) || 0) + 1);
  return n;
}
export function suggest(list, workouts, muscle, max = 6) {
  const used = useCounts(workouts);
  const rank = e => (used.get(e.id) || 0) * 10 + (e.custom ? 2 : e.common ? 1 : 0);
  return list.filter(e => mains(e).includes(muscle) && rank(e) > 0).sort((a, b) => rank(b) - rank(a)).slice(0, max);
}

export const cleanWorkout = w => ({ ...w, items: w.items.map(i => ({ ...i, sets: i.sets.filter(s => s.done) })).filter(i => i.sets.length) });

export function backupDue(workouts, last, now) {
  const done = workouts.filter(w => w.end);
  if (!done.some(w => w.end > (last || 0))) return false;
  return now - (last || Math.min(...done.map(w => w.start))) >= 14 * 864e5;
}

export const makeBackup = ({ workouts, exercises, settings }, now) => ({
  app: 'gym-tracker', version: 1, saved: now, workouts, exercises,
  settings: { unit: settings.unit, targets: settings.targets },
});

const need = (ok, what) => { if (!ok) throw Error(what); };
const isNum = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const isText = v => typeof v === 'string' && v.length > 0;
const isDay = v => /^\d{4}-\d\d-\d\d$/.test(v) && dayKey(keyDate(v)) === v;
// Returns { data, saved } or { error }. Checks everything before anything is replaced.
export function readBackup(text) {
  let b;
  try { b = JSON.parse(text); } catch { return { error: "This file can't be read. It may be damaged or not a backup." }; }
  if (b?.app !== 'gym-tracker') return { error: 'This file is not a backup from this app.' };
  if (b.version !== 1) return { error: 'This backup was made by a newer version of the app.' };
  try {
    need(Array.isArray(b.workouts) && Array.isArray(b.exercises) && b.settings, 'parts');
    const workouts = b.workouts.map(w => {
      need(isText(w.id) && isDay(w.date) && isNum(w.start) && (w.end === null || isNum(w.end)) && Array.isArray(w.items), 'workout');
      return { id: w.id, date: w.date, start: w.start, end: w.end, items: w.items.map(i => {
        need(isText(i.ex) && Array.isArray(i.sets), 'item');
        return { ex: i.ex, sets: i.sets.map(s => {
          need((s.w === null || isNum(s.w)) && (s.r === null || isNum(s.r)), 'set');
          return { w: s.w, r: s.r, done: !!s.done, warm: !!s.warm };
        }) };
      }) };
    });
    const exercises = b.exercises.map(e => {
      need(isText(e.id) && isText(e.name) && MUSCLES[e.p] && Array.isArray(e.s) && e.s.every(m => MUSCLES[m])
        && (e.also === undefined || (Array.isArray(e.also) && e.also.every(m => MUSCLES[m]))), 'exercise');
      return { id: e.id, name: e.name, p: e.p, ...(e.also ? { also: e.also } : {}), s: e.s, equip: isText(e.equip) ? e.equip : 'other', custom: !!e.custom,
        ...(typeof e.timed === 'boolean' ? { timed: e.timed } : {}) };
    });
    need(['kg', 'lb'].includes(b.settings.unit), 'unit');
    const targets = {};
    for (const [m, v] of Object.entries(b.settings.targets || {})) { need(MUSCLES[m] && isNum(v), 'target'); targets[m] = v; }
    return { saved: b.saved, data: { workouts, exercises, settings: { unit: b.settings.unit, targets } } };
  } catch { return { error: 'This backup is damaged, so nothing was changed.' }; }
}

const TIME_STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1200, 1800, 3600];
export function ticks(min, max, timed = false) {
  if (min === max) { min = Math.max(0, min - 5); max += 5; }
  const raw = (max - min) / 3, mag = 10 ** Math.floor(Math.log10(raw));
  const step = timed ? TIME_STEPS.find(k => k >= raw) || 3600 : Math.max(1, [1, 2, 2.5, 5, 10].map(k => k * mag).find(k => k >= raw));
  const out = [];
  for (let v = Math.floor(min / step) * step; v < max + step; v += step) { out.push(round2(v)); if (v >= max) break; }
  return out;
}
