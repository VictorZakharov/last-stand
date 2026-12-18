// Art for the bank receipt. The frame, rule and button come from the pause menu.
// Paint one small chest per rarity, regardless of the number of items in a haul.
import { cut, fern, metal } from './bookArt';
import { alpha, mix } from './kit/theme';
import type { Painted } from './kit/sheet';

/** Leave the typeface at its natural width, particularly on a short screen. */
export const BANK_TITLE = `<svg viewBox="0 0 900 120" role="img" aria-label="Banked Spoils">
  <text x="450" y="91" text-anchor="middle" font-family="Cinzel, Georgia, serif" font-weight="900"
    font-size="81" letter-spacing="6" fill="url(#logo-steel)" filter="url(#logo-metal)">BANKED SPOILS</text>
</svg>`;

export function laurels(_: Element, w: number, h: number): Painted {
  return { key: 'bank-laurels', shared: true, paint(c) {
    for (const side of [-1, 1]) {
      c.save();
      c.translate(w / 2 + side * h * 3.5, h * .68);
      c.scale(side * h / 54, h / 54);
      c.rotate(-.4);
      fern(c, 47);
      c.rotate(.46);
      fern(c, 30);
      c.restore();
    }
  } };
}

/** Rarity colours are kept in hex for the kit's colour helpers. */
function tint(element: Element): string {
  return element.closest<HTMLElement>('.chip')!.style.getPropertyValue('--c');
}

export function reward(element: Element, w: number, h: number): Painted {
  const colour = tint(element);
  return { key: 'bank-reward-' + colour, shared: true, paint(c) {
    const shape = cut(w, h, 1, 6);
    const bed = c.createLinearGradient(0, 0, w, h * .4);
    bed.addColorStop(0, mix(colour, .26, '#19110b'));
    bed.addColorStop(.48, mix(colour, .065, '#120e0a'));
    bed.addColorStop(1, '#0d0906');
    c.fillStyle = bed;
    c.fill(shape);
    const rim = c.createLinearGradient(0, 0, w, 0);
    rim.addColorStop(0, colour);
    rim.addColorStop(.34, alpha(colour, .42));
    rim.addColorStop(1, '#54371d');
    c.strokeStyle = rim;
    c.stroke(shape);
    c.fillStyle = colour;
    c.fillRect(1, 8, 2, h - 16);
  } };
}

export function chest(element: Element): Painted {
  const colour = tint(element);
  return { key: 'bank-chest-' + colour, shared: true, size: [80, 70], paint(c) {
    c.save();
    const lid = new Path2D('M5 33V24Q5 10 17 10H63Q75 10 75 24V33Z');
    const base = new Path2D('M7 37H73V57L69 61H11L7 57Z');
    const brass = metal(c, 80, 70);
    const leather = c.createLinearGradient(0, 10, 0, 62);
    leather.addColorStop(0, '#120905');
    leather.addColorStop(.19, mix(colour, .58, '#774121'));
    leather.addColorStop(.42, '#130907');
    leather.addColorStop(.55, mix(colour, .32, '#462414'));
    leather.addColorStop(1, '#160e09');
    for (const part of [lid, base]) {
      c.lineWidth = 6;
      c.strokeStyle = '#080503';
      c.stroke(part);
      c.fillStyle = leather;
      c.fill(part);
      c.strokeStyle = brass;
      c.lineWidth = 2;
      c.stroke(part);
    }
    for (const x of [14, 61]) {
      c.fillStyle = '#140c05';
      c.fillRect(x - 1, 11, 8, 49);
      c.fillStyle = brass;
      c.fillRect(x, 11, 6, 49);
      c.fillStyle = '#4d2a11';
      for (const y of [16, 28, 43, 55]) c.fillRect(x + 2, y, 2, 2);
    }
    c.shadowColor = colour;
    c.shadowBlur = 8;
    c.fillStyle = colour;
    c.fillRect(6, 34, 68, 2);
    c.shadowBlur = 0;
    c.fillStyle = '#1d1007';
    const lock = new Path2D('M26 35L40 19L54 35L40 51Z');
    c.fill(lock);
    c.stroke(lock);
    c.fillStyle = colour;
    c.fill(new Path2D('M30 35L40 23L50 35L40 47Z'));
    c.fillStyle = '#ffffff99';
    c.fill(new Path2D('M30 35L40 23V35Z'));
    c.fillStyle = '#12040880';
    c.fill(new Path2D('M30 35H50L40 47Z'));
    c.restore();
  } };
}
