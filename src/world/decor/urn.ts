// The Glazed Urn (data/decor.ts, a grand piece): a great lidded urn of porcelain painted in cobalt under a clear glaze,
// as a potter's painter decorates one, zone by zone: a wave band round its foot, lotus lappets rising up its lower belly,
// a scrolling peony round its belly between two gilt-lined bands, a collar of hanging cloud lappets on its shoulder, a
// key fret round its neck and a blue mouth rim; its domed lid painted to match with a gilt rim and a gilt pine-cone
// finial; two gilt-bronze scroll handles from its shoulder to its neck, each curling at its ends and leafed where it
// meets the body; on a turned gilt socle with a beaded ring over a square moulded plinth.
// (white porcelain with a fill of its own and a few blue bands read blank and glowing, from Kenneth's review of #1076:
// "a glazed ceramic urn with painted bands and motifs, visible glaze sheen without blowing out, handles and lid with
// detail": its ground an old ivory white now, its sheen the glaze's alone, every motif painted on its own picture)
import { Attribute, LitMaterial, Node, Vec2 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import { shaped } from '../decorCarve';
import { part, swept, turned } from '../decorKit';
import { rope, satinMetals } from '../jewelKit';
import type { Mats } from '../rooms';

type P = [number, number];

/** the body's profile, [radius, height] from its foot up (m): a foot, a belly, a shoulder, a neck, a flared mouth,
 *  closed across under the lid */
const BODY: readonly P[] = [
  [0, 0.05], [0.05, 0.05], [0.058, 0.07], [0.09, 0.11], [0.112, 0.16], [0.116, 0.2], [0.104, 0.245], [0.07, 0.275],
  [0.048, 0.292], [0.042, 0.31], [0.05, 0.325], [0.066, 0.34], [0.064, 0.345], [0.04, 0.34], [0, 0.34],
];
/** the lid's profile, its rim to its top */
const LID: readonly P[] = [[0.052, 0.338], [0.05, 0.342], [0.047, 0.347], [0.04, 0.354], [0.03, 0.365], [0.018, 0.373],
  [0.008, 0.377], [0, 0.378]];
/** rows along each profile, evenly by its length (so the picture lies on it unstretched), and sides round */
const ROWS = { body: 96, lid: 20 };
const SIDES = 56;
/** the picture: its width round the urn, the lid's rows at its top and the body's under them (px; its v runs up from its foot) */
const PICTURE = { w: 1024, body: 512, lid: 128 };

/** `points` laid again `n` evenly along their length, each with its share of the way (0 at the first, 1 at the last). */
function evenly(points: readonly P[], n: number): { at: P[]; share: number[] } {
  const lengths = [0];
  for (let k = 1; k < points.length; k++) {
    lengths.push(lengths[k - 1] + Math.hypot(points[k][0] - points[k - 1][0], points[k][1] - points[k - 1][1]));
  }
  const whole = lengths[lengths.length - 1];
  const at: P[] = [], share: number[] = [];
  for (let i = 0, k = 1; i <= n; i++) {
    const d = (whole * i) / n;
    while (k < points.length - 1 && lengths[k] < d) k++;
    const t = (d - lengths[k - 1]) / (lengths[k] - lengths[k - 1] || 1);
    at.push([points[k - 1][0] + (points[k][0] - points[k - 1][0]) * t, points[k - 1][1] + (points[k][1] - points[k - 1][1]) * t]);
    share.push(i / n);
  }
  return { at, share };
}

const BODY_ROWS = evenly(BODY, ROWS.body);
const LID_ROWS = evenly(LID, ROWS.lid);

/** The picture's row (px from its top) for height `y` on the body's outside. */
function rowOf(y: number): number {
  const { at, share } = BODY_ROWS;
  let k = 1;
  while (k < at.length - 1 && at[k][1] < y) k++;
  const t = (y - at[k - 1][1]) / (at[k][1] - at[k - 1][1] || 1);
  const v = share[k - 1] + (share[k] - share[k - 1]) * Math.min(Math.max(t, 0), 1);
  return PICTURE.lid + (1 - v) * PICTURE.body;
}

const GROUND = '#d4cdbb';
const BLUE = '#22397a';
const PALE_BLUE = '#6f86b8';
const GILT = '#a8823a';
const RED = '#7e2a1a';

/** The urn's painting, the lid's rows over the body's (1024 by 640: 2.6 MB on the GPU, 3.5 with its levels). */
function paintUrn(): HTMLCanvasElement {
  const { w } = PICTURE;
  const c = canvasOf(w, PICTURE.body + PICTURE.lid), cx = ctx2d(c);
  cx.fillStyle = GROUND;
  cx.fillRect(0, 0, w, PICTURE.body + PICTURE.lid);
  cx.lineCap = cx.lineJoin = 'round';
  const band = (y0: number, y1: number, colour: string): void => {
    cx.fillStyle = colour;
    cx.fillRect(0, rowOf(y1), w, rowOf(y0) - rowOf(y1));
  };
  const gilt = (y: number): void => {
    cx.strokeStyle = GILT;
    cx.lineWidth = 2.5;
    cx.beginPath(); cx.moveTo(0, rowOf(y)); cx.lineTo(w, rowOf(y)); cx.stroke();
  };
  // (the foot: a blue band with a white wave running round it)
  band(0.05, 0.068, BLUE);
  cx.strokeStyle = GROUND;
  cx.lineWidth = 3;
  cx.beginPath();
  for (let x = 0; x <= w; x += 2) cx.lineTo(x, (rowOf(0.059)) + Math.sin((x / w) * Math.PI * 2 * 24) * 4);
  cx.stroke();
  gilt(0.069);
  // (lotus lappets up the lower belly: pointed petals outlined in blue, washed pale, a line down each)
  const low = rowOf(0.074), high = rowOf(0.13);
  for (let k = 0; k < 16; k++) {
    const x0 = (k / 16) * w, x1 = ((k + 1) / 16) * w, mid = (x0 + x1) / 2;
    cx.beginPath();
    cx.moveTo(x0 + 4, low);
    cx.bezierCurveTo(x0 + 2, (low + high) / 2, mid - 10, high + 12, mid, high);
    cx.bezierCurveTo(mid + 10, high + 12, x1 - 2, (low + high) / 2, x1 - 4, low);
    cx.fillStyle = PALE_BLUE; cx.fill();
    cx.strokeStyle = BLUE; cx.lineWidth = 3; cx.stroke();
    cx.beginPath(); cx.moveTo(mid, low - 4); cx.lineTo(mid, high + 14); cx.lineWidth = 1.5; cx.stroke();
    cx.beginPath(); cx.arc(mid, low - 12, 4, 0, Math.PI * 2); cx.fillStyle = BLUE; cx.fill();
  }
  // (the belly's bands, each lined in gilt)
  band(0.134, 0.144, BLUE); gilt(0.133); gilt(0.145);
  band(0.222, 0.231, BLUE); gilt(0.221); gilt(0.232);
  // (the peony scroll round the belly: a stem waving round it, a flower in each bend, leaves off it)
  const top = rowOf(0.218), foot = rowOf(0.149), middle = (top + foot) / 2, swing = (foot - top) * 0.32;
  const stem = (x: number): number => middle + Math.sin((x / w) * Math.PI * 2 * 4) * swing;
  cx.strokeStyle = BLUE; cx.lineWidth = 4;
  cx.beginPath();
  for (let x = 0; x <= w; x += 3) cx.lineTo(x, stem(x));
  cx.stroke();
  for (let k = 0; k < 8; k++) {
    const x = ((k + 0.25) / 8) * w, y = stem(x) + (k % 2 ? 1 : -1) * swing * 0.85;
    // (a leaf either side of the flower's stalk)
    for (const s of [-1, 1]) {
      cx.beginPath();
      cx.ellipse(x + s * 26, (y + stem(x)) / 2, 16, 6, s * 0.7, 0, Math.PI * 2);
      cx.fillStyle = BLUE; cx.fill();
    }
    // (the flower: petals round a heart, each outlined, the heart red)
    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2;
      cx.beginPath();
      cx.ellipse(x + Math.cos(a) * 15, y + Math.sin(a) * 15, 13, 8, a, 0, Math.PI * 2);
      cx.fillStyle = PALE_BLUE; cx.fill();
      cx.strokeStyle = BLUE; cx.lineWidth = 2.5; cx.stroke();
    }
    cx.beginPath(); cx.arc(x, y, 8, 0, Math.PI * 2); cx.fillStyle = RED; cx.fill();
    cx.strokeStyle = GILT; cx.lineWidth = 2; cx.stroke();
  }
  // (the shoulder's collar: cloud lappets hanging from the neck, blue with a white scroll in each)
  const collar = rowOf(0.29), tip = rowOf(0.244);
  band(0.284, 0.292, BLUE);
  for (let k = 0; k < 12; k++) {
    const x0 = (k / 12) * w, x1 = ((k + 1) / 12) * w, mid = (x0 + x1) / 2;
    cx.beginPath();
    cx.moveTo(x0 + 3, collar);
    cx.bezierCurveTo(x0 - 6, (collar + tip) / 2, mid - 26, tip - 10, mid, tip);
    cx.bezierCurveTo(mid + 26, tip - 10, x1 + 6, (collar + tip) / 2, x1 - 3, collar);
    cx.fillStyle = BLUE; cx.fill();
    cx.beginPath();
    cx.arc(mid, (collar + tip) / 2 + 2, 10, Math.PI * 0.2, Math.PI * 1.9);
    cx.strokeStyle = GROUND; cx.lineWidth = 3; cx.stroke();
  }
  gilt(0.293);
  // (the neck's key fret between two blue lines)
  const n0 = rowOf(0.297), n1 = rowOf(0.32);
  cx.strokeStyle = BLUE; cx.lineWidth = 3;
  for (const y of [n0, n1]) { cx.beginPath(); cx.moveTo(0, y); cx.lineTo(w, y); cx.stroke(); }
  const step = w / 40, h = (n0 - n1) * 0.7, y0 = n0 - (n0 - n1) * 0.15;
  cx.beginPath();
  for (let k = 0; k < 40; k++) {
    const x = k * step;
    cx.moveTo(x, y0); cx.lineTo(x, y0 - h); cx.lineTo(x + step * 0.75, y0 - h); cx.lineTo(x + step * 0.75, y0 - h * 0.35);
    cx.lineTo(x + step * 0.35, y0 - h * 0.35); cx.lineTo(x + step * 0.35, y0 - h * 0.6);
  }
  cx.stroke();
  // (the mouth's rim, blue lined in gilt)
  band(0.324, 0.346, BLUE); gilt(0.3235);
  // (the lid, over the body's rows: its rim blue, a ring of small lappets, a gilt line under the finial)
  const lidRow = (v: number): number => (1 - v) * PICTURE.lid;
  cx.fillStyle = BLUE;
  cx.fillRect(0, lidRow(0.2), w, lidRow(0) - lidRow(0.2));
  for (let k = 0; k < 16; k++) {
    const x = ((k + 0.5) / 16) * w;
    cx.beginPath();
    cx.moveTo(x - 22, lidRow(0.24)); cx.quadraticCurveTo(x, lidRow(0.62), x + 22, lidRow(0.24));
    cx.fillStyle = PALE_BLUE; cx.fill(); cx.strokeStyle = BLUE; cx.lineWidth = 2.5; cx.stroke();
  }
  cx.fillStyle = GILT;
  cx.fillRect(0, lidRow(0.86), w, 4);
  return c;
}

let glazed: LitMaterial | null = null;
/** the painted porcelain under its glaze: a clear sheen off the glaze, its ground an old ivory, no light of its own */
const glazeMaterial = (): LitMaterial => (glazed ??= new LitMaterial({
  map: textureFromCanvas(paintUrn()), roughness: 0.2, metalness: 0, envMapIntensity: 0.75,
}));

/** A lathe of `rows` with its picture's v set to `from` + its share of the way times `span`. */
function painted(rows: { at: P[]; share: number[] }, from: number, span: number): ReturnType<typeof shapes.lathe> {
  const geo = shapes.lathe(rows.at.map(([r, y]) => new Vec2(r, y)), SIDES);
  const uv = geo.attributes.uv;
  const out = new Float32Array(uv.count * 2);
  for (let i = 0; i < uv.count; i++) {
    const j = i % rows.at.length;
    out[i * 2] = uv.getX(i);
    out[i * 2 + 1] = from + rows.share[j] * span;
  }
  geo.setAttribute('uv', new Attribute(out, 2));
  return geo;
}

/** A gilt-bronze handle on side `s`: a scroll from a leafed foot on the shoulder out and up, curling in to the neck,
 *  a volute at its top. */
function handle(g: Node, s: number, gold: LitMaterial): void {
  const pts: [number, number, number][] = [[s * 0.1, 0.247, 0], [s * 0.118, 0.256, 0], [s * 0.128, 0.272, 0],
    [s * 0.124, 0.29, 0], [s * 0.104, 0.304, 0], [s * 0.078, 0.31, 0], [s * 0.058, 0.309, 0], [s * 0.046, 0.303, 0]];
  swept(g, pts, [0.0058, 0.0062, 0.0058, 0.0052, 0.0047, 0.0042, 0.0038, 0.0034], gold, 10);
  // (a volute curling over at its top, a ball on it; a leaf where it meets the shoulder)
  part(g, shapes.torus(0.0075, 0.0028, 8, 18, Math.PI * 1.5), gold, [s * 0.126, 0.297, 0], [0, 0, s > 0 ? -0.9 : Math.PI + 0.9]);
  part(g, shapes.sphere(0.0042, 10, 8), gold, [s * 0.044, 0.302, 0]);
  for (const z of [-1, 1]) {
    part(g, shapes.sphere(1, 10, 6).scale(0.012, 0.0028, 0.006), gold, [s * 0.103, 0.244, z * 0.006], [z * 0.5, 0, s * 0.7]);
  }
}

export function model(root: Node, M: Mats): void {
  void M;
  // (built a little large and brought to the pieces' height)
  const g = new Node();
  g.scale.setScalar(0.8);
  root.add(g);
  const gold = satinMetals().gold;
  const share = PICTURE.body / (PICTURE.body + PICTURE.lid);
  // (the plinth: square, a moulded step under a beaded edge; the socle turned, a bead ring at its waist)
  part(g, shapes.roundedBox(0.2, 0.01, 0.2, 2, 0.003), gold, [0, 0.005, 0]);
  part(g, shapes.roundedBox(0.184, 0.005, 0.184, 1, 0.0018), gold, [0, 0.0125, 0]);
  part(g, turned([[0, 0.015], [0.082, 0.015], [0.086, 0.019], [0.08, 0.023], [0.068, 0.03], [0.058, 0.04], [0.054, 0.046],
    [0.058, 0.05], [0, 0.05]], 48), gold);
  part(g, rope(0.062, 0.0024).scale(1, 1, -1), gold, [0, 0.032, 0]);
  part(g, painted(BODY_ROWS, 0, share), glazeMaterial());
  part(g, painted(LID_ROWS, share, 1 - share), glazeMaterial());
  part(g, shapes.torus(0.0515, 0.0024, 8, 48).rotateX(Math.PI / 2), gold, [0, 0.3405, 0]);
  for (const s of [-1, 1]) handle(g, s, gold);
  // (the finial: a pine cone of gilt scales on a turned collar)
  part(g, turned([[0, 0.376], [0.011, 0.376], [0.013, 0.379], [0.008, 0.382], [0, 0.382]], 24), gold);
  const cone = shaped(turned([[0, 0.381], [0.008, 0.383], [0.0105, 0.389], [0.0098, 0.396], [0.007, 0.402], [0.0035, 0.406],
    [0, 0.408]], 32), (p) => {
    const r = Math.hypot(p.x, p.z);
    if (r < 1e-6) return;
    const a = Math.atan2(p.x, p.z);
    const scale = Math.max(0, Math.sin(a * 6 + p.y * 900)) * Math.max(0, Math.sin(p.y * 1600));
    const k = 1 + 0.12 * scale;
    p.x *= k; p.z *= k;
  });
  part(g, cone, gold);
}
