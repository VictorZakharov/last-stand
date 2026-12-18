// The Homestead's panels share the bindings of Choose a home and the
// pause menu's brass switches. Keep the artwork clear of the live previews.
import { binding, PARTY_FRAME, place } from './coopArt';
import { bevel, switchKey, switchTrack, warmEdge } from './pauseArt';
import { cut, metal } from './bookArt';
import type { Painted, Sheet } from './kit/sheet';

function mount(element: Element, w: number, h: number): Painted {
  const owned = element.classList.contains('db-owned');
  const paid = element.classList.contains('db-paid');
  const picked = element.matches('.picked, .here, .selected, [aria-pressed=true]');
  return { key: 'home-mount-' + owned + paid + picked, shared: true, paint(c) {
    c.save();
    const rim = cut(w, h, 2, 7);
    c.clip(rim);
    const light = c.createRadialGradient(w / 2, h * .32, 0, w / 2, h * .32, Math.max(w, h) * .73);
    light.addColorStop(0, owned ? '#aaa6a126' : paid ? '#18433970' : picked ? '#a96b2766' : '#e9a34a2b');
    light.addColorStop(1, '#05030280');
    c.fillStyle = light;
    c.fill(rim);
    c.strokeStyle = metal(c, w, h);
    c.globalAlpha = picked ? 1 : .5;
    c.lineWidth = 1.5;
    c.stroke(rim);
    for (const x of [0, w]) for (const y of [0, h]) {
      c.save();
      c.translate(x, y);
      c.scale(x ? -1 : 1, y ? -1 : 1);
      c.strokeStyle = '#eec078';
      c.lineWidth = 1;
      c.stroke(new Path2D('M5 18V11L11 5H18 M8 14L14 8'));
      c.restore();
    }
    c.restore();
  } };
}

export const homeArt: Sheet = [
  ...PARTY_FRAME,
  { ...binding, at: '.ar-tools aside, .cu-confirm-card' },
  { at: '.sm-title, .ar-heading, .cu-invite', text: { face: 'display', color: '#ffe5ac',
    weight: 700, spacing: .8, shadows: [{ x: 0, y: 2, blur: 3, color: '#090401' }] } },
  { at: '.ar-piece, .cu-item, .db-card:not([data-design]), .cs-item', paint: mount, marks: warmEdge },
  // On furniture the price sits directly under the warm edge. Keep just the engraved frame.
  { at: '.db-card[data-design]', paint: mount },
  { at: '.cu-head, .cu-wall', paint: place },
  { at: '.ar-order, .ar-list .btn:not([aria-pressed=true]), .db-pay, .db-tracking', paint: place },
  { at: '.ar-quick, .ar-fold, footer [data-action=save], footer [data-action=more]',
    paint: bevel, marks: warmEdge, look: { radius: 6 } },
  { at: '#arrange nav, .ar-choices, .mc-tabs', paint: switchTrack,
    look: { fill: '#130d07', radius: 7 }, ring: () => '' },
  { at: '#arrange nav button, .ar-choices button, .mc-tabs button', paint: switchKey,
    look: { fill: 'transparent', border: 'transparent' }, ring: () => '',
    text: { weight: 700, color: '#dac6a6' } },
  { at: '#arrange nav [aria-pressed=true], .ar-choices [aria-pressed=true], .mc-tabs .active',
    text: { color: '#fff1bf', shadows: [{ x: 0, y: 1, blur: 2, color: '#0c0803' }] } },
  { at: '.ar-list [aria-pressed=true], .tr-h [aria-pressed=true]',
    look: { fill: ['#74461a', '#321907'], border: '#d9ab65' }, text: { color: '#fff1c2' } },
  { at: '[data-action=record]', look: { fill: ['#754615', '#361c07'] }, text: { color: '#fff1bf' } },
];
