import { S } from './state.js';
import { history, fromKg, ticks, keyDate, counted, clock } from './logic.js';
import { esc, shortDate, listDate, setText, repText } from './ui.js';

const W = 340, H = 180, L = 36, R = 332, T = 12, B = 148;

function chart(points, by, unit, timed) {
  const val = p => by === 'w' ? fromKg(p.w || 0, unit) : p.r || 0;
  const vs = points.map(val), ys = ticks(Math.min(...vs), Math.max(...vs), timed);
  const t = points.map(p => keyDate(p.date).getTime()), t0 = t[0], t1 = t.at(-1);
  const x = i => t1 === t0 ? (points.length === 1 ? (L + R) / 2 : L + 8 + (R - L - 16) * i / (points.length - 1)) : L + 8 + (R - L - 16) * (t[i] - t0) / (t1 - t0);
  const y = v => B - (B - T) * (v - ys[0]) / (ys.at(-1) - ys[0]);
  const xy = points.map((_, i) => [x(i), y(vs[i])]);
  const dots = points.length > 30 ? xy.slice(-1) : xy;
  return { xy, svg: `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${BEST(by, timed)} per workout. The list below has every value.">
    ${ys.map(v => `<line x1="${L}" x2="${R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="0" y="${y(v) + 4}">${timed ? clock(v) : v}</text>`).join('')}
    <polyline points="${xy.map(p => p.join()).join(' ')}" class="trend"/>${dots.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="4.5" class="dot"/>`).join('')}
    <line class="cross" y1="${T}" y2="${B}" visibility="hidden"/>
    ${t1 === t0 ? `<text x="${(L + R) / 2}" y="172" text-anchor="middle">${shortDate(points[0].date)}</text>` : `<text x="${L}" y="172">${shortDate(points[0].date)}</text><text x="${R}" y="172" text-anchor="end">${shortDate(points.at(-1).date)}</text>`}</svg>` };
}

const BEST = (by, timed) => by === 'w' ? 'Heaviest set' : timed ? 'Longest time' : 'Most reps';

export function progress(el, [id]) {
  const used = new Map();
  for (const w of S.workouts) for (const i of w.items) if (counted(i).length && S.ex.has(i.ex) && (used.get(i.ex) || '') < w.date) used.set(i.ex, w.date);
  if (!used.size) {
    el.innerHTML = '<h1>Progress</h1><div class="box"><b>No sets logged yet</b><p>Tick off a set and its exercise shows up here, with your heaviest set each time.</p><a class="link" href="#workout">Go to Workout</a></div>';
    return;
  }
  if (!used.has(id)) id = [...used].sort((a, b) => b[1].localeCompare(a[1]))[0][0];
  const unit = S.settings.unit, timed = !!S.ex.get(id).timed, { by, points } = history(S.workouts, id, timed), c = chart(points, by, unit, timed);
  const show = p => by === 'w' ? `${fromKg(p.w || 0, unit)} ${unit}` : repText(p.r || 0, timed);
  const best = points.reduce((a, b) => (b[by] || 0) > (a[by] || 0) ? b : a), first = points[0], last = points.at(-1);
  const diff = by === 'w' ? Math.round((fromKg(last.w || 0, unit) - fromKg(first.w || 0, unit)) * 100) / 100 : (last.r || 0) - (first.r || 0);
  el.innerHTML = `<h1>Progress</h1>
    <label class="pick"><span class="hide">Exercise</span><select>${[...used.keys()].map(k => S.ex.get(k)).sort((a, b) => a.name.localeCompare(b.name)).map(e => `<option value="${e.id}" ${e.id === id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select></label>
    <dl class="stats"><div><dt>${BEST(by, timed)}, ${shortDate(best.date)}</dt><dd>${show(best)}</dd></div>
    ${points.length > 1 ? `<div><dt>Since ${shortDate(first.date)}</dt><dd>${diff > 0 ? '+' : diff < 0 ? '−' : ''}${by === 'w' ? `${Math.abs(diff)} ${unit}` : repText(Math.abs(diff), timed)}</dd></div>` : ''}</dl>
    ${c.svg}<p class="sub read" aria-live="polite">${points.length > 1 ? 'Tap the chart to see a workout.' : 'Log this exercise again to see a trend.'}</p>
    <h2>${BEST(by, timed)} in each workout</h2>
    <ul class="rows">${[...points].reverse().map(p => `<li><a class="line" href="#workout/${p.id}"><span>${listDate(p.date)}</span><span>${setText(p, unit, timed)}</span></a></li>`).join('')}</ul>`;
  el.querySelector('select').addEventListener('change', e => location.replace('#progress/' + e.target.value));
  const svg = el.querySelector('.chart'), cross = svg.querySelector('.cross'), read = el.querySelector('.read');
  const point = e => {
    const r = svg.getBoundingClientRect(), px = (e.clientX - r.left) * W / r.width;
    let k = 0; c.xy.forEach((p, i) => { if (Math.abs(p[0] - px) < Math.abs(c.xy[k][0] - px)) k = i; });
    cross.setAttribute('x1', c.xy[k][0]); cross.setAttribute('x2', c.xy[k][0]); cross.setAttribute('visibility', 'visible');
    read.textContent = `${listDate(points[k].date)}: ${setText(points[k], unit, timed)}`;
  };
  svg.addEventListener('pointerdown', point); svg.addEventListener('pointermove', point);
}
