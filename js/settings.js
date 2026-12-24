import { S, VERSION, saveSettings, ownExercises, restore } from './state.js';
import { MUSCLES, targetOf, makeBackup, readBackup, dayKey } from './logic.js';
import { stepper, step } from './muscles.js';
import { backLink, toast, plural, listDate, shortDate, confirmBox, choose } from './ui.js';

const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
let prompt = null, hidden = false;
try { hidden = localStorage.getItem('hint') === 'off'; } catch {}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; document.querySelector('[data-install]')?.removeAttribute('hidden'); });
document.addEventListener('click', async e => {
  const act = e.target.closest?.('[data-hint]')?.dataset.hint; if (!act) return;
  if (act === 'install' && prompt) { prompt.prompt(); if ((await prompt.userChoice).outcome !== 'accepted') return; }
  hidden = true; try { localStorage.setItem('hint', 'off'); } catch {}
  document.querySelector('[data-hintbox]')?.remove();
});
export function installHint() {
  if (hidden || installed() || !(ios || /Android/.test(navigator.userAgent))) return '';
  return `<div class="box" data-hintbox><b>Add this to your home screen first</b><p>${ios
    ? 'Tap Share, then Add to Home Screen. Open it from there before you log anything, because workouts logged in the browser don\'t move across.'
    : 'Open the browser menu and choose Add to Home screen or Install app. It then opens like any other app.'}</p>
    <button class="link" data-hint="install" data-install ${prompt ? '' : 'hidden'}>Install</button> <button class="link quiet" data-hint="off">Hide this</button></div>`;
}

export async function backUp() {
  const data = makeBackup({ workouts: S.workouts, exercises: ownExercises(), settings: S.settings }, Date.now());
  const file = new File([JSON.stringify(data)], `gym-backup-${dayKey()}.json`, { type: 'application/json' });
  if (ios && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== 'AbortError') toast("The backup couldn't be saved. Please try again."); return; }
  } else {
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  await saveSettings({ lastBackup: Date.now() });
  toast(`Backup made: ${plural(S.workouts.length, 'workout')}`);
}

async function restoreFrom(file) {
  let text = ''; try { text = await file.text(); } catch {}
  const r = readBackup(text);
  if (r.error) { await choose({ title: "Can't restore this file", body: r.error, options: [], cancel: 'Close' }); return; }
  const w = r.data.workouts, days = w.map(x => x.date).sort();
  const has = w.length ? `This backup has ${plural(w.length, 'workout')}, the latest from ${shortDate(days.at(-1))}.` : 'This backup has no workouts.';
  const now = S.workouts.length ? ` It will replace the ${plural(S.workouts.length, 'workout')} on this phone.` : '';
  if (!await confirmBox('Restore this backup?', has + now, 'Restore', S.workouts.length ? 'danger' : 'main')) return;
  try { await restore(r.data); toast('Backup restored'); } catch { toast("The backup couldn't be restored. Nothing was changed."); }
}

export function settings(el, _, render) {
  const { unit, targets, lastBackup } = S.settings;
  el.innerHTML = `${backLink('#muscles', 'Muscles')}<h1>Settings</h1>
    <h2>Weight unit</h2><div class="seg" role="radiogroup" aria-label="Weight unit">${['kg', 'lb'].map(u => `<label><input type="radio" name="unit" value="${u}" ${u === unit ? 'checked' : ''}><span>${u}</span></label>`).join('')}</div>
    <h2>Backup</h2><p class="sub">${lastBackup ? `Last backup: ${listDate(dayKey(new Date(lastBackup)))}.` : 'No backup yet.'} Workouts are stored only on this phone, so keep a copy somewhere else.</p>
    <button class="btn plain" data-do="backup">Back up</button><label class="btn plain">Restore from a backup<input type="file" class="hide" accept=".json,application/json"></label>
    <h2>Targets, sets in 7 days</h2><p class="sub">Set one to 0 to hide that muscle from the list.</p>
    <ul class="rows">${Object.entries(MUSCLES).map(([m, n]) => `<li class="line"><span>${n}</span>${stepper(m, targetOf(targets, m))}</li>`).join('')}</ul>
    <p class="sub hint">Exercise list: free-exercise-db. Body drawing: react-native-body-highlighter. <a href="licenses.txt">Licences</a></p><p class="sub hint">Version ${VERSION}</p>`;
  el.addEventListener('change', async e => {
    if (e.target.name === 'unit') { saveSettings({ unit: e.target.value }); }
    if (e.target.type === 'file' && e.target.files[0]) { await restoreFrom(e.target.files[0]); render(); }
  });
  el.addEventListener('click', async e => {
    if (step(e)) render();
    if (e.target.closest('[data-do="backup"]')) { await backUp(); render(); }
  });
}
