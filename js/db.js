// On-device storage. Everything is loaded once at start, then each change is written straight away.
const STORES = ['workouts', 'exercises', 'settings'];
let db;

const wait = req => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error); });
const finish = tx => new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => no(tx.error); });

export async function open() {
  const req = indexedDB.open('gym-tracker', 1);
  req.onupgradeneeded = () => { for (const s of STORES) req.result.createObjectStore(s, { keyPath: 'id' }); };
  db = await wait(req);
  db.onversionchange = () => db.close();
}
export const all = store => wait(db.transaction(store).objectStore(store).getAll());
export function put(store, value) {
  const tx = db.transaction(store, 'readwrite'); tx.objectStore(store).put(value); return finish(tx);
}
export function del(store, id) {
  const tx = db.transaction(store, 'readwrite'); tx.objectStore(store).delete(id); return finish(tx);
}
// One transaction: either all of it is replaced or none of it.
export function replaceAll(data) {
  const tx = db.transaction(STORES, 'readwrite'), done = finish(tx);
  try {
    for (const s of STORES) { const st = tx.objectStore(s); st.clear(); for (const v of data[s]) st.put(v); }
  } catch (e) { tx.abort(); done.catch(() => {}); throw e; }
  return done;
}
