// The hearth of the house of records as the curios menu draws it (curiosRoom.ts; from play, Kenneth's: "improve
// fireplace column, think it looks too basic"), after the room's own (world/rooms.ts `hearth`): a chimney breast of
// coursed stone to the ceiling, its opening 0.6 of its width under a segmental arch of voussoirs with a keystone, iron
// firedogs and three logs, a fire in layered tongues, the hearth stone before it lit by a soft glow, a timber mantel
// with a moulded edge on a corbel at each end, and the fire irons on their stand. Drawn flat in the menu's ink and gold:
// no animation (a loop in an SVG repaints it every frame), its glow two gradients.
import { mulberry } from '../../../util';

/** the opening's half width, a share of the piece's width (the room's: 1.2 m of the breast's 2.0, the piece 2.26) */
const OPENING = 0.27;
/** the opening's top at its jambs, its arch's crown (m), and the arch's voussoir band (px) */
const SPRING = 0.86;
const CROWN = 1.0;
const BAND = 6;
/** a course of the breast's stone, and a block's usual length (px) */
const COURSE = 8;
const BLOCK = 21;
/** the mantel's parts under its top, as px down from the shelf's top: the shelf, its bead, its cove, its frieze; and
 *  its corbels' foot */
const SHELF = 5;
const BEAD = 6.5;
const COVE = 9;
const FRIEZE = 16;
const CORBEL = 25;

const f = (n: number): string => n.toFixed(1);

/** A rectangle's markup (px), in class `cls`. */
const box = (cls: string, x0: number, y0: number, x1: number, y1: number, round = 0): string =>
  `<rect class="${cls}" x="${f(x0)}" y="${f(y0)}" width="${f(x1 - x0)}" height="${f(y1 - y0)}"`
  + `${round ? ` rx="${round}"` : ''}/>`;

/** An arched opening's path data: its jambs from `foot` up to `spring`, its arch's crown at `crown` (px). */
const arched = (x0: number, x1: number, foot: number, spring: number, crown: number): string =>
  `M${f(x0)},${f(foot)} L${f(x0)},${f(spring)} Q${f((x0 + x1) / 2)},${f(2 * crown - spring)} ${f(x1)},${f(spring)} `
  + `L${f(x1)},${f(foot)} Z`;

/** A point on the arch's curve at `t` (0 to 1), and its outward normal. */
function onArch(x0: number, x1: number, spring: number, crown: number, t: number): { x: number; y: number;
  nx: number; ny: number } {
  const control = 2 * crown - spring;
  const x = (1 - t) * (1 - t) * x0 + 2 * t * (1 - t) * ((x0 + x1) / 2) + t * t * x1;
  const y = (1 - t) * (1 - t) * spring + 2 * t * (1 - t) * control + t * t * spring;
  const dx = 2 * (1 - t) * ((x0 + x1) / 2 - x0) + 2 * t * (x1 - (x0 + x1) / 2);
  const dy = 2 * (1 - t) * (control - spring) + 2 * t * (spring - control);
  const long = Math.hypot(dx, dy) || 1;
  return { x, y, nx: dy / long, ny: -dx / long };
}

/** A tongue of flame from (`x`, `y`), `wide` across and `high` tall, its tip leaning `lean` px aside. */
const tongue = (cls: string, x: number, y: number, wide: number, high: number, lean: number): string => {
  const [l, r, top] = [x - wide / 2, x + wide / 2, y - high];
  return `<path class="${cls}" d="M${f(l)},${f(y)} C${f(l)},${f(y - high * 0.45)} ${f(x - wide * 0.1 + lean * 0.5)},`
    + `${f(y - high * 0.62)} ${f(x + lean)},${f(top)} C${f(x + wide * 0.18 + lean * 0.4)},${f(y - high * 0.6)} `
    + `${f(r)},${f(y - high * 0.38)} ${f(r)},${f(y)} Z"/>`;
};

/** The breast's stone between `x0` and `x1`, `top` to `foot`: its courses' joints staggered, a few blocks a tone
 *  lighter or darker, seeded so it's drawn the same each time. */
function coursed(x0: number, x1: number, top: number, foot: number): string {
  const rng = mulberry(71);
  let joints = '';
  let tones = '';
  for (let row = 0, y = foot; y > top; row++, y -= COURSE) {
    const y0 = Math.max(top, y - COURSE);
    if (y0 > top) joints += `M${f(x0)},${f(y0)}H${f(x1)}`;
    for (let x = x0 + (row % 2 ? BLOCK / 2 : 0) + rng() * 4; x < x1 - 3; x += BLOCK * (0.8 + rng() * 0.45)) {
      if (x > x0 + 3) joints += `M${f(x)},${f(y0)}V${f(y)}`;
      if (rng() < 0.3) tones += box(rng() < 0.5 ? 'cu-stone-tone' : 'cu-stone-dim', x, y0, Math.min(x + BLOCK * 0.8, x1), y);
    }
  }
  return tones + `<path class="cu-joint" d="${joints}"/>`;
}

/** The arch's voussoirs and its jambs' quoins round the opening, with its keystone. */
function surround(x0: number, x1: number, foot: number, spring: number, crown: number): string {
  let out = `<path class="cu-stone-lit" d="${arched(x0 - BAND, x1 + BAND, foot, spring - BAND * 0.4, crown - BAND)}"/>`;
  let joints = '';
  for (let k = 1; k < 7; k++) {
    if (k === 3 || k === 4) continue;
    const p = onArch(x0, x1, spring, crown, k / 7);
    joints += `M${f(p.x)},${f(p.y)}L${f(p.x + p.nx * BAND * 1.3)},${f(p.y + p.ny * BAND * 1.3)}`;
  }
  for (let y = spring + 9; y < foot - 4; y += 10) {
    joints += `M${f(x0 - BAND)},${f(y)}H${f(x0)}M${f(x1)},${f(y)}H${f(x1 + BAND)}`;
  }
  const mid = (x0 + x1) / 2;
  const key = `M${f(mid - 4)},${f(crown)} L${f(mid - 5.5)},${f(crown - BAND - 3)} L${f(mid + 5.5)},${f(crown - BAND - 3)} `
    + `L${f(mid + 4)},${f(crown)} Z`;
  out += `<path class="cu-joint" d="${joints}"/><path class="cu-key" d="${key}"/>`;
  return out;
}

/** The fire's bed: the firebrick at the back, the glow, the firedogs, the logs, the tongues and the embers. */
function fire(mid: number, half: number, foot: number, high: number): string {
  let out = '';
  for (let y = foot - 5; y > foot - high + 4; y -= 6) out += `<path class="cu-brick" d="M${f(mid - half)},${f(y)}H${f(mid + half)}"/>`;
  out += `<ellipse fill="url(#cu-hearth-back)" cx="${f(mid)}" cy="${f(foot - 4)}" rx="${f(half * 0.95)}" `
    + `ry="${f(high * 0.8)}"/>`;
  for (const side of [-1, 1]) {
    const x = mid + side * half * 0.62;
    out += box('cu-iron', x - 1.5, foot - 13, x + 1.5, foot - 1)
      + box('cu-iron', x - 4, foot - 2, x + 4, foot, 1)
      + `<circle class="cu-iron-lit" cx="${f(x)}" cy="${f(foot - 14)}" r="2.3"/>`;
  }
  const log = (x0: number, x1: number, y: number, thick: number, tilt: number): string => {
    const cx = (x0 + x1) / 2;
    return `<g transform="rotate(${tilt} ${f(cx)} ${f(y)})">${box('cu-log', x0, y - thick / 2, x1, y + thick / 2, thick / 2)}`
      + box('cu-log-lit', x0 + thick / 2, y - thick / 2, x1 - thick / 2, y - thick / 2 + 1.2)
      + `<ellipse class="cu-log-end" cx="${f(x1 - thick * 0.3)}" cy="${f(y)}" rx="${f(thick * 0.3)}" `
      + `ry="${f(thick * 0.45)}"/></g>`;
  };
  out += log(mid - half * 0.78, mid + half * 0.7, foot - 4, 5, -4) + log(mid - half * 0.66, mid + half * 0.8, foot - 4.5, 5, 5);
  // (low and many: a fire's tongues reach half its opening, a few higher; tall ones read as a bonfire)
  const flames: [string, number, number, number, number][] = [
    ['cu-flame-outer', -0.42, 0.32, 0.34, -3], ['cu-flame-outer', 0.44, 0.3, 0.3, 4], ['cu-flame-outer', -0.14, 0.42, 0.58, -2],
    ['cu-flame-outer', 0.18, 0.4, 0.5, 3], ['cu-flame', -0.26, 0.28, 0.4, -2], ['cu-flame', 0.28, 0.26, 0.36, 3],
    ['cu-flame', 0.02, 0.36, 0.5, 1], ['cu-flame-mid', -0.1, 0.24, 0.32, -1], ['cu-flame-mid', 0.14, 0.2, 0.26, 2],
    ['cu-flame-core', 0.02, 0.16, 0.17, 0],
  ];
  for (const [cls, x, wide, tall, lean] of flames) {
    out += tongue(cls, mid + x * half, foot - 6, wide * half, tall * high, lean);
  }
  out += log(mid - half * 0.4, mid + half * 0.45, foot - 9, 4.5, -6);
  const rng = mulberry(19);
  for (let k = 0; k < 7; k++) {
    out += `<circle class="cu-ember" cx="${f(mid + (rng() - 0.5) * half * 1.3)}" cy="${f(foot - 1.5 - rng() * 2)}" `
      + `r="${f(0.6 + rng() * 0.6)}"/>`;
  }
  return out;
}

/** The mantel over the opening, its shelf's top at `top`: the shelf with its gilt edge, the bead, the cove, the frieze,
 *  a corbel at each end and the shadow it casts on the stone. */
function mantel(x0: number, x1: number, top: number): string {
  let out = box('cu-shade', x0 + 4, top + FRIEZE, x1 - 4, top + FRIEZE + 4);
  for (const side of [-1, 1]) {
    const edge = side < 0 ? x0 + 4 : x1 - 4;
    const inner = edge - side * 9;
    out += `<path class="cu-corbel" d="M${f(edge)},${f(top + COVE)} L${f(inner)},${f(top + COVE)} `
      + `L${f(inner)},${f(top + FRIEZE + 2)} Q${f(inner)},${f(top + CORBEL)} ${f(edge)},${f(top + CORBEL)} Z"/>`
      + `<circle class="cu-corbel-lit" cx="${f((edge + inner) / 2)}" cy="${f(top + FRIEZE + 2)}" r="1.6"/>`;
  }
  out += box('cu-wood', x0 + 13, top + COVE, x1 - 13, top + FRIEZE)
    + box('cu-frieze', x0 + 18, top + COVE + 2, x1 - 18, top + FRIEZE - 2, 1)
    + box('cu-shade', x0 + 3, top + BEAD, x1 - 3, top + COVE)
    + box('cu-wood-lit', x0 + 1, top + SHELF, x1 - 1, top + BEAD)
    + box('cu-wood-lit', x0 - 2, top, x1 + 2, top + SHELF, 1)
    + `<path class="cu-mantel-edge" d="M${f(x0 - 2)},${f(top + 0.4)}H${f(x1 + 2)}"/>`;
  return out;
}

/** The fire irons on their stand at `x`, standing on `foot`: the poker, the tongs and the brush on a ring. */
function irons(x: number, foot: number): string {
  return box('cu-iron', x - 4, foot - 2, x + 4, foot, 1)
    + `<path class="cu-iron-line" d="M${f(x)},${f(foot - 2)}V${f(foot - 27)}M${f(x - 3)},${f(foot - 24)}L${f(x - 5)},`
    + `${f(foot - 3)}M${f(x + 3)},${f(foot - 24)}L${f(x + 4.5)},${f(foot - 5)}"/>`
    + `<circle class="cu-iron-ring" cx="${f(x)}" cy="${f(foot - 29)}" r="2.2"/>`
    + box('cu-brush', x + 3, foot - 7, x + 6.5, foot - 3, 1);
}

/** The hearth's markup in its piece's box (`left` to `right`, px), `up` a height's y, the mantel's top at `shelfTop`
 *  (the mantel's spots stand on it) and the breast's top at `breastTop`. */
export function drawHearth(up: (y: number) => number, left: number, right: number, shelfTop: number,
  breastTop: number): string {
  const floor = up(0);
  const mid = (left + right) / 2;
  const half = (right - left) * OPENING;
  const [x0, x1] = [left + 10, right - 10];
  const [spring, crown] = [up(SPRING), up(CROWN)];
  const defs = '<defs><radialGradient id="cu-hearth-glow"><stop offset="0" stop-color="#ffb35a" stop-opacity=".55"/>'
    + '<stop offset="1" stop-color="#ff8a2a" stop-opacity="0"/></radialGradient>'
    + '<radialGradient id="cu-hearth-back" cx=".5" cy="1" r=".9"><stop offset="0" stop-color="#ff7a24" stop-opacity=".5"/>'
    + '<stop offset=".6" stop-color="#7a2a10" stop-opacity=".25"/><stop offset="1" stop-color="#000" stop-opacity="0"/>'
    + '</radialGradient></defs>';
  return defs
    + box('cu-stone', x0, breastTop, x1, floor)
    + coursed(x0, x1, breastTop, floor)
    + box('cu-stone-lit-edge', x0, breastTop, x0 + 3, floor)
    + box('cu-shade', x1 - 7, breastTop, x1, floor)
    + surround(mid - half, mid + half, floor, spring, crown)
    + `<path class="cu-fire-box" d="${arched(mid - half, mid + half, floor, spring, crown)}"/>`
    + fire(mid, half, floor, floor - crown)
    + mantel(x0 - 4, x1 + 4, shelfTop)
    + irons(mid + half + BAND + (x1 - 7 - mid - half - BAND) / 2, floor - 2)
    + box('cu-hearthstone', left + 2, floor - 3, right - 2, floor + 3, 1)
    + box('cu-hearthstone-lit', left + 2, floor - 3, right - 2, floor - 1.8)
    + `<ellipse fill="url(#cu-hearth-glow)" cx="${f(mid)}" cy="${f(floor - 1)}" rx="${f(half * 1.7)}" ry="7"/>`;
}
