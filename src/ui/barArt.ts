// The bottom bar's ornaments painted with the canvas (#973's kit pictures; `bottomBar.ts`, `hotbarPanel.ts`): the
// health's and the energy's orbs at the bar's ends, the gold scrolls beyond them, the crest over the skill bar and
// its jewel under it, and a skill slot's gold bevel. All procedural, all our own (the look the owner asked for:
// a dark-metal frame with gold filigree), painted once a scale in px of the art (the atlas's context is scaled to
// the screen already, `scale` only for blurs), shared by every panel showing them (`picture(..., true)`).

type Paint = (c: CanvasRenderingContext2D, scale: number) => void;

/** the orb's whole box (px of the HUD) and how far its pill tucks under it */
export const ORB = 104;
export const ORB_OVERLAP = 36;
/** a scroll beyond an orb: its box, and how far it reaches past the orb's outer edge */
export const WING = { w: 36, h: 92, out: 20 };
/** the crest over the skill bar and the jewel under it (their boxes, and how far each sits over the tray's edge) */
export const CREST = { w: 220, h: 58, over: 12 };
export const KEEL = { w: 40, h: 16, over: 3 };
/** a slot's bevel: its box round the slot (px), the gold band's width */
export const BEVEL = 72;
const BAND = 4;

/** the gold, lit from the top left: its light, its body and its shade */
const GOLD = ['#fbe3a0', '#d0a055', '#6e4a1e'];
export const GOLD_LINE = '#2a1a0a';

/** An orb's colours: its liquid's light, body and depth, its emblem's ink. */
interface OrbHue { light: string; body: string; deep: string; ink: string }
export const LIFE_ORB: OrbHue = { light: '#ff9a7c', body: '#c4141c', deep: '#2c0204', ink: 'rgba(60, 0, 4, .55)' };
export const ENERGY_ORB: OrbHue = { light: '#a6fff2', body: '#12a596', deep: '#022a28', ink: 'rgba(0, 40, 38, .55)' };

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

/** The health's emblem: a drop of blood with a leaf of light in it, in `ink`, its edge lit. */
function lifeEmblem(c: CanvasRenderingContext2D, x: number, y: number, s: number, ink: string): void {
  const path = (): void => {
    c.beginPath();
    c.moveTo(x, y - s);
    c.bezierCurveTo(x + s * 0.2, y - s * 0.45, x + s * 0.72, y - s * 0.05, x + s * 0.72, y + s * 0.38);
    c.arc(x, y + s * 0.38, s * 0.72, 0, Math.PI);
    c.bezierCurveTo(x - s * 0.72, y - s * 0.05, x - s * 0.2, y - s * 0.45, x, y - s);
    c.closePath();
  };
  path();
  c.fillStyle = ink;
  c.fill();
  c.lineWidth = 1.4;
  c.strokeStyle = 'rgba(255, 200, 180, .45)';
  c.stroke();
  // (the leaf of light: a vein down the drop and two strokes from it)
  c.beginPath();
  c.moveTo(x, y - s * 0.45);
  c.lineTo(x, y + s * 0.8);
  c.moveTo(x, y + s * 0.15);
  c.quadraticCurveTo(x + s * 0.3, y + s * 0.05, x + s * 0.42, y - s * 0.12);
  c.moveTo(x, y + s * 0.45);
  c.quadraticCurveTo(x - s * 0.3, y + s * 0.35, x - s * 0.42, y + s * 0.18);
  c.strokeStyle = 'rgba(255, 215, 200, .55)';
  c.lineWidth = 1.2;
  c.stroke();
}

/** The energy's emblem: a bolt across a ring, in `ink`, its edge lit. */
function energyEmblem(c: CanvasRenderingContext2D, x: number, y: number, s: number, ink: string): void {
  c.beginPath();
  c.arc(x, y, s * 0.82, 0, Math.PI * 2);
  c.lineWidth = 2;
  c.strokeStyle = 'rgba(200, 255, 248, .35)';
  c.stroke();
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
  c.lineWidth = 1.3;
  c.strokeStyle = 'rgba(210, 255, 250, .6)';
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

/** An orb, `ORB` square: a gold laurel round an iron ring with a gold bevel either side and four studs, round a glassy sphere of `hue`
 *  holding its emblem, a light's gleam across its top left. */
export function paintOrb(hue: OrbHue, life: boolean): Paint {
  return (c, scale) => {
    const m = ORB / 2;
    const outer = m - LEAF_REACH;
    const inner = outer - 9;
    // (its shadow on the plate)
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
    // (the laurel over the ring's outer edge, round its lower sides)
    paintLaurel(c, m, outer);
    // (the sphere: lit off its middle to the top left, deep at its edge)
    const sphere = c.createRadialGradient(m - 8, m - 10, 2, m, m, inner);
    sphere.addColorStop(0, hue.light);
    sphere.addColorStop(0.45, hue.body);
    sphere.addColorStop(1, hue.deep);
    c.beginPath();
    c.arc(m, m, inner, 0, Math.PI * 2);
    c.fillStyle = sphere;
    c.fill();
    c.save();
    c.clip();
    if (life) lifeEmblem(c, m, m + 1, inner * 0.52, hue.ink);
    else energyEmblem(c, m, m, inner * 0.55, hue.ink);
    // (the rim's shade inside it, and the gleam)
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
  };
}

/** A scroll beyond an orb, `WING` in size: a gold curl up and one down from a leaf at its middle, the left one
 *  (`mirror` for the right). */
export function paintWing(mirror: boolean): Paint {
  return (c) => {
    if (mirror) {
      c.translate(WING.w, 0);
      c.scale(-1, 1);
    }
    // (drawn in a box 30 by 76, scaled to the wing's)
    const [w, h] = [30, 76];
    c.scale(WING.w / w, WING.h / h);
    const mid = h / 2;
    const curl = (dir: number): void => {
      c.beginPath();
      c.moveTo(w - 2, mid + dir * 8);
      c.bezierCurveTo(w * 0.35, mid + dir * 6, 4, mid + dir * 18, 6, mid + dir * 28);
      c.bezierCurveTo(7, mid + dir * 34, 14, mid + dir * 35, 15, mid + dir * 29);
      c.bezierCurveTo(16, mid + dir * 25, 11, mid + dir * 24, 10.5, mid + dir * 27);
    };
    goldStroke(c, () => curl(-1), 2.4, 0, 0, w, h);
    goldStroke(c, () => curl(1), 2.4, 0, 0, w, h);
    // (the leaf pointing out, and a bead at each curl's eye)
    c.beginPath();
    c.moveTo(w - 4, mid);
    c.quadraticCurveTo(w * 0.45, mid - 7, 2, mid);
    c.quadraticCurveTo(w * 0.45, mid + 7, w - 4, mid);
    c.fillStyle = gold(c, 0, mid - 7, w, mid + 7);
    c.fill();
    c.lineWidth = 0.9;
    c.strokeStyle = GOLD_LINE;
    c.stroke();
    stud(c, 12.5, mid - 28, 2);
    stud(c, 12.5, mid + 28, 2);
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

/** The crest over the skill bar, `CREST` in size: an arch of gold scrolls either side of a gem, its foot along the
 *  tray's top edge. */
export function paintCrest(): Paint {
  return (c, scale) => {
    const { w, h } = CREST;
    const x = w / 2;
    const foot = h - 3;
    const gemY = foot - 22;
    // (a soft light round the gem, as if it glowed: still, painted once)
    const halo = c.createRadialGradient(x, gemY, 2, x, gemY, 34);
    halo.addColorStop(0, 'rgba(255, 214, 120, .55)');
    halo.addColorStop(0.45, 'rgba(120, 210, 230, .22)');
    halo.addColorStop(1, 'rgba(120, 210, 230, 0)');
    c.fillStyle = halo;
    c.fillRect(x - 40, 0, 80, h);
    // (the arch: a dark plate in two gold lines, so the gem stands on metal, not on the world)
    const arch = (spread: number, top: number): void => {
      c.beginPath();
      c.moveTo(x - spread, foot);
      c.bezierCurveTo(x - spread * 0.72, foot - 5, x - spread * 0.5, top + 4, x, top);
      c.bezierCurveTo(x + spread * 0.5, top + 4, x + spread * 0.72, foot - 5, x + spread, foot);
    };
    arch(54, 4);
    c.closePath();
    const plate = c.createLinearGradient(0, 0, 0, h);
    plate.addColorStop(0, '#3e342c');
    plate.addColorStop(1, '#0e0b09');
    c.fillStyle = plate;
    c.fill();
    goldStroke(c, () => arch(54, 4), 2.6, 0, 0, w, h);
    goldStroke(c, () => arch(44, 11), 1.1, 0, 0, w, h);
    // (a spire over the gem, and two long scrolls either side curling out along the tray's top)
    goldStroke(c, () => {
      c.beginPath();
      c.moveTo(x, 5);
      c.lineTo(x, 0.8);
    }, 1.6, 0, 0, w, h);
    for (const dir of [-1, 1]) {
      goldStroke(c, () => {
        c.beginPath();
        c.moveTo(x + dir * 40, foot - 9);
        c.bezierCurveTo(x + dir * 58, foot - 24, x + dir * 78, foot - 20, x + dir * 84, foot - 10);
        c.bezierCurveTo(x + dir * 87, foot - 3, x + dir * 77, foot - 1, x + dir * 76, foot - 7);
        c.moveTo(x + dir * 56, foot - 18);
        c.bezierCurveTo(x + dir * 70, foot - 32, x + dir * 92, foot - 30, x + dir * 104, foot - 14);
        c.bezierCurveTo(x + dir * 107, foot - 9, x + dir * 104, foot - 5, x + dir * 100, foot - 7);
        c.moveTo(x + dir * 84, foot - 26);
        c.quadraticCurveTo(x + dir * 90, foot - 35, x + dir * 97, foot - 33);
      }, 1.8, 0, 0, w, h);
      for (const [along, up, r] of [[26, 22, 2.4], [62, 24, 1.8], [100, 7, 1.8]] as const) {
        stud(c, x + dir * along, foot - up, r);
      }
      leaf(c, x + dir * 12, foot - 6, dir > 0 ? -0.35 : Math.PI + 0.35, 13);
    }
    gem(c, x, gemY, 20, 30, scale);
  };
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

/** A slot's bevel, `BEVEL` square: a band of gold round the slot's hole, lit from the top left, a dark line either
 *  side of it (the slot's own face is drawn over its middle). */
export function paintBevel(): Paint {
  return (c) => {
    const s = BEVEL;
    c.beginPath();
    c.roundRect(0.5, 0.5, s - 1, s - 1, 5);
    c.fillStyle = GOLD_LINE;
    c.fill();
    c.beginPath();
    c.roundRect(1.5, 1.5, s - 3, s - 3, 4.5);
    c.roundRect(1.5 + BAND, 1.5 + BAND, s - 3 - BAND * 2, s - 3 - BAND * 2, 3);
    c.fillStyle = gold(c, 0, 0, s, s);
    c.fill('evenodd');
    // (a bright edge along its top and left, as a bevel catches the light)
    c.beginPath();
    c.moveTo(3, s - 6);
    c.lineTo(3, 4);
    c.quadraticCurveTo(3, 3, 4, 3);
    c.lineTo(s - 6, 3);
    c.lineWidth = 0.9;
    c.strokeStyle = 'rgba(255, 245, 210, .75)';
    c.stroke();
    // (a stud at each corner, riveting it to the tray)
    for (const [x, y] of [[3.5, 3.5], [s - 3.5, 3.5], [s - 3.5, s - 3.5], [3.5, s - 3.5]]) {
      stud(c, x, y, 2.4);
    }
  };
}
