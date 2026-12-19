// Art for the bank receipt. The rule and button come from the pause menu.
// Paint one small chest per rarity, regardless of the number of items in a haul.
import { cut, fern, metal } from './bookArt';
import { engraving } from './gearTrim';
import { alpha, mix } from './kit/theme';
import type { Mark, Painted } from './kit/sheetRules';

/** Leave the typeface at its natural width, particularly on a short screen. */
export const BANK_TITLE = `<svg viewBox="0 0 900 120" role="img" aria-label="Banked Spoils">
  <text x="450" y="91" text-anchor="middle" font-family="Cinzel, Georgia, serif" font-weight="900"
    font-size="81" letter-spacing="6" fill="url(#logo-steel)" filter="url(#logo-metal)">BANKED SPOILS</text>
</svg>`;

export function laurels(_: Element, w: number, h: number): Painted {
  return { key: 'bank-laurels', shared: true, paint(c) {
    for (const side of [-1, 1]) {
      c.save();
      c.translate(w / 2 + side * h * 3.5, h * .64);
      c.scale(side * h / 54, h / 54);
      c.rotate(-.4);
      fern(c, 47);
      c.rotate(.46);
      fern(c, 30);
      c.restore();
    }
  } };
}

// The ring turns all four corners without a join. Only the highlights stretch.
export const bankTrim = [false, true].map((bottom): Mark => ({
  inset: bottom ? ['auto', 18, 0, 18] : [0, 18, 'auto', 18],
  picture: { key: 'bank-trim-' + bottom, size: [640, 8], shared: true, paint(c) {
    c.save();
    if (bottom) c.transform(1, 0, 0, -1, 0, 8);
    engraving(c, 640, 0, false);
    c.restore();
  } },
}));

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
    const brass = metal(c, 80, 64);
    const shade = (share: number) => mix(colour, share, '#140a0a');
    const panel = (path: string, fill: string | CanvasGradient, edge: string | CanvasGradient = '#100706', width = 1.5) => {
      const shape = new Path2D(path);
      c.fillStyle = fill;
      c.fill(shape);
      c.strokeStyle = edge;
      c.lineWidth = width;
      c.stroke(shape);
    };
    c.lineJoin = 'round';
    c.fillStyle = '#0009';
    c.beginPath();
    c.ellipse(40, 60, 35, 5, 0, 0, 2 * Math.PI);
    c.fill();

    // Recess the planks between the foot and the light under the lid.
    const wood = c.createLinearGradient(0, 32, 0, 62);
    wood.addColorStop(0, shade(.74));
    wood.addColorStop(.32, shade(.27));
    wood.addColorStop(1, '#170b09');
    panel('M5 30L57 35L75 26V54L57 64L5 58Z', wood);
    panel('M57 35L75 26V54L57 64Z', shade(.12));
    panel('M5 45L57 50L75 41V43L57 52L5 47Z', '#120908', '#0000');
    panel('M4 54L57 60L76 50V55L57 65L4 59Z', brass);

    // The bands follow the same arch as the lid, then drop down the front.
    const lid = c.createLinearGradient(0, 4, -3, 31);
    lid.addColorStop(0, shade(.3));
    lid.addColorStop(.22, mix(colour, .72, '#ffe1a6'));
    lid.addColorStop(.48, shade(.72));
    lid.addColorStop(1, shade(.11));
    panel('M3 30Q3 7 15 5L68 10Q57 12 57 35Z', lid, '#100706', 3);
    panel('M57 35Q57 12 68 10Q77 10 77 26Z', shade(.26), brass, 2.5);
    panel('M3 27L57 32L77 23V29L57 39L3 33Z', brass);
    for (const x of [8, 44]) {
      c.save();
      c.translate(x, (x - 3) * .095);
      panel('M0 28Q0 8 11 5H18Q7 9 7 29V58H0Z', brass);
      c.fillStyle = '#fff2bb';
      c.fill(new Path2D('M1 23Q2 9 11 6Q5 10 4 23Z'));
      for (const y of [22, 40, 53]) {
        c.fillStyle = '#391b0b';
        c.fillRect(2, y, 3, 3);
        c.fillStyle = '#ffe6a1';
        c.fillRect(2, y, 2, 1);
      }
      c.restore();
    }
    c.shadowColor = colour;
    c.shadowBlur = 6;
    panel('M4 30L57 35L76 26V29L57 38L4 33Z', colour, '#240e05', 1);
    c.shadowBlur = 0;
    c.strokeStyle = '#fff6d1';
    c.lineWidth = 1;
    c.stroke(new Path2D('M15 32L50 35.5'));

    // A raised jewel with a bright crown and a dark lower facet.
    panel('M18 34L30 21L43 36L30 52Z', brass);
    panel('M22 34L30 25L39 36L30 47Z', colour, '#2c1306', 2);
    c.fillStyle = '#fff9debb';
    c.fill(new Path2D('M23 34L30 26L28 33L36 35Z'));
    c.fillStyle = '#20041299';
    c.fill(new Path2D('M23 35L32 38L38 36L30 46Z'));
    c.fillStyle = '#fff3bd';
    c.fill(new Path2D('M16 4L17.5 10L24 12L17.5 13L16 20L15 13L9 12L15 10Z'));
    c.restore();
  } };
}
