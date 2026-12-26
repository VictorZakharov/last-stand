// The heavens over the library's door, an embroidered tapestry (#1797, #1798; from the owner, of the flat one before it:
// "we need to uplift this too"): a sun in splendour with a face, the planets on their rings, a dial of hours, the moon
// through its phases on the outer ring and six constellations drawn as what they're named for, in a scrolled border.
// Everything gold or silver on it is laid in stitches (`satin`), each thread its own tone, over a twill ground.
import { floats, type Geometry, type LitMaterial, Mesh, type Node } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { mulberry } from '../util';
import { dyed, dyeOf, tassel } from './libraryCloth';
import { box, type Mats } from './rooms';
import { constellations } from './tapestryFigures';
import { hours, moons, planets, SUN, sun } from './tapestryHeavens';
import { circle, cord, CRIMSON, GOLD, H, IVORY, leaf, NIGHT, PALE_GOLD, type Pen, type Rng, satin, type Spot, star, TAU, traced, W } from './tapestryStitches';
import { turned } from './tavernThings';

/** the border: its band's outer and inner edges, in from the cloth's own (px) */
const BAND = { out: 12, in: 54 };

/** The ground: a deep blue twill, lighter round the sun, the milky way across it in small stitches, stars all over. */
function ground(cx: Pen, rng: Rng): void {
  const deep = cx.createRadialGradient(SUN.x, SUN.y, 40, SUN.x, SUN.y, W * 0.6);
  deep.addColorStop(0, '#2d4a92');
  deep.addColorStop(0.45, '#1d2f68');
  deep.addColorStop(1, '#0f183a');
  cx.fillStyle = deep;
  cx.fillRect(0, 0, W, H);
  cx.lineCap = 'round';
  const milky = ['#5674b8', '#7f98d0', '#48609f', '#a9b9de'];
  for (let k = 0; k < 5200; k++) {
    const along = rng() * 1.3 - 0.15, off = (rng() + rng() + rng() - 1.5) * 0.3;
    const x = along * W + off * 190, y = H * (1.05 - along * 1.1) + off * 430 + Math.sin(along * 9) * 26, turn = -0.7 + Math.sin(along * 7 + off * 5) * 0.5;
    cx.strokeStyle = milky[Math.floor(rng() * milky.length)];
    cx.globalAlpha = 0.1 + 0.26 * (1 - Math.min(1, Math.abs(off) * 3.4));
    cx.lineWidth = 1.5;
    cx.beginPath();
    cx.moveTo(x, y);
    cx.lineTo(x + Math.cos(turn) * 9, y + Math.sin(turn) * 9);
    cx.stroke();
  }
  cx.globalAlpha = 1;
  for (let k = 0; k < 210; k++) {
    const [x, y] = [BAND.in + 12 + rng() * (W - 2 * BAND.in - 24), BAND.in + 12 + rng() * (H - 2 * BAND.in - 24)];
    star(cx, x, y, 2.4 + rng() ** 3 * 5.5, 4, rng() < 0.4 ? PALE_GOLD : IVORY, 0.3);
  }
}

/** The border: a crimson band between two gold cords, a vine winding along it with three leaves in each bend and a flower
 *  in every other, a rose of eight points in a square of night at each corner. */
function border(cx: Pen, rng: Rng): void {
  const wide = BAND.in - BAND.out, middle = (BAND.in + BAND.out) / 2;
  const sides: readonly (readonly [number, number, number, number])[] = [[0, 0, W, BAND.in], [0, H - BAND.in, W, BAND.in], [0, 0, BAND.in, H], [W - BAND.in, 0, BAND.in, H]];
  for (const [x, y, w, h] of sides) {
    satin(cx, rng, () => { cx.beginPath(); cx.rect(x, y, w, h); }, [x + w / 2, y + h / 2], Math.max(w, h) / 2 + 4, w > h ? Math.PI / 2 : 0, CRIMSON);
  }
  const vine = (long: number, place: (along: number, off: number) => Spot): void => {
    const from = BAND.in + 8, to = long - BAND.in - 8, bends = Math.round((to - from) / 44), each = (to - from) / bends;
    const wave = (along: number): number => Math.sin(((along - from) / each) * Math.PI) * wide * 0.23;
    const run = Array.from({ length: bends * 8 + 1 }, (_, k): Spot => {
      const along = from + (k / 8) * each;
      return place(along, wave(along));
    });
    cord(cx, () => traced(cx, run, { open: true }), 2.6, GOLD);
    for (let k = 0; k < bends; k++) {
      const along = from + (k + 0.5) * each, side = k % 2 ? -1 : 1, stem = place(along, side * wide * 0.2), heart = place(along, -side * wide * 0.13);
      for (const [aside, up, broad] of [[-0.42, -0.2, 7], [0.42, -0.2, 7], [0, -0.36, 8]]) {
        const tip = place(along + aside * each, side * wide * up), way = Math.atan2(tip[1] - stem[1], tip[0] - stem[0]);
        satin(cx, rng, () => leaf(cx, stem, tip, broad), [(stem[0] + tip[0]) / 2, (stem[1] + tip[1]) / 2], 14, way + 0.5, aside ? GOLD : PALE_GOLD);
      }
      if (k % 2) continue;
      for (let petal = 0; petal < 5; petal++) {
        const turn = (petal / 5) * TAU + 0.3, at: Spot = [heart[0] + Math.cos(turn) * 4.6, heart[1] + Math.sin(turn) * 4.6];
        satin(cx, rng, circle(cx, ...at, 3.7), at, 4, turn, IVORY);
      }
      satin(cx, rng, circle(cx, ...heart, 2.8), heart, 3, 0, GOLD);
    }
  };
  vine(W, (along, off) => [along, middle + off]);
  vine(W, (along, off) => [along, H - middle - off]);
  vine(H, (along, off) => [middle + off, along]);
  vine(H, (along, off) => [W - middle - off, along]);
  for (const x of [BAND.in / 2, W - BAND.in / 2]) for (const y of [BAND.in / 2, H - BAND.in / 2]) {
    const half = BAND.in / 2;
    satin(cx, rng, () => { cx.beginPath(); cx.rect(x - half, y - half, half * 2, half * 2); }, [x, y], half * 1.5, Math.PI / 4, NIGHT);
    star(cx, x + (x < half + 1 ? 3 : -3), y + (y < half + 1 ? 3 : -3), 17, 8, GOLD, 0.42);
  }
  for (const [inset, line] of [[BAND.out / 2 + 1, 7], [BAND.in, 5]]) {
    cord(cx, () => { cx.beginPath(); cx.rect(inset, inset, W - inset * 2, H - inset * 2); }, line, GOLD);
  }
}

/** The weave over all of it: a twill's light and dark threads, and a slub here and there. */
function twill(cx: Pen, rng: Rng): void {
  const tile = canvasOf(4, 4), on = ctx2d(tile);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const step = (x + y) % 4;
    on.fillStyle = step === 0 ? 'rgba(0,0,10,0.17)' : step === 2 ? 'rgba(255,240,210,0.075)' : 'rgba(0,0,0,0)';
    on.fillRect(x, y, 1, 1);
  }
  cx.fillStyle = cx.createPattern(tile, 'repeat')!;
  cx.fillRect(0, 0, W, H);
  for (let k = 0; k < 260; k++) {
    cx.fillStyle = rng() < 0.5 ? 'rgba(255,236,200,0.05)' : 'rgba(0,0,12,0.08)';
    cx.fillRect(rng() * W, Math.floor(rng() * H), 60 + rng() * 260, 1);
  }
}

/** The whole picture of the tapestry. */
export function paintTapestry(cx: Pen): void {
  const rng = mulberry(1212);
  cx.lineJoin = 'round';
  ground(cx, rng);
  cx.lineCap = 'butt';
  constellations(cx, rng);
  planets(cx, rng);
  hours(cx, rng);
  moons(cx, rng);
  sun(cx, rng);
  border(cx, rng);
  twill(cx, rng);
}

/** its folds, over its width, and how deep they hang at its hem (m) */
const FOLDS = { count: 7, deep: 0.02 };
/** the pole's middle off the wall and its thickness, the loops it hangs by, its fringe (m) */
const POLE = { out: 0.07, r: 0.016 }, LOOP = { count: 11, wide: 0.075, r: 0.022 }, FRINGE = { count: 84, long: 0.075 };

/** The tapestry `w` by `h` m hung by its loops from a pole on wall frame `g`, its middle at (0, y); its loops, fringe and
 *  tassels of `thread` (`libraryCloth`). */
export function tapestry(g: Node, M: Mats, thread: LitMaterial, w: number, h: number, y: number): void {
  const canvas = canvasOf(W, H);
  paintTapestry(ctx2d(canvas));
  const map = textureFromCanvas(canvas), cloth = M.rug.clone(), pole = y + h / 2 + LOOP.r;
  map.anisotropy = 4;
  Object.assign(cloth, { name: 'library tapestry', map, vertexColors: true });
  // (its threads keep some of their own colour under the room's amber lamps, as the paintings beside it do)
  cloth.emissiveMap = map;
  cloth.emissive.set(0xffffff);
  cloth.emissiveIntensity = 0.12;
  const fold = (x: number): number => Math.sin((x / w) * Math.PI * FOLDS.count);
  const hangs = (x: number, down: number): number => fold(x) * FOLDS.deep * (0.25 + 0.75 * down);
  const sheet = shapes.plane(w, h, 42, 8), at = sheet.attributes.position, light: number[] = [];
  for (let k = 0; k < at.count; k++) {
    const [x, down] = [at.getX(k), 0.5 - at.getY(k) / h], lit = 0.9 + 0.12 * fold(x) * (0.25 + 0.75 * down);
    at.setZ(k, hangs(x, down));
    light.push(lit, lit, lit);
  }
  sheet.setAttribute('color', floats(light, 3));
  sheet.computeVertexNormals();
  const put = (geometry: Geometry, material: LitMaterial, px: number, py: number, pz: number, casts = true): void => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(px, py, pz);
    mesh.castShadow = casts;
    mesh.receiveShadow = true;
    g.add(mesh);
  };
  put(sheet, cloth, 0, y, POLE.out);
  put(shapes.cylinder(POLE.r, POLE.r, w + 0.26, 12).rotateZ(Math.PI / 2), M.brass, 0, pole, POLE.out);
  const gold = dyeOf('#c8963e'), deep = dyeOf('#8a5e20'), red = dyeOf('#5e1524');
  for (let k = 0; k < LOOP.count; k++) {
    const x = (k / (LOOP.count - 1) - 0.5) * (w - LOOP.wide);
    put(dyed(shapes.cylinder(LOOP.r, LOOP.r, LOOP.wide, 12, 1, true).rotateZ(Math.PI / 2), k % 2 ? gold : red), thread, x, pole, POLE.out);
  }
  for (const s of [-1, 1]) {
    const end = s * (w / 2 + 0.13), knob = turned(g, [[0, 0], [0.024, 0.004], [0.014, 0.016], [0.032, 0.036], [0.034, 0.05], [0.022, 0.07], [0.01, 0.078], [0.014, 0.088], [0, 0.1]], end, pole, POLE.out, M.brass, 14);
    knob.rotation.z = -s * Math.PI / 2;
    const arm = s * (w / 2 + 0.07);
    box(g, 0.022, 0.022, POLE.out - 0.004, arm, pole - POLE.r - 0.022, POLE.out / 2 + 0.002, M.iron);
    box(g, 0.05, 0.14, 0.012, arm, pole - 0.1, 0.0075, M.iron);
    tassel(g, thread, s * (w / 2 + 0.105), pole - POLE.r + 0.004, POLE.out, 0.2);
  }
  // (its fringe off its hem, which hangs in the cloth's folds)
  for (let k = 0; k <= FRINGE.count; k++) {
    const x = (k / FRINGE.count - 0.5) * (w - 0.02), long = FRINGE.long * (k % 2 ? 1 : 0.86);
    put(dyed(shapes.cylinder(0.0085, 0.0105, long, 5, 1, true), k % 2 ? gold : deep), thread, x, y - h / 2 - long / 2 + 0.006, POLE.out + hangs(x, 1), false);
  }
}
