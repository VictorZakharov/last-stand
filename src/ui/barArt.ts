// The bottom bar's ornaments painted with the canvas (#973's kit pictures; `bottomBar.ts`, `hotbarPanel.ts`): the
// health's and the energy's orbs at the bar's ends, the gold scrolls beyond them, the jewel under the skill bar, and
// a skill slot's gold bevel. All procedural, all our own (the look the owner asked for:
// a dark-metal frame with gold filigree), painted once a scale in px of the art (the atlas's context is scaled to
// the screen already, `scale` only for blurs), shared by every panel showing them (`picture(..., true)`).

type Paint = (c: CanvasRenderingContext2D, scale: number) => void;

/** the orb's whole box (px of the HUD) and how far its pill tucks under it */
export const ORB = 104;
export const ORB_OVERLAP = 36;
/** a wing beyond an orb: its box, and how far it reaches past the orb's box */
export const WING = { w: 54, h: 100, out: 26 };
/** the jewel under the skill bar (its box, and how far it sits over the tray's edge) */
export const KEEL = { w: 40, h: 16, over: 3 };
/** a slot's bevel: its box round the slot (px), the gold band's width */
export const BEVEL = 76;
const BAND = 5;

/** the gold, lit from the top left: its light, its body and its shade */
const GOLD = ['#fbe3a0', '#d0a055', '#6e4a1e'];
export const GOLD_LINE = '#2a1a0a';

/** An orb's colours: its liquid's light, body and depth. */
interface OrbHue { light: string; body: string; deep: string }
export const LIFE_ORB: OrbHue = { light: '#ff9a7c', body: '#c4141c', deep: '#2c0204' };
export const ENERGY_ORB: OrbHue = { light: '#a6fff2', body: '#12a596', deep: '#022a28' };

/** A gold gradient across `x0,y0`..`x1,y1`. */
export function gold(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number): CanvasGradient {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, GOLD[0]);
  g.addColorStop(0.45, GOLD[1]);
  g.addColorStop(1, GOLD[2]);
  return g;
}

/** A line drawn twice: dark under, gold over, so it reads against any ground. */
export function goldStroke(c: CanvasRenderingContext2D, path: () => void, width: number, x0: number, y0: number,
  x1: number, y1: number): void {
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.strokeStyle = GOLD_LINE;
  c.lineWidth = width + 1.6;
  path();
  c.stroke();
  c.strokeStyle = gold(c, x0, y0, x1, y1);
  c.lineWidth = width;
  path();
  c.stroke();
}

/** A small diamond stud at `x`, `y`, `r` from its middle to a point. */
export function stud(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath();
  c.moveTo(x, y - r);
  c.lineTo(x + r * 0.75, y);
  c.lineTo(x, y + r);
  c.lineTo(x - r * 0.75, y);
  c.closePath();
  c.fillStyle = gold(c, x - r, y - r, x + r, y + r);
  c.fill();
  c.lineWidth = 0.8;
  c.strokeStyle = GOLD_LINE;
  c.stroke();
}

/** The health's emblem: a drop with a leaf's veins in it, filled with `ink`, outlined in `edge` and veined (a shape
 *  alone where `edge` is null: its emboss's light and shade). */
function lifeEmblem(c: CanvasRenderingContext2D, x: number, y: number, s: number, ink: string | CanvasGradient,
  edge: string | null): void {
  c.beginPath();
  c.moveTo(x, y - s);
  c.bezierCurveTo(x + s * 0.2, y - s * 0.45, x + s * 0.72, y - s * 0.05, x + s * 0.72, y + s * 0.38);
  c.arc(x, y + s * 0.38, s * 0.72, 0, Math.PI);
  c.bezierCurveTo(x - s * 0.72, y - s * 0.05, x - s * 0.2, y - s * 0.45, x, y - s);
  c.closePath();
  c.fillStyle = ink;
  c.fill();
  if (!edge) return;
  c.lineWidth = 1.2;
  c.strokeStyle = edge;
  c.stroke();
  // (the veins: one down the drop and two from it)
  c.beginPath();
  c.moveTo(x, y - s * 0.45);
  c.lineTo(x, y + s * 0.8);
  c.moveTo(x, y + s * 0.15);
  c.quadraticCurveTo(x + s * 0.3, y + s * 0.05, x + s * 0.42, y - s * 0.12);
  c.moveTo(x, y + s * 0.45);
  c.quadraticCurveTo(x - s * 0.3, y + s * 0.35, x - s * 0.42, y + s * 0.18);
  c.lineWidth = 1.6;
  c.stroke();
}

/** The energy's emblem: a bolt in a ring, filled with `ink`, outlined in `edge` (a shape alone where it's null). */
function energyEmblem(c: CanvasRenderingContext2D, x: number, y: number, s: number, ink: string | CanvasGradient,
  edge: string | null): void {
  c.beginPath();
  c.arc(x, y, s * 0.86, 0, Math.PI * 2);
  c.arc(x, y, s * 0.7, 0, Math.PI * 2, true);
  c.fillStyle = ink;
  c.fill();
  if (edge) {
    c.lineWidth = 1;
    c.strokeStyle = edge;
    c.stroke();
  }
  c.beginPath();
  c.moveTo(x + s * 0.18, y - s);
  c.lineTo(x - s * 0.48, y + s * 0.12);
  c.lineTo(x - s * 0.02, y + s * 0.12);
  c.lineTo(x - s * 0.2, y + s);
  c.lineTo(x + s * 0.5, y - s * 0.16);
  c.lineTo(x + s * 0.04, y - s * 0.16);
  c.closePath();
  c.fillStyle = ink;
  c.fill();
  if (!edge) return;
  c.lineWidth = 1;
  c.strokeStyle = edge;
  c.stroke();
}

/** how far the laurel round an orb reaches past its iron ring (px) */
const LEAF_REACH = 9;

/** One gold leaf, its stem at `x`, `y`, pointing at `angle`, `long` long. */
function leaf(c: CanvasRenderingContext2D, x: number, y: number, angle: number, long: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(long * 0.5, -long * 0.32, long, 0);
  c.quadraticCurveTo(long * 0.5, long * 0.32, 0, 0);
  c.fillStyle = gold(c, 0, -long * 0.3, long, long * 0.3);
  c.fill();
  c.lineWidth = 0.7;
  c.strokeStyle = GOLD_LINE;
  c.stroke();
  c.restore();
}

/** A laurel round an orb's iron ring of radius `ring` about `m`: two branches from its foot up either side, their
 *  leaves leaning up along it, a knot where they meet. */
function paintLaurel(c: CanvasRenderingContext2D, m: number, ring: number): void {
  const branch = ring + 1.5;
  const LEAVES = 7;
  for (const side of [-1, 1]) {
    goldStroke(c, () => {
      c.beginPath();
      c.arc(m, m, branch, Math.PI / 2 - side * 0.12, Math.PI / 2 - side * 2.2, side > 0);
    }, 1.4, 0, 0, ORB, ORB);
    for (let i = 0; i < LEAVES; i++) {
      const a = Math.PI / 2 - side * (0.3 + i * 0.27);
      const x = m + Math.cos(a) * branch;
      const y = m + Math.sin(a) * branch;
      // (each leaf leaning along the branch, up and out)
      const along = a - side * Math.PI / 2;
      leaf(c, x, y, along - side * 0.75, 12 - i * 0.7);
    }
  }
  stud(c, m, m + branch + 1, 3);
}

/** the sphere's radius inside an orb's ring, and its foot's height over the orb's box's foot (px of the HUD): the
 *  liquid's level is the sphere's foot plus the value's share of its height (`bottomBar.ts`) */
export const ORB_SPHERE = ORB / 2 - LEAF_REACH - 9;
export const ORB_FOOT = ORB / 2 - ORB_SPHERE;

/** An orb's layers, drawn in this order: its ring (a gold laurel round an iron ring with a gold bevel either side
 *  and four studs), its sphere empty (dark glass), its liquid (lit, cut to the value's level by a panel round it)
 *  and the glass over both (the emblem in gold, the rim's shade, a gleam across its top left; `clear` without the
 *  emblem, for an orb with its value in it). */
export type OrbLayer = 'ring' | 'empty' | 'liquid' | 'glass' | 'clear';

/** A layer of an orb, `ORB` square, in `hue` (the health's emblem for `life`, the energy's else). */
export function paintOrb(hue: OrbHue, life: boolean, layer: OrbLayer): Paint {
  return (c, scale) => {
    const m = ORB / 2;
    if (layer === 'ring') paintOrbRing(c, scale);
    else if (layer === 'glass' || layer === 'clear') paintOrbGlass(c, life, layer === 'glass');
    else {
      // (lit off its middle to the top left, deep at its edge; the empty sphere a dark glass of the same hue)
      const sphere = c.createRadialGradient(m - 8, m - 10, 2, m, m, ORB_SPHERE);
      const full = layer === 'liquid';
      sphere.addColorStop(0, full ? hue.light : '#2a2522');
      sphere.addColorStop(0.45, full ? hue.body : hue.deep);
      sphere.addColorStop(1, full ? hue.deep : '#050404');
      c.beginPath();
      c.arc(m, m, ORB_SPHERE, 0, Math.PI * 2);
      c.fillStyle = sphere;
      c.fill();
      if (full) paintSwirl(c, hue);
    }
  };
}

/** The liquid's swirl in an orb's sphere: soft lights and depths turning round its middle, so it isn't a flat
 *  ball of colour. */
function paintSwirl(c: CanvasRenderingContext2D, hue: OrbHue): void {
  const m = ORB / 2;
  c.save();
  c.beginPath();
  c.arc(m, m, ORB_SPHERE, 0, Math.PI * 2);
  c.clip();
  const blots: [number, number, number, string][] = [
    [0.5, 0.42, 0.5, hue.light], [3.6, 0.5, 0.62, hue.deep], [2.2, 0.55, 0.42, hue.light], [5.3, 0.3, 0.4, hue.deep],
  ];
  for (const [angle, out, size, color] of blots) {
    const x = m + Math.cos(angle) * ORB_SPHERE * out;
    const y = m + Math.sin(angle) * ORB_SPHERE * out;
    const blot = c.createRadialGradient(x, y, 0, x, y, ORB_SPHERE * size);
    blot.addColorStop(0, color);
    blot.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalAlpha = 0.3;
    c.fillStyle = blot;
    c.fillRect(0, 0, ORB, ORB);
  }
  c.restore();
}

/** An orb's ring, its shadow on the plate under it and its laurel over its outer edge. */
function paintOrbRing(c: CanvasRenderingContext2D, scale: number): void {
  const m = ORB / 2;
  const outer = m - LEAF_REACH;
  const inner = ORB_SPHERE;
  c.save();
  c.shadowColor = 'rgba(0,0,0,.8)';
  c.shadowBlur = 8 * scale;
  c.shadowOffsetY = 3 * scale;
  c.beginPath();
  c.arc(m, m, outer, 0, Math.PI * 2);
  const iron = c.createLinearGradient(0, 0, 0, ORB);
  iron.addColorStop(0, '#4a4038');
  iron.addColorStop(1, '#14100d');
  c.fillStyle = iron;
  c.fill();
  c.restore();
  // (the bevels: gold rings at the iron's outer and inner edge)
  for (const [r, w] of [[outer - 1, 2.4], [inner + 1.2, 2]] as const) {
    goldStroke(c, () => {
      c.beginPath();
      c.arc(m, m, r, 0, Math.PI * 2);
    }, w, 0, 0, ORB, ORB);
  }
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const r = (outer + inner) / 2 + 0.5;
    stud(c, m + Math.cos(a) * r, m + Math.sin(a) * r, 2.6);
  }
  paintLaurel(c, m, outer);
}

/** The glass over an orb's sphere: its emblem in the liquid's hue, embossed, the rim's
 *  shade and the gleam. */
function paintOrbGlass(c: CanvasRenderingContext2D, life: boolean, withEmblem: boolean): void {
  const m = ORB / 2;
  const inner = ORB_SPHERE;
  c.save();
  c.beginPath();
  c.arc(m, m, inner, 0, Math.PI * 2);
  c.clip();
  const emblem = (dx: number, dy: number, ink: string | CanvasGradient, edge: string | null): void => {
    if (life) lifeEmblem(c, m + dx, m + 1 + dy, inner * 0.56, ink, edge);
    else energyEmblem(c, m + dx, m + dy, inner * 0.6, ink, edge);
  };
  if (withEmblem) {
    // (in the liquid's own hue: the health's cut into it, dark with a lit lower edge; the energy's raised, light
    // with a shade under it)
    if (life) {
      emblem(0.7, 1.2, 'rgba(255,196,176,.42)', null);
      emblem(0, 0, 'rgba(74,0,8,.78)', 'rgba(26,0,2,.7)');
    } else {
      emblem(0, 1.4, 'rgba(0,30,28,.65)', null);
      emblem(0, 0, 'rgba(208,255,248,.8)', 'rgba(0,58,54,.75)');
    }
  }
  const rim = c.createRadialGradient(m, m, inner * 0.7, m, m, inner);
  rim.addColorStop(0, 'rgba(0,0,0,0)');
  rim.addColorStop(1, 'rgba(0,0,0,.55)');
  c.fillStyle = rim;
  c.fillRect(0, 0, ORB, ORB);
  const gleam = c.createLinearGradient(0, m - inner, 0, m);
  gleam.addColorStop(0, 'rgba(255,255,255,.5)');
  gleam.addColorStop(1, 'rgba(255,255,255,0)');
  c.beginPath();
  c.ellipse(m - 5, m - inner * 0.48, inner * 0.62, inner * 0.36, -0.35, 0, Math.PI * 2);
  c.fillStyle = gleam;
  c.fill();
  c.restore();
}

/** A blade of a wing: from its root (hidden under the orb's ring) at `x0`, `y0` out to its point at `x1`, `y1`,
 *  `wide` across its belly, bowed by `bow` (px, toward the top for less than 0), in gold with a lit vein. */
function blade(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, wide: number,
  bow: number): void {
  const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2 + bow];
  const length = Math.hypot(x1 - x0, y1 - y0);
  const [nx, ny] = [-(y1 - y0) / length, (x1 - x0) / length];
  c.beginPath();
  c.moveTo(x0 + nx * wide * 0.5, y0 + ny * wide * 0.5);
  c.quadraticCurveTo(mx + nx * wide, my + ny * wide, x1, y1);
  c.quadraticCurveTo(mx - nx * wide, my - ny * wide, x0 - nx * wide * 0.5, y0 - ny * wide * 0.5);
  c.closePath();
  c.fillStyle = gold(c, 0, Math.min(y0, y1) - wide, 0, Math.max(y0, y1) + wide);
  c.fill();
  c.lineWidth = 1;
  c.strokeStyle = GOLD_LINE;
  c.stroke();
  c.beginPath();
  c.moveTo(x0, y0);
  c.quadraticCurveTo(mx, my, x1, y1);
  c.lineWidth = 0.8;
  c.strokeStyle = 'rgba(255, 246, 214, .7)';
  c.stroke();
}

/** A wing beyond an orb, `WING` in size, the left one (`mirror` for the right): gold leaves fanned out from under
 *  the orb's ring: a long one straight out, a broad one swept up and one down, a small one between each pair. */
export function paintWing(mirror: boolean): Paint {
  return (c, scale) => {
    if (mirror) {
      c.translate(WING.w, 0);
      c.scale(-1, 1);
    }
    const mid = WING.h / 2;
    const root = WING.w - 6;
    c.save();
    c.shadowColor = 'rgba(0,0,0,.75)';
    c.shadowBlur = 5 * scale;
    c.shadowOffsetY = 2 * scale;
    blade(c, root, mid - 8, 20, mid - 19, 5, 3);
    blade(c, root, mid + 8, 20, mid + 19, 5, -3);
    blade(c, root, mid - 22, 12, mid - 46, 9.5, 10);
    blade(c, root, mid + 22, 12, mid + 46, 9.5, -10);
    blade(c, root, mid, 1, mid, 10, 0);
    c.restore();
  };
}

/** A gem's facets, a lozenge `w` by `h` round `x`, `y`: lit at its top left, deep at its foot, a spark on it. */
function gem(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, scale: number): void {
  const top = y - h / 2;
  const foot = y + h / 2;
  // (its setting, then its glow)
  c.save();
  c.shadowColor = 'rgba(255, 200, 90, .7)';
  c.shadowBlur = 8 * scale;
  c.beginPath();
  c.moveTo(x, top - 3);
  c.lineTo(x + w / 2 + 3, y);
  c.lineTo(x, foot + 3);
  c.lineTo(x - w / 2 - 3, y);
  c.closePath();
  c.fillStyle = gold(c, x - w, top, x + w, foot);
  c.fill();
  c.restore();
  c.lineWidth = 0.9;
  c.strokeStyle = GOLD_LINE;
  c.stroke();
  const facets: [number, number, number, number, string][] = [
    [-1, -1, 0, 0, '#fff2c0'], [1, -1, 0, 0, '#ffc44a'], [1, 1, 0, 0, '#c07010'], [-1, 1, 0, 0, '#e8961e'],
  ];
  for (const [sx, sy, , , color] of facets) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + (sx * w) / 2, y);
    c.lineTo(x, y + (sy * h) / 2);
    c.closePath();
    c.fillStyle = color;
    c.fill();
  }
  c.beginPath();
  c.moveTo(x, top);
  c.lineTo(x + w / 2, y);
  c.lineTo(x, foot);
  c.lineTo(x - w / 2, y);
  c.closePath();
  c.lineWidth = 0.8;
  c.strokeStyle = 'rgba(80, 40, 0, .8)';
  c.stroke();
  c.beginPath();
  c.arc(x - w * 0.14, y - h * 0.2, 1.4, 0, Math.PI * 2);
  c.fillStyle = 'rgba(255,255,255,.9)';
  c.fill();
}

/** The jewel under the skill bar, `KEEL` in size: a small gem on a gold leaf either side, over the tray's foot. */
export function paintKeel(): Paint {
  return (c, scale) => {
    const { w, h } = KEEL;
    const x = w / 2;
    const y = h / 2;
    for (const dir of [-1, 1]) {
      c.beginPath();
      c.moveTo(x + dir * 5, y);
      c.quadraticCurveTo(x + dir * 12, y - 5, x + dir * 19, y);
      c.quadraticCurveTo(x + dir * 12, y + 5, x + dir * 5, y);
      c.fillStyle = gold(c, x, y - 5, x + dir * 19, y + 5);
      c.fill();
      c.lineWidth = 0.8;
      c.strokeStyle = GOLD_LINE;
      c.stroke();
    }
    gem(c, x, y, 10, 13, scale);
  };
}

/** A slot's bevel, `BEVEL` square: a band of gold round the slot's hole cut as four faces (its top lit, its sides
 *  between, its foot shaded: a frame's mitred bevel), a dark line either side of it, a stud at each corner (the
 *  slot's own face is drawn over its middle). */
export function paintBevel(): Paint {
  return (c) => {
    const s = BEVEL;
    const [a, b] = [1.2, 1.2 + BAND];
    c.beginPath();
    c.roundRect(0, 0, s, s, 4);
    c.fillStyle = GOLD_LINE;
    c.fill();
    // (each face: its corners, its gradient's line from the frame's edge to the hole's, its light and its shade)
    const faces: [number[], number[], string, string][] = [
      [[a, a, s - a, a, s - b, b, b, b], [0, a, 0, b], '#fff0b8', '#dcae5c'],
      [[a, a, b, b, b, s - b, a, s - a], [a, 0, b, 0], '#e8c074', '#b98a40'],
      [[s - a, a, s - a, s - a, s - b, s - b, s - b, b], [s - a, 0, s - b, 0], '#a87a38', '#7a5424'],
      [[a, s - a, b, s - b, s - b, s - b, s - a, s - a], [0, s - a, 0, s - b], '#8a6028', '#553714'],
    ];
    for (const [p, line, light, shade] of faces) {
      const face = c.createLinearGradient(line[0], line[1], line[2], line[3]);
      face.addColorStop(0, light);
      face.addColorStop(1, shade);
      c.beginPath();
      c.moveTo(p[0], p[1]);
      c.lineTo(p[2], p[3]);
      c.lineTo(p[4], p[5]);
      c.lineTo(p[6], p[7]);
      c.closePath();
      c.fillStyle = face;
      c.fill();
    }
    // (the mitres' lines at the corners, and the dark lip round the hole)
    c.beginPath();
    for (const [x, y, dx, dy] of [[a, a, 1, 1], [s - a, a, -1, 1], [s - a, s - a, -1, -1], [a, s - a, 1, -1]]) {
      c.moveTo(x, y);
      c.lineTo(x + dx * BAND, y + dy * BAND);
    }
    c.lineWidth = 0.6;
    c.strokeStyle = 'rgba(40, 20, 2, .55)';
    c.stroke();
    c.lineWidth = 1;
    c.strokeStyle = '#120b04';
    c.strokeRect(b - 0.5, b - 0.5, s - b * 2 + 1, s - b * 2 + 1);
    for (const [x, y] of [[3.6, 3.6], [s - 3.6, 3.6], [s - 3.6, s - 3.6], [3.6, s - 3.6]]) stud(c, x, y, 2.2);
  };
}
