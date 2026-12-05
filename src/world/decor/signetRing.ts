// The Signet Ring (data/decor.ts): a heavy gold signet ring standing upright in a slit in the velvet top of a small
// square walnut plinth, tipped back toward the room so its seal shows, a folded letter leaning on the plinth's side
// sealed in red wax with the ring's crest, a stick of sealing wax lying before it. (On a round velvet cushion it read
// with the sapphire ring's and the watch's as round things on cushions alike, from Victor's review of #1076.) The band is a hoop, thin at the back and swelling up
// its shoulders to the seal; the seal a flat oval set on the band's top, its sides flaring down into the shoulders; a
// crest cut into its face as an engraver cuts one (a border, a shield and a chevron), grooves in the gold that the light
// shades. Worn gold, about three times a real ring's size as the curios' rings are.
// (a flat disc with a painted X stood upright against a tall cone, its band coiled round the cone, read as no ring at
// all: from play, Kenneth's "Redo entire ring, looks terrible")
// (the letter a flat card and the plinth a plain box, from Kenneth's review of #1076: "a folded letter with paper edges
// and a proper wax seal, a carved walnut plinth, a ring with an engraved bezel": the plinth now moulded and panelled in
// the room's walnut, the letter folded in its sheets on an old paper, the wax pressed with the ring's crest, the crest
// cut deeper)
import { Attribute, Geometry, LitMaterial, Node, Vec2 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import { mulberry } from '../../util';
import { boxLathe, painted, shaped, uvFromXY } from '../decorCarve';
import { fineMats, part, slab, turned } from '../decorKit';
import { hoopOf, satinMetals } from '../jewelKit';
import type { Mats } from '../rooms';

/** the ring (m): its inside radius, the band's thickness and width at the back and under the seal */
const BAND = { inside: 0.025, thinBack: 0.0042, thickTop: 0.0078, wideBack: 0.0062, wideTop: 0.016 };
/** the seal: its half widths across the ring (x) and along the finger (z), its height over the band's top, how far its
 *  sides flare down into the shoulders */
const SEAL = { across: 0.0128, along: 0.0102, high: 0.0032, skirt: 0.0042 };
/** the engraving: its grooves' half width and depth (m) */
const CUT = { half: 0.0007, deep: 0.0005 };
/** the seal's face grid: cells across, each about half a groove wide (fewer and the grooves broke into steps) */
const FACE_CELLS = 40;
/** how far the ring is tipped back toward the room (rad), and how deep its foot sits in the cushion's slit */
const TIP = 0.42;
const SUNK = 0.009;
/** the plinth: its side at its foot, its height, its velvet cushion's thickness (m) */
const PLINTH = { side: 0.084, high: 0.075, velvet: 0.009 };
/** the letter leaning on the plinth: its breadth, height, its lean toward it from upright (rad) */
const LETTER = { w: 0.085, high: 0.11, lean: 0.24 };
/** a sheet of its paper's thickness, and the air left between one fold and the next (m) */
const PAPER = 0.0006;
const LAYER = 0.0004;

// --- the crest, in the seal's face (x across, v up the crest: away from the room, the ring tipped toward it)

/** the shield's outline and the chevron in it, in the seal's half widths along it */
const SHIELD: readonly (readonly [number, number])[] = [[-0.46, 0.5], [0.46, 0.5], [0.46, 0.02], [0, -0.58], [-0.46, 0.02]];
const CHEVRON: readonly (readonly [number, number])[] = [[-0.34, -0.12], [0, 0.24], [0.34, -0.12]];
/** where the border runs, as a share of the way to the seal's edge */
const BORDER = 0.84;

/** The distance from (x, y) to the segment a to b. */
function toSegment(x: number, y: number, a: readonly [number, number], b: readonly [number, number]): number {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.min(Math.max(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0), 1);
  return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t);
}

/** How deep the engraving is at (x, z) in the seal's face (m): a rounded groove along each of the crest's lines. */
function cutAt(x: number, z: number): number {
  const u = x / SEAL.along, v = -z / SEAL.along;
  let near = Infinity;
  for (let i = 0; i < SHIELD.length; i++) near = Math.min(near, toSegment(u, v, SHIELD[i], SHIELD[(i + 1) % SHIELD.length]));
  for (let i = 0; i < CHEVRON.length - 1; i++) near = Math.min(near, toSegment(u, v, CHEVRON[i], CHEVRON[i + 1]));
  const out = Math.hypot(x / SEAL.across, z / SEAL.along);
  const distance = Math.min(near * SEAL.along, Math.abs(out - BORDER) * SEAL.along);
  return CUT.deep * Math.max(0, 1 - (distance / CUT.half) ** 2);
}

/** The seal, its face at `high` over its foot: a flat oval face with the crest cut in, its rim rounded over and its
 *  sides flaring down `skirt` to tuck into the shoulders, closed under. Its face an even grid (a square's grid laid
 *  into the oval, Shirley and Chiu's mapping), each cell about the grooves' half width: rings round its middle crowded
 *  the middle and needed 240 round to cut the grooves at the border, 27k triangles where this is under 4k. */
function sealGeometry(): Geometry {
  const n = FACE_CELLS;
  const positions: number[] = [];
  const index: number[] = [];
  /** a point of the face from the square's (a, b), each -1 to 1 */
  const facePoint = (a: number, b: number): void => {
    let r = 0, phi = 0;
    if (a !== 0 || b !== 0) {
      if (Math.abs(a) > Math.abs(b)) { r = a; phi = (Math.PI / 4) * (b / a); }
      else { r = b; phi = Math.PI / 2 - (Math.PI / 4) * (a / b); }
    }
    const x = r * Math.cos(phi) * SEAL.across * 0.97, z = r * Math.sin(phi) * SEAL.along * 0.97;
    positions.push(x, SEAL.high - cutAt(x, z), z);
  };
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) facePoint((2 * i) / n - 1, (2 * j) / n - 1);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
      index.push(a, b, d, a, d, c);
    }
  }
  // (the face's edge, the square's rim, in order round: each its angle)
  const edge: number[] = [];
  for (let i = 0; i < n; i++) edge.push(i);
  for (let j = 0; j < n; j++) edge.push(j * (n + 1) + n);
  for (let i = n; i > 0; i--) edge.push(n * (n + 1) + i);
  for (let j = n; j > 0; j--) edge.push(j * (n + 1));
  const angles = edge.map((v) => Math.atan2(positions[v * 3 + 2] / SEAL.along, positions[v * 3] / SEAL.across));
  // (the rim and the skirt, rows at the edge's own angles)
  let last = edge;
  for (const [out, y] of [[0.995, SEAL.high - 0.0003], [1.02, SEAL.high - 0.0011], [1.03, 0], [0.92, -SEAL.skirt]]) {
    const row = angles.map((a) => {
      positions.push(Math.cos(a) * SEAL.across * out, y, Math.sin(a) * SEAL.along * out);
      return positions.length / 3 - 1;
    });
    for (let k = 0; k < row.length; k++) {
      const k1 = (k + 1) % row.length;
      index.push(last[k], last[k1], row[k], last[k1], row[k1], row[k]);
    }
    last = row;
  }
  // (closed under: a fan to a middle below the skirt)
  const under = positions.length / 3;
  positions.push(0, -SEAL.skirt, 0);
  for (let k = 0; k < last.length; k++) index.push(under, last[(k + 1) % last.length], last[k]);
  return outward(positions, index, n * n * 6, [0, (SEAL.high - SEAL.skirt) / 2, 0]);
}

/** A mesh of `positions` and `index`, each triangle turned to face out (the face's grid and its rim's rows are wound
 *  each its own way): the first `up` indices, the face, up (its grooves' walls lean out to the border, which a test
 *  against the middle turned in), the rest away from `middle` */
function outward(positions: number[], index: number[], up: number, middle: [number, number, number]): Geometry {
  const p = (v: number, k: number): number => positions[v * 3 + k];
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t], index[t + 1], index[t + 2]];
    const u = [p(b, 0) - p(a, 0), p(b, 1) - p(a, 1), p(b, 2) - p(a, 2)];
    const w = [p(c, 0) - p(a, 0), p(c, 1) - p(a, 1), p(c, 2) - p(a, 2)];
    const nx = u[1] * w[2] - u[2] * w[1], ny = u[2] * w[0] - u[0] * w[2], nz = u[0] * w[1] - u[1] * w[0];
    const ox = (p(a, 0) + p(b, 0) + p(c, 0)) / 3 - middle[0];
    const oy = (p(a, 1) + p(b, 1) + p(c, 1)) / 3 - middle[1];
    const oz = (p(a, 2) + p(b, 2) + p(c, 2)) / 3 - middle[2];
    if ((t < up ? ny : nx * ox + ny * oy + nz * oz) < 0) [index[t + 1], index[t + 2]] = [c, b];
  }
  const geo = new Geometry();
  geo.setAttribute('position', new Attribute(new Float32Array(positions), 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

/** The band: a hoop round the z axis, a D in section (round outside, flatter in), thin at the back and swelling in
 *  thickness and width up its shoulders to the seal at its top. */
function bandGeometry(): Geometry {
  return hoopOf(BAND.inside, 56, 12, (at, around) => {
    // (how near the top: 1 under the seal, 0 at the back)
    const top = ((1 + Math.cos(at)) / 2) ** 2.2;
    const thick = BAND.thinBack + (BAND.thickTop - BAND.thinBack) * top;
    const wide = BAND.wideBack + (BAND.wideTop - BAND.wideBack) * top;
    const across = Math.cos(around);
    const out = (thick / 2) * (1 + across * (across > 0 ? 1 : 0.6));
    return [out, (wide / 2) * Math.sin(around)];
  });
}

let oldGold: LitMaterial | null = null;
/** Its gold: worn, rougher than the satin gold of the fine work, its band thick enough that the satin's edges caught
 *  the hearth's fire as a ring of orange light round it */
function wornGold(): LitMaterial {
  return (oldGold ??= new LitMaterial({ color: 0xd2a24a, metalness: 1, roughness: 0.58, envMapIntensity: 0.85 }));
}

/** The letter's paper: an old laid sheet, browned at its edges and mottled, three lines of a hand in brown ink where the
 *  address is written (painted once, 256 by 332: 340 KB on the GPU) */
function paintLetter(): HTMLCanvasElement {
  const c = canvasOf(256, 332), cx = ctx2d(c);
  cx.fillStyle = '#d9c79c';
  cx.fillRect(0, 0, 256, 332);
  const rng = mulberry(29);
  for (let k = 0; k < 160; k++) {
    cx.fillStyle = `rgba(${rng() < 0.5 ? '150,110,60' : '240,228,196'},${0.04 + rng() * 0.07})`;
    cx.beginPath();
    cx.arc(rng() * 256, rng() * 332, 4 + rng() * 22, 0, Math.PI * 2);
    cx.fill();
  }
  // (the laid lines, faint, across the sheet)
  cx.strokeStyle = 'rgba(120,90,50,0.08)';
  for (let y = 2; y < 332; y += 4) { cx.beginPath(); cx.moveTo(0, y); cx.lineTo(256, y); cx.stroke(); }
  // (its edges browned as old paper is, darkest at the very rim, which the sheets' edges take)
  for (const [x, y, w, h] of [[0, 0, 256, 18], [0, 314, 256, 18], [0, 0, 18, 332], [238, 0, 18, 332]] as const) {
    const g = x === 0 && w === 256 ? cx.createLinearGradient(0, y === 0 ? 0 : 332, 0, y === 0 ? 18 : 314)
      : cx.createLinearGradient(x === 0 ? 0 : 256, 0, x === 0 ? 18 : 238, 0);
    g.addColorStop(0, 'rgba(110,70,30,0.75)');
    g.addColorStop(1, 'rgba(110,70,30,0)');
    cx.fillStyle = g;
    cx.fillRect(x, y, w, h);
  }
  // (the address: three lines of a quick hand, each a wavering stroke broken into words, the top in the canvas's top)
  cx.strokeStyle = 'rgba(52,30,14,0.9)';
  cx.lineWidth = 1.6;
  cx.lineCap = 'round';
  for (const [row, from, to] of [[44, 70, 214], [66, 92, 200], [88, 112, 186]] as const) {
    let x = from;
    while (x < to) {
      const word = 14 + rng() * 26;
      cx.beginPath();
      cx.moveTo(x, row);
      for (let t = 0; t <= word; t += 1.5) cx.lineTo(x + t, row + Math.sin(t * 0.9 + x) * 3 + Math.sin(t * 0.31) * 1.5);
      cx.stroke();
      x += word + 6 + rng() * 5;
    }
  }
  return c;
}

let letterPaper: LitMaterial | null = null;
const paperMaterial = (): LitMaterial =>
  (letterPaper ??= new LitMaterial({ map: textureFromCanvas(paintLetter()), roughness: 0.9 }));

let sealingWax: LitMaterial | null = null;
/** sealing wax, a deep red with a soft shine (the gems' garnet glowed of its own) */
const waxMaterial = (): LitMaterial =>
  (sealingWax ??= new LitMaterial({ color: 0x6a0a10, roughness: 0.34, metalness: 0.02, envMapIntensity: 1.1 }));

/** A sheet of the letter in the letter's frame: an outline in x and y stood `thick` along z from `z`, its paper laid on
 *  from where it lies on the unfolded sheet. */
function sheet(g: Node, outline: readonly (readonly [number, number])[], z: number, thick: number): void {
  const geo = shapes.extrude(new shapes.Outline(outline.map(([x, y]) => new Vec2(x, y))), { depth: thick, bevelEnabled: false });
  part(g, uvFromXY(geo, -LETTER.w, 0, LETTER.w, LETTER.high), paperMaterial(), [0, 0, z]);
}

/** The letter: folded as a letter was sent, its two sides folded in over each other and its foot folded up to a point
 *  over them, each fold a sheet a paper's thickness over the last; sealed where the point lies, a ribbon under the
 *  seal; the wax pressed with the ring's own crest. In its own frame: x from -w to 0, y up, its face toward +z. */
function letter(g: Node): void {
  const { w, high } = LETTER;
  const L = -w;
  sheet(g, [[L, 0], [0, 0], [0, high], [L, high]], 0, PAPER);
  sheet(g, [[L, 0.003], [L + w * 0.58, 0.011], [L + w * 0.58, high - 0.011], [L, high - 0.003]], PAPER + LAYER, PAPER);
  sheet(g, [[0, 0.003], [0, high - 0.003], [L + w * 0.44, high - 0.014], [L + w * 0.44, 0.014]], 2 * (PAPER + LAYER), PAPER);
  sheet(g, [[L + 0.002, 0], [-0.002, 0], [-0.002, 0.006], [L + w / 2 + 0.005, high * 0.6], [L + w / 2 - 0.005, high * 0.6],
    [L + 0.002, 0.006]], 3 * (PAPER + LAYER), PAPER);
  const front = 4 * (PAPER + LAYER);
  // (the ribbon: two tails from under the seal, each notched at its end)
  for (const side of [-1, 1]) {
    const x0 = L + w / 2, y0 = high * 0.56;
    const x1 = x0 + side * 0.016, y1 = high * 0.18;
    const across = 0.0032;
    const tail = new shapes.Outline([new Vec2(x0 - across, y0), new Vec2(x0 + across, y0), new Vec2(x1 + across, y1),
      new Vec2(x1, y1 + 0.004), new Vec2(x1 - across, y1)]);
    part(g, shapes.extrude(tail, { depth: 0.0005, bevelEnabled: false }), F().velvetRed, [0, 0, front]);
  }
  // (the seal: a pool of wax spread unevenly, its edge pushed up as the matrix pressed it, the crest standing in it)
  const R = 0.0118;
  const rows: [number, number][] = [[0, 0], [R * 1.04, 0], [R * 1.08, 0.0011], [R * 1.02, 0.0024], [R * 0.93, 0.003]];
  for (let k = 0; k <= 14; k++) rows.push([R * 0.86 * (1 - k / 14), 0.0026]);
  const seal = shaped(shapes.lathe(rows.map(([r, y]) => new Vec2(r, y)), 56), (at) => {
    const r = Math.hypot(at.x, at.z);
    if (r > R * 0.9) {
      const a = Math.atan2(at.x, at.z);
      const spread = 1 + 0.08 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 7);
      at.x *= spread;
      at.z *= spread;
    } else if (at.y > 0.002) at.y += cutAt(-at.x * 0.86, at.z * 0.86) * 2.6;
  });
  const pressed = painted(seal.rotateX(Math.PI / 2), (at) => {
    const raised = Math.min(1, Math.max(0, (at.z - 0.0026) / 0.0009));
    return [0.3 + 0.18 * raised, 0.02 + 0.02 * raised, 0.025 + 0.015 * raised];
  });
  part(g, pressed, F().paintedGloss, [L + w / 2, high * 0.58, front + 0.0006]);
}
const F = fineMats;

/** The plinth: square walnut, the room's own grained wood, a moulded foot and cap, a fielded panel on each face carved
 *  with a rosette on the front one, a green velvet cushion on top slit for the ring. Its top's height. */
function plinth(g: Node, M: Mats, x0: number): number {
  const half = PLINTH.side / 2;
  part(g, boxLathe([[0, 0], [1, 0], [1, 0.005], [0.97, 0.0065], [0.95, 0.009], [0.9, 0.011], [0.87, 0.0125], [0.86, 0.014],
    [0.86, 0.061], [0.875, 0.0625], [0.93, 0.065], [0.97, 0.068], [0.975, 0.071], [0.95, 0.0735], [0.9, PLINTH.high],
    [0, PLINTH.high]], 64, half, half, 10), M.panel, [x0, 0, 0]);
  const face = half * 0.86;
  const panel = shapes.extrude(new shapes.Outline([new Vec2(-0.02, -0.0165), new Vec2(0.02, -0.0165), new Vec2(0.02, 0.0165),
    new Vec2(-0.02, 0.0165)]), { depth: 0.0006, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0022, bevelSegments: 2 });
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    const at = face - 0.0006 + 0.0012;
    part(g, panel.clone(), M.panel, [x0 + Math.sin(a) * at, 0.0375, Math.cos(a) * at], [0, a, 0]);
  }
  // (the rosette on the front panel: eight petals round a boss, turned and carved)
  // (from its rim in to its boss, so its face is wound outward)
  const rosette = shaped(turned([[0.0088, 0], [0.0078, 0.001], [0.0052, 0.0022], [0.0032, 0.0026], [0.002, 0.0033],
    [0, 0.0034]], 64), (at) => {
    const k = 0.72 + 0.28 * Math.abs(Math.cos(Math.atan2(at.x, at.z) * 4));
    if (Math.hypot(at.x, at.z) > 0.0035) { at.x *= k; at.z *= k; }
  });
  part(g, rosette.rotateX(Math.PI / 2), M.panel, [x0, 0.0375, face + 0.0006 + 0.0012 + 0.0018]);
  part(g, shapes.roundedBox(PLINTH.side * 0.94, PLINTH.velvet, PLINTH.side * 0.94, 2, 0.0035), F().velvetGreen,
    [x0, PLINTH.high + PLINTH.velvet / 2, 0]);
  const top = PLINTH.high + PLINTH.velvet;
  slab(g, 0.04, 0.0008, 0.0026, [x0, top, 0], F().ebony);
  return top;
}

/** The stick of sealing wax on the shelf: square with rounded arrises, a gilt paper band at one end, the other melted
 *  and blackened where it was held to the flame. */
function waxStick(g: Node): void {
  const stick = new Node();
  stick.position.set(-0.03, 0.0043, 0.052);
  stick.rotation.y = 0.3;
  g.add(stick);
  part(stick, shapes.roundedBox(0.064, 0.0084, 0.0084, 1, 0.0016), waxMaterial());
  part(stick, shapes.roundedBox(0.008, 0.0098, 0.0098, 1, 0.0019), satinMetals().gold, [0.022, 0, 0]);
  part(stick, shapes.sphere(1, 12, 8).scale(0.0048, 0.0042, 0.0046), waxMaterial(), [-0.0325, -0.0002, 0]);
  part(stick, shapes.sphere(1, 10, 6).scale(0.0026, 0.0024, 0.0026), F().ebony, [-0.0362, 0.0003, 0]);
}

export function model(g: Node, M: Mats): void {
  const gold = wornGold();
  const x0 = 0.03;
  const top = plinth(g, M, x0);
  // (the letter on its foot's corner, leaning sideways onto the plinth's cap)
  const lean = new Node();
  lean.position.set(x0 - PLINTH.side / 2 * 0.975 - 0.0715 * Math.tan(LETTER.lean) - 0.0016, 0, -0.012);
  lean.rotation.z = -LETTER.lean;
  g.add(lean);
  letter(lean);
  waxStick(g);
  // (the ring in the slit, tipped back toward the room: its seal up and facing the room, its band whole below it)
  const ring = new Node();
  const foot = BAND.inside + BAND.thinBack;
  ring.position.set(x0, top - SUNK + foot * Math.cos(TIP), foot * Math.sin(TIP));
  ring.rotation.x = TIP;
  g.add(ring);
  part(ring, bandGeometry(), gold);
  part(ring, sealGeometry(), gold, [0, BAND.inside + BAND.thickTop - 0.0006, 0]);
}
