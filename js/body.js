import { FRONT, BACK, FRONT_OUTLINE, BACK_OUTLINE } from './body-data.js';
import { MUSCLES } from './logic.js';

export const STEP = { '-1': 'var(--skin)', 0: 'var(--none)', 1: 'var(--l1)', 2: 'var(--l2)', 3: 'var(--l3)' };
let uid = 0;

function side(parts, outline, viewBox, label, fill) {
  const draw = p => {
    if (!p.m) return `<path d="${p.d}" class="limb"/>`;
    let s = `<path d="${p.d}" data-m="${p.m}" fill="${fill(p.m)}"/>`;
    if (p.m === 'frontdelts') {
      // The drawing has one shape per shoulder. Its outer part stands for the side delt.
      const id = 'd' + ++uid;
      const [area, edge] = p.left ? ['0,250 262,250 205,420 0,420', '262,250 205,420'] : ['724,250 462,250 519,420 724,420', '462,250 519,420'];
      s += `<clipPath id="${id}a"><polygon points="${area}"/></clipPath><clipPath id="${id}b"><path d="${p.d}"/></clipPath>
        <path d="${p.d}" clip-path="url(#${id}a)" data-m="sidedelts" fill="${fill('sidedelts')}"/><polyline points="${edge}" clip-path="url(#${id}b)" class="cut"/>`;
    }
    return s;
  };
  return `<svg viewBox="${viewBox}" role="img" aria-label="${label}"><path d="${outline}" class="outline"/>${parts.map(draw).join('')}</svg>`;
}
// fill: muscle id -> colour
export const bodyMap = (fill, note = 'The list below has the same numbers.') => `<div class="maps">
  ${side(FRONT, FRONT_OUTLINE, '40 80 644 1290', `Front of the body. ${note}`, fill)}
  ${side(BACK, BACK_OUTLINE, '764 80 644 1290', `Back of the body. ${note}`, fill)}</div>`;
export const only = m => bodyMap(x => x === m ? 'var(--l2)' : 'var(--none)', `${MUSCLES[m]} highlighted.`);
