// Play together and the two Homestead dialogs use the pause menu's binding,
// keyboard and brasswork. Keep these small images shared across the roster.
import { cut, fern, metal } from './bookArt';
import { bevel, bindingMarks, warmEdge } from './pauseArt';
import { SHORT } from './controlsSheet';
import { covered } from './coopRoomSheet';
import { heroColour } from '../data/heroColours';
import type { Player } from '../entities/player';
import { portraitHtml } from './portraitPicker';
import type { Mark, Painted, Sheet } from './kit/sheetRules';

export const binding: Sheet[number] = {
  at: '.modal-box', ring: () => '', marks: bindingMarks,
  look: { fill: ['#211408', '#0a0705'], radial: { y: 0, stop: .59 }, border: '#090604', radius: 16 },
};

export const BRASS_BUTTONS: Sheet = [
  { at: '.btn', paint: bevel, marks: warmEdge, ring: () => '', look: { radius: 6 } },
  { at: '.btn:not(.primary, .danger)', look: { fill: ['#291b0d', '#0c0805'] } },
  { at: '.btn.primary', look: { fill: ['#78450a', '#210f02'] } },
  { at: '.btn.danger', look: { fill: ['#54190c', '#210603'] } },
];

export const PARTY_FRAME: Sheet = [
  binding,
  ...BRASS_BUTTONS,
  { at: '.party-face, .coop-card-face', flex: true, box: () => {
    const side = SHORT() ? 35 : 50;
    return { width: side, height: side, shrink: 0, border: 0, overflow: 'hidden', alignItems: 'center', justify: 'center' };
  } },
  { at: '.party-face', look: { radius: 30, fill: '#100b08' }, paint: portraitBed, marks: [rim()] },
  { at: '.party-face > img', box: { width: '100%', height: '100%' }, look: { radius: 30 }, paint: covered },
  { at: '.party-face > svg', picture: () => SHORT() ? [30, 30] : [43, 43] },
  // (a compact party list's faces as a short screen's: `.coop-list.compact`, coop.ts)
  { at: '.coop-list.compact .coop-card-face', box: { width: 35, height: 35 } },
  { at: '.coop-list.compact .coop-card-face > svg', picture: [30, 30] },
];

// These strings are UI titles only. Player names always remain text nodes.
export function steelTitle(words: 'Arrange Homestead' | 'Play together' | 'Choose a home' | 'Invite guests' | 'Great Ledger' | 'Chronicle'): string {
  // Let the shorter Chronicle title use the typeface's natural proportions.
  const chronicle = words === 'Chronicle';
  const fit = chronicle ? '' : 'textLength="564" lengthAdjust="spacingAndGlyphs"';
  return `<svg aria-hidden="true" viewBox="0 0 600 ${chronicle ? 120 : 88}"><text x="300" y="${chronicle ? 90 : 66}" text-anchor="middle" font-family="Cinzel, Georgia, serif" font-weight="900" font-size="${chronicle ? 78 : 59}" letter-spacing="4" ${fit} fill="url(#logo-steel)" filter="url(#logo-metal)">${words.toUpperCase()}</text></svg>`;
}

export function faceHtml(p: Player | null | undefined, card = false): string {
  const colour = p && heroColour(p.colour)?.swatch;
  return `<span aria-hidden="true" class="party-face${card ? ' coop-card-face' : ''}" style="--tint:${colour || '#926033'}">${p ? portraitHtml(p) : ''}</span>`;
}

function portraitBed(element: Element, w: number, h: number): Painted {
  const tint = (element as HTMLElement).style.getPropertyValue('--tint');
  return { key: 'party-face-' + tint + !!element.childElementCount, shared: true, paint(c) {
    const g = c.createRadialGradient(w / 2, h * .65, 0, w / 2, h / 2, w * .55);
    g.addColorStop(0, tint); g.addColorStop(1, '#100905');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    if (!element.childElementCount) {
      c.save();
      c.translate(w / 2, h / 2);
      c.fillStyle = '#f6d694';
      c.fill(new Path2D('M-10 0L0 -10L10 0H7V8H2V1H-2V8H-7V0Z'));
      c.restore();
    }
  } };
}

function rim(): Mark {
  return { inset: 0, picture: { key: 'party-rim', shared: true, size: [64, 64], paint(c) {
    c.beginPath();
    c.arc(32, 32, 29.5, 0, Math.PI * 2);
    c.lineWidth = 5; c.strokeStyle = '#1d1007'; c.stroke();
    c.lineWidth = 2; c.strokeStyle = metal(c, 64, 64); c.stroke();
    c.beginPath();
    c.arc(32, 32, 26.8, 0, Math.PI * 2);
    c.lineWidth = .85; c.strokeStyle = '#fbc87894'; c.stroke();
  } } };
}

/** A long, recessed setting with a lit edge next to the portrait. */
export function place(element: Element, w: number, h: number): Painted {
  const empty = element.classList.contains('empty');
  const own = element.matches('.mine, .own, .picked');
  const guest = element.classList.contains('invited');
  return { key: 'party-place-' + own + guest + empty, shared: true, paint(c) {
    c.save();
    const p = cut(w, h, 1, 8);
    const g = c.createLinearGradient(0, 0, w, h * .25);
    g.addColorStop(0, empty ? '#20170e' : guest ? '#21342c' : own ? '#62401b' : '#37271b');
    g.addColorStop(.5, empty ? '#120d09' : guest ? '#13211d' : own ? '#2c1e0c' : '#1b130d');
    g.addColorStop(1, empty ? '#100c08' : '#130d08');
    c.fillStyle = g;
    c.fill(p);
    c.globalAlpha = empty ? .16 : own ? .92 : .45;
    c.strokeStyle = metal(c, w, h);
    c.lineWidth = 1;
    c.stroke(p);
    c.clip(p);
    const depth = c.createLinearGradient(0, 1, 0, h);
    depth.addColorStop(0, '#ffdd9655');
    depth.addColorStop(.22, 'transparent');
    depth.addColorStop(.8, 'transparent');
    depth.addColorStop(1, '#000a');
    c.fillStyle = depth;
    c.fillRect(0, 0, w, h);
    c.restore();
  } };
}

export function vacant(): Painted {
  return { key: 'vacant-seat', shared: true, size: [48, 48], paint(c) {
    c.save();
    c.translate(24, 24);
    c.strokeStyle = '#926636'; c.lineWidth = 1;
    c.beginPath(); c.arc(0, 0, 19, 0, 2 * Math.PI); c.stroke();
    c.fillStyle = '#a88051';
    c.beginPath(); c.arc(0, -5, 5, 0, 2 * Math.PI); c.fill();
    c.fill(new Path2D('M-10 8Q-9 1 0 1Q9 1 10 8Q0 14 -10 8Z'));
    c.restore();
  } };
}

export function fellowship(): Painted {
  return { key: 'party-banner', shared: true, size: [72, 58], paint(c) {
    c.save();
    c.translate(36, 29);
    for (const side of [-1, 1]) {
      c.save(); c.scale(side, 1); c.translate(2, 20); c.rotate(-.49); fern(c, 30); c.restore();
    }
    const shield = new Path2D('M-17 -17L0 -23L17 -17V-3Q17 9 0 19Q-17 9 -17 -3Z');
    c.lineWidth = 2;
    c.strokeStyle = metal(c, 35, 42);
    c.fillStyle = '#142133'; c.fill(shield); c.stroke(shield);
    c.fillStyle = '#ffda89';
    c.fill(new Path2D('M0 -18L3 -8L10 -5L3 -3L0 10L-3 -3L-10 -5L-3 -8Z'));
    c.restore();
  } };
}
