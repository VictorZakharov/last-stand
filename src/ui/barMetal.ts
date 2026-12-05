// The bottom bar's metalwork painted with the canvas (beside `barArt.ts`, its ornaments, and `barFrames.ts`, its
// pills): the skill bar's frame (a bevelled gold band with cut corners, a jewelled clasp at each side where a bar
// meets it, a low sprig along its top) and the housing that carries each bar from its orb into that frame (a gold
// band along its top and its foot, dark metal between). Procedural and our own. The frame and the housings are
// painted as their edges alone, in strips (`strip`): their middles are plain panels, so the label atlas holds a
// tenth of what the whole frames would take.
import { mulberry } from '../util';
import { GOLD_LINE, gold, stud } from './barArt';

type Paint = (c: CanvasRenderingContext2D, scale: number) => void;

/** the skill bar's frame: how far its ornaments reach past the tray's box, how far its band and inner shade reach
 *  into it, its corners' cut, its gold band's width (px of the HUD) */
export const FRAME = { reach: 8, edge: 15, cut: 9, band: 5 };
/** a clasp at the frame's side, where a bar meets it: half its width and half its height */
const CLASP = { w: 8, h: 21 };
/** a housing's edge strip: its height, how far its sprig rises over its band, its band's width */
export const HOUSING = { strip: 16, rise: 4, band: 4, tall: 72 };

/** the gold's light, body and shade down a bevel, and the dark metal behind it */
const BEVEL_GOLD = ['#ffeaa8', '#cf9d4f', '#5e3f18'];
export const METAL: [string, string] = ['#2e2620', '#0b0908'];
/** the clasps' jewels: the health's side and the energy's (light, body, deep) */
const RUBY = ['#ffb09a', '#c81820', '#3a0206'];
const TEAL = ['#b8fff4', '#16a898', '#022e2b'];

/** Fine grain over `x`, `y`, `w` by `h`: specks of light and dark, the same every time (`seed`), as cast metal. */
function grain(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number): void {
  const random = mulberry(seed);
  const count = Math.round((w * h) / 9);
  for (let i = 0; i < count; i++) {
    const light = random() < 0.4;
    c.fillStyle = light ? 'rgba(255,230,190,.05)' : 'rgba(0,0,0,.16)';
    c.fillRect(x + random() * w, y + random() * h, 1, 1);
  }
}

/** A box `w` by `h` with its corners cut, drawn `d` inside its edge (a sub-path: several make a ring). */
function cutBox(c: CanvasRenderingContext2D, w: number, h: number, d: number): void {
  const k = Math.max(0, FRAME.cut - d * 0.586);
  c.moveTo(d + k, d);
  c.lineTo(w - d - k, d);
  c.lineTo(w - d, d + k);
  c.lineTo(w - d, h - d - k);
  c.lineTo(w - d - k, h - d);
  c.lineTo(d + k, h - d);
  c.lineTo(d, h - d - k);
  c.lineTo(d, d + k);
  c.closePath();
}

/** A lozenge round `x`, `y`, `rx` and `ry` to its points (a sub-path). */
function lozenge(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number): void {
  c.moveTo(x, y - ry);
  c.lineTo(x + rx, y);
  c.lineTo(x, y + ry);
  c.lineTo(x - rx, y);
  c.closePath();
}

/** A leaf from `x`, `y` to `length` along `angle`, `wide` across its belly, in gold with a dark edge. */
function leaf(c: CanvasRenderingContext2D, x: number, y: number, angle: number, length: number, wide: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(length * 0.45, -wide, length, 0);
  c.quadraticCurveTo(length * 0.45, wide, 0, 0);
  c.fillStyle = gold(c, 0, -wide, length, wide);
  c.fill();
  c.lineWidth = 0.8;
  c.strokeStyle = GOLD_LINE;
  c.stroke();
  c.restore();
}

/** A clasp round `x`, `y`: a gold lozenge with a jewel of `hue` set in it. */
function clasp(c: CanvasRenderingContext2D, x: number, y: number, hue: string[], scale: number): void {
  c.save();
  c.shadowColor = 'rgba(0,0,0,.8)';
  c.shadowBlur = 4 * scale;
  c.beginPath();
  lozenge(c, x, y, CLASP.w, CLASP.h);
  c.fillStyle = gold(c, x - CLASP.w, y - CLASP.h, x + CLASP.w, y + CLASP.h);
  c.fill();
  c.restore();
  c.lineWidth = 1;
  c.strokeStyle = GOLD_LINE;
  c.stroke();
  // (its upper faces lit, as a bevel)
  c.beginPath();
  c.moveTo(x - CLASP.w + 1.6, y);
  c.lineTo(x, y - CLASP.h + 2.4);
  c.lineTo(x + CLASP.w - 1.6, y);
  c.lineWidth = 0.9;
  c.strokeStyle = 'rgba(255,248,220,.8)';
  c.stroke();
  const jewel = c.createLinearGradient(x - 3, y - 9, x + 3, y + 9);
  jewel.addColorStop(0, hue[0]);
  jewel.addColorStop(0.45, hue[1]);
  jewel.addColorStop(1, hue[2]);
  c.beginPath();
  lozenge(c, x, y, 3.6, 10);
  c.fillStyle = jewel;
  c.fill();
  c.lineWidth = 0.8;
  c.strokeStyle = 'rgba(20,6,0,.9)';
  c.stroke();
  c.beginPath();
  c.arc(x - 0.8, y - 3.5, 0.9, 0, Math.PI * 2);
  c.fillStyle = 'rgba(255,255,255,.85)';
  c.fill();
}

/** The skill bar's frame round a tray `w` by `h` (its box at 0, 0; its ornaments reach `FRAME.reach` past it): a
 *  dark line, a gold band bevelled from its lit top to its shaded foot, a dark lip, a faint gold line inside, the
 *  tray's own shade under its upper edge; a stud at each cut corner, a clasp at each side, a sprig along its top. */
function paintFrame(c: CanvasRenderingContext2D, scale: number, w: number, h: number): void {
  const ring = (from: number, to: number, style: string | CanvasGradient): void => {
    c.beginPath();
    cutBox(c, w, h, from);
    cutBox(c, w, h, to);
    c.fillStyle = style;
    c.fill('evenodd');
  };
  const inner = 1.2 + FRAME.band;
  // (the recess: the frame's shade on the tray under its upper edge, and the metal's grain there)
  c.save();
  c.beginPath();
  cutBox(c, w, h, inner);
  c.clip();
  const shade = c.createLinearGradient(0, inner, 0, FRAME.edge + 6);
  shade.addColorStop(0, 'rgba(0,0,0,.7)');
  shade.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = shade;
  c.fillRect(0, 0, w, FRAME.edge + 6);
  grain(c, 0, 0, w, FRAME.edge, 11);
  grain(c, 0, h - FRAME.edge, w, FRAME.edge, 12);
  c.restore();
  // (the band, from outside in)
  const bevel = c.createLinearGradient(0, 0, 0, h);
  bevel.addColorStop(0, BEVEL_GOLD[0]);
  bevel.addColorStop(0.5, BEVEL_GOLD[1]);
  bevel.addColorStop(1, BEVEL_GOLD[2]);
  ring(0, 1.2, GOLD_LINE);
  ring(1.2, inner, bevel);
  const lit = c.createLinearGradient(0, 0, 0, h * 0.6);
  lit.addColorStop(0, 'rgba(255,252,232,.85)');
  lit.addColorStop(1, 'rgba(255,252,232,0)');
  ring(1.2, 2.2, lit);
  ring(inner - 1.2, inner, 'rgba(50,26,4,.55)');
  ring(inner, inner + 1.3, '#120b04');
  ring(inner + 3.2, inner + 4.1, 'rgba(250,215,140,.34)');
  // (a stud on each cut corner)
  const k = FRAME.cut / 2;
  for (const [x, y] of [[k, k], [w - k, k], [w - k, h - k], [k, h - k]]) stud(c, x, y, 3.2);
  // (the sprig along its top: a lozenge on the band, a leaf lying each way from it)
  const top = 1.2 + FRAME.band / 2;
  for (const dir of [-1, 1]) {
    leaf(c, w / 2 + dir * 9, top, dir > 0 ? -0.08 : Math.PI + 0.08, 26, 4.2);
    leaf(c, w / 2 + dir * 30, top, dir > 0 ? -0.05 : Math.PI + 0.05, 16, 3);
  }
  c.beginPath();
  lozenge(c, w / 2, top, 9, 5.4);
  c.fillStyle = gold(c, w / 2 - 9, top - 5, w / 2 + 9, top + 5);
  c.fill();
  c.lineWidth = 0.9;
  c.strokeStyle = GOLD_LINE;
  c.stroke();
  // (a clasp at each side, where a bar's housing meets the frame: the health's and the energy's jewels)
  clasp(c, 1.5, h / 2, RUBY, scale);
  clasp(c, w - 1.5, h / 2, TEAL, scale);
}

/** A strip of the frame round a tray `w` by `h`: the part of it in the box `sw` by `sh` at `x`, `y` (from the
 *  frame's own corner, `FRAME.reach` out from the tray's), cut to that box so nothing is painted past it. */
function strip(w: number, h: number, x: number, y: number, sw: number, sh: number): Paint {
  return (c, scale) => {
    c.beginPath();
    c.rect(0, 0, sw, sh);
    c.clip();
    c.translate(FRAME.reach - x, FRAME.reach - y);
    paintFrame(c, scale, w, h);
  };
}

/** A strip of the frame: where it lies from the frame's own corner, its size, its key, its paint. */
export interface FrameStrip { x: number; y: number; w: number; h: number; key: string; paint: Paint }

/** The frame round a tray `w` by `h` as four strips (its top, its foot, its sides between them), each lapping the
 *  next by a pixel so no seam shows between them. */
export function frameStrips(w: number, h: number): FrameStrip[] {
  const across = w + FRAME.reach * 2;
  const down = h + FRAME.reach * 2;
  const thick = FRAME.reach + FRAME.edge;
  const side = down - thick * 2 + 2;
  const boxes: [string, number, number, number, number][] = [
    ['top', 0, 0, across, thick],
    ['foot', 0, down - thick, across, thick],
    ['left', 0, thick - 1, thick, side],
    ['right', across - thick, thick - 1, thick, side],
  ];
  return boxes.map(([name, x, y, sw, sh]) => ({
    x, y, w: sw, h: sh, key: `trayFrame-${name}-${w}x${h}`, paint: strip(w, h, x, y, sw, sh),
  }));
}

/** A housing's edge, `length` by `HOUSING.strip`: the upper one (`upper`), its gold band lit, or the lower, shaded;
 *  dark metal inside the band, a faint gold line in it. A sprig stands on the band at `sprigAt` (none if under 0).
 *  Painted from the orb's end; `mirror` for the energy's, whose orb is at the right. */
export function paintHousingEdge(length: number, upper: boolean, sprigAt: number, mirror: boolean): Paint {
  return (c) => {
    if (mirror) {
      c.translate(length, 0);
      c.scale(-1, 1);
    }
    if (!upper) {
      c.translate(0, HOUSING.strip);
      c.scale(1, -1);
    }
    const y0 = HOUSING.rise;
    const inner = y0 + 1.2 + HOUSING.band;
    const metal = c.createLinearGradient(0, inner, 0, HOUSING.strip);
    metal.addColorStop(0, upper ? '#0e0b09' : '#060504');
    metal.addColorStop(1, upper ? METAL[0] : METAL[1]);
    c.fillStyle = metal;
    c.fillRect(0, inner, length, HOUSING.strip - inner);
    grain(c, 0, inner, length, HOUSING.strip - inner, upper ? 21 : 22);
    c.fillStyle = GOLD_LINE;
    c.fillRect(0, y0, length, 1.2);
    const band = c.createLinearGradient(0, y0 + 1.2, 0, inner);
    band.addColorStop(0, upper ? BEVEL_GOLD[0] : BEVEL_GOLD[2]);
    band.addColorStop(1, upper ? BEVEL_GOLD[1] : '#a87a38');
    c.fillStyle = band;
    c.fillRect(0, y0 + 1.2, length, HOUSING.band);
    if (upper) {
      c.fillStyle = 'rgba(255,252,232,.8)';
      c.fillRect(0, y0 + 1.2, length, 0.9);
    }
    c.fillStyle = '#120b04';
    c.fillRect(0, inner, length, 1.2);
    c.fillStyle = 'rgba(250,215,140,.3)';
    c.fillRect(0, inner + 3, length, 0.9);
    if (sprigAt < 0) return;
    const y = y0 + 1.2 + HOUSING.band / 2;
    leaf(c, sprigAt + 7, y, -0.1, 20, 3.6);
    leaf(c, sprigAt - 7, y, Math.PI + 0.1, 20, 3.6);
    c.beginPath();
    lozenge(c, sprigAt, y, 7, 4.6);
    c.fillStyle = gold(c, sprigAt - 7, y - 5, sprigAt + 7, y + 5);
    c.fill();
    c.lineWidth = 0.9;
    c.strokeStyle = GOLD_LINE;
    c.stroke();
  };
}

/** A slot's inner shade, `size` square, over its face: the bevel's shadow on it, deepest under its upper edge, so
 *  the face sits in its frame. */
export function paintSlotShade(size: number): Paint {
  return (c) => {
    const edges: [number, number, number, number, number][] = [
      [0, 0, 0, 9, 0.6], [0, 0, 7, 0, 0.42], [size, 0, size - 7, 0, 0.42], [0, size, 0, size - 6, 0.36],
    ];
    for (const [x0, y0, x1, y1, alpha] of edges) {
      const shade = c.createLinearGradient(x0, y0, x1, y1);
      shade.addColorStop(0, `rgba(0,0,0,${alpha})`);
      shade.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = shade;
      c.fillRect(0, 0, size, size);
    }
  };
}
