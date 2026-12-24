import * as db from './db.js';
import { EXERCISES } from './exercises.js';
import { dayKey, lastSets } from './logic.js';
import { toast } from './ui.js';

export const VERSION = 3; // keep in step with sw.js
export const S = { workouts: [], exercises: [], ex: new Map(), settings: { id: 'main', unit: 'kg', targets: {}, lastBackup: null } };
let own = []; // exercises you added, plus changes you made to built-in ones

function rebuild() {
  S.ex = new Map(EXERCISES.map(e => [e.id, e]));
  for (const e of own) S.ex.set(e.id, { ...S.ex.get(e.id), ...e, edited: !e.custom });
  S.exercises = [...S.ex.values()];
}
export async function load() {
  await db.open();
  const [w, e, s] = await Promise.all(['workouts', 'exercises', 'settings'].map(db.all));
  S.workouts = w; own = e; if (s[0]) S.settings = { ...S.settings, ...s[0] };
  rebuild();
}
const guard = p => p.catch(() => toast("That change couldn't be saved. Your phone may be out of space."));

export const active = () => S.workouts.find(w => w.end === null);
export const byId = id => S.workouts.find(w => w.id === id);
export const saveWorkout = w => {
  const i = S.workouts.findIndex(x => x.id === w.id);
  if (i < 0) S.workouts.push(w); else S.workouts[i] = w;
  return guard(db.put('workouts', w));
};
export const deleteWorkout = id => { S.workouts = S.workouts.filter(w => w.id !== id); return guard(db.del('workouts', id)); };
export const saveSettings = patch => { Object.assign(S.settings, patch); return guard(db.put('settings', S.settings)); };
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export function startWorkout() {
  const w = active() || { id: newId(), date: dayKey(), start: Date.now(), end: null, items: [] };
  navigator.storage?.persist?.().catch(() => {});
  return w;
}
export function addItem(w, exId) {
  const last = lastSets(S.workouts, exId, w);
  const sets = last ? last.sets.map(s => ({ w: s.w, r: s.r, done: false, warm: false }))
    : [0, 1, 2].map(() => ({ w: null, r: null, done: false, warm: false }));
  w.items.push({ ex: exId, sets });
}
export function saveExercise(e) {
  own = [...own.filter(x => x.id !== e.id), e]; rebuild();
  return guard(db.put('exercises', e));
}
export function removeExercise(id) { own = own.filter(x => x.id !== id); rebuild(); return guard(db.del('exercises', id)); }
export const ownExercises = () => own;

export async function restore(data) {
  const settings = { ...S.settings, ...data.settings, id: 'main', lastBackup: Date.now() };
  await db.replaceAll({ workouts: data.workouts, exercises: data.exercises, settings: [settings] });
  S.workouts = data.workouts; own = data.exercises; S.settings = settings; rebuild();
}
