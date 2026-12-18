// The Chronicle and save slots share the pause menu's brasswork. Each seal
// is one small atlas tile, with the number or record icon drawn over it.
import { cut, metal } from './bookArt';
import { BRASS_BUTTONS } from './coopArt';
import type { Painted, Sheet } from './kit/sheet';

export const chronicleButtons: Sheet = BRASS_BUTTONS.map(rule => ({
  ...rule, at: '.vc-page[data-page="chronicle"] ' + rule.at,
}));

export function seal(element: Element): Painted {
  const active = !!element.closest('.current');
  return { key: 'chronicle-seal-' + active, size: [48, 48], shared: true, paint(c) {
    const face = c.createRadialGradient(21, 15, 0, 24, 23, 24);
    face.addColorStop(0, active ? '#95541b' : '#483221');
    face.addColorStop(.8, active ? '#391901' : '#160e08');
    face.addColorStop(1, '#090402');
    c.fillStyle = face;
    c.strokeStyle = metal(c, 48, 48);
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(24, 24, 22, 0, 2 * Math.PI);
    c.fill();
    c.stroke();
    c.lineWidth = .7;
    c.strokeStyle = active ? '#ffcf7f' : '#92613a';
    c.beginPath();
    c.arc(24, 24, 19.5, 0, 2 * Math.PI);
    c.stroke();
  } };
}

/** A recessed strip behind the figures, with a thin lip catching the light. */
export function recordWell(_: Element, w: number, h: number): Painted {
  return { key: 'chronicle-well', shared: true, paint(c) {
    const bed = c.createLinearGradient(0, 0, 0, h);
    bed.addColorStop(0, '#080504');
    bed.addColorStop(.6, '#191109');
    bed.addColorStop(1, '#241709');
    c.fillStyle = bed;
    c.strokeStyle = '#583b1f';
    const shape = cut(w, h, 1, 5);
    c.fill(shape);
    c.stroke(shape);
  } };
}
