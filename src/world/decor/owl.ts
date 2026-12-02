// The Bronze Owl (data/decor.ts): a horned owl cast in bronze, perched on a gnarled branch on its own stepped slate plinth
// (from play, Kenneth's: "the owl needs work... its plinth should stand on the furniture itself, not on coins"). Its
// body, head and wings are cast with their feathers (a map of scalloped rows, chased into the bronze), its folded wings'
// long primaries crossing over the tail behind, its face two dished discs ringed in brass round amber eyes under a
// frowning brow, a hooked beak, horned tufts, and its talons curled round the branch.
import { LitMaterial, Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import { fineMats, line, part, ring, slab, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** the plinth's top (m), the branch's radius and length, the bird's size against how it was drawn */
const BASE = 0.078;
const BRANCH = { r: 0.012, long: 0.17 };
const SIZE = 0.9;
/** the feathers' map (px; 256 KB on the GPU): rows of scallops, each row's own across its width */
const FEATHERS = { px: 256, rows: 12, across: 14 };

/** The feathers' map: rows of overlapping scallops in bronze tones, each shaded darker at its edge and lit along its
 *  shaft, a little different each. */
function paintFeathers(): HTMLCanvasElement {
  const { px, rows, across } = FEATHERS;
  const c = canvasOf(px), cx = ctx2d(c);
  cx.fillStyle = '#5a3a1e';
  cx.fillRect(0, 0, px, px);
  const h = px / rows, w = px / across;
  for (let row = 0; row < rows + 1; row++) {
    for (let k = -1; k < across + 1; k++) {
      const x = (k + (row % 2) * 0.5) * w, y = row * h;
      const shade = 0.85 + ((k * 7 + row * 3) % 5) * 0.05;
      const fill = cx.createLinearGradient(x, y - h, x, y + h * 0.2);
      fill.addColorStop(0, `rgb(${150 * shade | 0},${100 * shade | 0},${55 * shade | 0})`);
      fill.addColorStop(1, `rgb(${105 * shade | 0},${68 * shade | 0},${36 * shade | 0})`);
      cx.beginPath();
      cx.moveTo(x - w * 0.55, y - h);
      cx.lineTo(x - w * 0.55, y - h * 0.2);
      cx.quadraticCurveTo(x, y + h * 0.45, x + w * 0.55, y - h * 0.2);
      cx.lineTo(x + w * 0.55, y - h);
      cx.closePath();
      cx.fillStyle = fill;
      cx.fill();
      cx.strokeStyle = 'rgba(40,24,10,0.8)';
      cx.lineWidth = 1.2;
      cx.stroke();
      cx.strokeStyle = 'rgba(220,170,100,0.35)';
      cx.beginPath();
      cx.moveTo(x, y - h);
      cx.lineTo(x, y + h * 0.15);
      cx.stroke();
    }
  }
  return c;
}

let cast: LitMaterial | null = null;
/** The owl's feathered bronze, made once and shared by both rooms. */
const feathered = (): LitMaterial => (cast ??= new LitMaterial({
  map: textureFromCanvas(paintFeathers()), metalness: 0.85, roughness: 0.5, envMapIntensity: 1.6,
}));

/** A feather `long` and `wide` (an ellipsoid, thin), at `at` turned by `rot`. */
function feather(g: Node, long: number, wide: number, at: [number, number, number], rot: [number, number, number]): void {
  part(g, shapes.sphere(1, 10, 8).scale(wide, long, 0.0028), feathered(), at, rot);
}

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (the plinth: a stepped slate block with a marble cap, a brass plate on its front with a little moulding)
  slab(g, 0.24, 0.016, 0.2, [0, 0, 0], F.slate);
  slab(g, 0.204, 0.006, 0.164, [0, 0.016, 0], F.slate);
  slab(g, 0.2, 0.044, 0.16, [0, 0.022, 0], F.slate);
  slab(g, 0.212, 0.012, 0.172, [0, 0.066, 0], F.marble);
  part(g, shapes.box(0.08, 0.018, 0.003), F.brass, [0, 0.042, 0.0815]);
  part(g, shapes.box(0.07, 0.0015, 0.0012), F.bronze, [0, 0.046, 0.0835]);
  part(g, shapes.box(0.05, 0.0015, 0.0012), F.bronze, [0, 0.0405, 0.0835]);
  // (the branch: a gnarled bronze bough lying across the cap, a knot and a stub of a twig, its ends cut)
  const bough = BASE + BRANCH.r;
  part(g, shapes.cylinder(BRANCH.r, BRANCH.r * 1.1, BRANCH.long, 12).rotateZ(Math.PI / 2), F.bronze, [0, bough, 0.01]);
  part(g, shapes.sphere(BRANCH.r * 0.9, 10, 8).scale(1.3, 0.8, 1), F.bronze, [-0.05, bough + 0.004, 0.012]);
  line(g, [0.055, bough, 0.01], [0.075, bough + 0.022, -0.01], 0.004, F.bronze, 6);
  for (const s of [-1, 1]) {
    part(g, shapes.circle(BRANCH.r * (s > 0 ? 0.98 : 1.08), 12).rotateY(s * Math.PI / 2), F.walnut,
      [s * (BRANCH.long / 2 + 0.0004), bough, 0.01]);
  }
  // (the bird, a little smaller than it's drawn, standing on the branch)
  const owl = new Node();
  owl.position.set(0, bough + BRANCH.r - 0.004, 0.0);
  owl.scale.setScalar(SIZE);
  g.add(owl);
  const plumage = feathered();
  // (its body: an egg leaning a little forward, the breast fuller)
  part(owl, shapes.sphere(1, 32, 24).scale(0.066, 0.094, 0.06), plumage, [0, 0.094, 0], [0.08, 0, 0]);
  part(owl, shapes.sphere(1, 24, 16).scale(0.05, 0.06, 0.03), plumage, [0, 0.085, 0.034], [0.1, 0, 0]);
  // (the folded wings: a broad covert down each side, the primaries fanned over the tail behind)
  for (const s of [-1, 1]) {
    part(owl, shapes.sphere(1, 20, 14).scale(0.018, 0.078, 0.05), plumage, [s * 0.056, 0.1, -0.008], [0.12, 0, s * 0.12]);
    for (let k = 0; k < 5; k++) {
      feather(owl, 0.05 - k * 0.003, 0.011, [s * (0.05 - k * 0.006), 0.04 - k * 0.002, -0.044 - k * 0.002],
        [0.42 + k * 0.02, s * 0.25, s * (0.08 + k * 0.05)]);
    }
  }
  // (the tail: a short fan of feathers under the wings' tips)
  for (let k = -2; k <= 2; k++) feather(owl, 0.04, 0.01, [k * 0.008, 0.018, -0.05], [0.5, 0, k * 0.12]);
  // (the head: a broad round skull sunk on its shoulders)
  part(owl, shapes.sphere(1, 32, 24).scale(0.056, 0.05, 0.05), plumage, [0, 0.198, 0.004]);
  // (its face: a dished disc round each eye with a brass rim, the eye amber with a deep pupil and a glint, a frowning
  // brow over each, a hooked beak between)
  const disc = turned([[0, 0], [0.023, 0], [0.0245, 0.003], [0.022, 0.006], [0.014, 0.0045], [0.006, 0.0032], [0, 0.003]], 28)
    .rotateX(Math.PI / 2);
  for (const s of [-1, 1]) {
    const face = new Node();
    face.position.set(s * 0.022, 0.196, 0.043);
    face.rotation.y = s * 0.22;
    owl.add(face);
    part(face, disc, F.bronze);
    ring(face, 0.0235, 0.0016, F.brass, [0, 0, 0.0055], [Math.PI / 2, 0], 28);
    part(face, shapes.sphere(0.0118, 16, 12), F.amber, [0, 0.001, 0.006]);
    part(face, shapes.sphere(0.0062, 12, 8), F.ebony, [0, 0.001, 0.0142]);
    part(face, shapes.sphere(0.0018, 6, 4), F.wax, [-s * 0.0025, 0.004, 0.0186]);
    part(face, shapes.capsule(0.0026, 0.02, 4, 8), plumage, [s * 0.002, 0.016, 0.006], [0, 0, s * 1.3]);
  }
  part(owl, shapes.cone(0.0072, 0.024, 8).scale(1, 1, 1.3), F.brass, [0, 0.183, 0.06], [Math.PI / 2 + 0.75, 0, 0]);
  part(owl, shapes.sphere(0.0072, 10, 8).scale(1, 0.8, 1.3), F.brass, [0, 0.19, 0.055]);
  // (the horned tufts: a few feathers swept up and out at each side of the crown)
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      feather(owl, 0.022 - k * 0.003, 0.006, [s * (0.032 + k * 0.004), 0.236 - k * 0.003, 0.004 - k * 0.004],
        [-0.2 - k * 0.1, 0, -s * (0.35 + k * 0.12)]);
    }
  }
  // (the talons: shaggy legs into four toes each, three curled over the branch's front and one round its back, each
  // ending in a dark claw)
  const axis = BRANCH.r - 0.004;
  for (const s of [-1, 1]) {
    part(owl, shapes.sphere(1, 12, 10).scale(0.013, 0.02, 0.013), plumage, [s * 0.024, 0.012, 0.018]);
    for (let k = -1; k <= 2; k++) {
      const hind = k === 2;
      const toe = new Node();
      toe.position.set(s * 0.024 + (hind ? 0 : k * 0.007), -axis / SIZE, 0.01 / SIZE);
      owl.add(toe);
      const arc = shapes.torus((BRANCH.r + 0.0025) / SIZE, 0.0026, 6, 12, Math.PI * 0.62).rotateY(Math.PI / 2);
      part(toe, arc, F.bronze, [0, 0, 0], hind ? [-0.9, Math.PI, 0] : [0.9, 0, 0]);
      const tip = hind ? -1 : 1;
      part(toe, shapes.cone(0.0024, 0.009, 6), F.ebony, [0, -0.005 / SIZE, tip * (BRANCH.r + 0.002) / SIZE],
        [tip * (Math.PI / 2 + 0.5), 0, 0]);
    }
  }
}
