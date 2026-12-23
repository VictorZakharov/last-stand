// What a scholar gathers about him (world/houses/library.ts, world/libraryTower.ts): an orrery and a telescope up on
// the gallery, a tall clock by the door, a trolley of books put back, scrolls in their rack, a woven sky over the door,
// pennants on the gallery's rail, sconces up the tower's stair. Each built in a frame of its own, its back at z 0,
// facing +z, but the orrery and the telescope, which stand free round their middles.
import { type LitMaterial, Mesh, Node, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { mulberry } from '../util';
import { box, drum, heldCandle, type Mats } from './rooms';
import { type Cloths, wavy } from './tavernCloth';
import { bookPile, bookRow, turned } from './tavernThings';

function add(g: Node, geometry: ReturnType<typeof wavy>, m: LitMaterial, x: number, y: number, z: number): Mesh {
  const mesh = new Mesh(geometry, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

/** The worlds round their sun, each on its brass arm, rings of the heavens about them, on a turned stand. */
export function orrery(g: Node, M: Mats, cloths: Cloths): void {
  turned(g, [[0, 0], [0.27, 0], [0.28, 0.05], [0.13, 0.1], [0.055, 0.2], [0.075, 0.42], [0.045, 0.62], [0.07, 0.74], [0.05, 0.8], [0, 0.8]], 0, 0, 0, M.oak, 20);
  const y = 1.24;
  drum(g, 0.012, 0.016, 0.44, 0, 0.8, 0, M.brass, 8);
  add(g, shapes.sphere(0.085, 20, 14), M.brass, 0, y, 0);
  const worlds = [[0.16, 0.022, '#a86a3a', 0.4], [0.23, 0.032, '#d8c49a', 2.6], [0.3, 0.034, '#34648a', 4.4], [0.37, 0.026, '#9a3a24', 1.3], [0.44, 0.052, '#c89a64', 5.5]] as const;
  worlds.forEach(([out, r, tone, turn], k) => {
    const at = y - 0.1 - k * 0.022, [x, z] = [Math.cos(turn) * out, Math.sin(turn) * out];
    const arm = add(g, shapes.cylinder(0.005, 0.005, out, 6).rotateZ(Math.PI / 2), M.brass, x / 2, at, z / 2);
    arm.rotation.y = -turn;
    drum(g, 0.004, 0.004, y - at, x, at, z, M.brass, 6);
    add(g, shapes.sphere(r, 16, 11), cloths.of(tone), x, y, z);
    if (k === 4) add(g, shapes.torus(r * 1.6, 0.006, 5, 24).rotateX(1.2), M.brass, x, y, z);
  });
  for (const [r, lean, turn] of [[0.53, 0, 0], [0.56, 1.15, 0.4], [0.56, 1.95, 0.4]]) {
    const ring = add(g, shapes.torus(r, 0.009, 6, 48), M.brass, 0, y, 0);
    ring.rotation.set(Math.PI / 2 + lean, 0, turn);
  }
}

/** A brass telescope on three legs, looking up along +z. */
export function telescope(g: Node, M: Mats): void {
  const head = 1.22;
  for (let k = 0; k < 3; k++) {
    const turn = (k / 3) * Math.PI * 2 + 0.5, foot = new Vec3(Math.cos(turn) * 0.3, 0, Math.sin(turn) * 0.3), top = new Vec3(Math.cos(turn) * 0.03, head, Math.sin(turn) * 0.03);
    const leg = add(g, shapes.cylinder(0.018, 0.013, foot.distanceTo(top), 8), M.oak, (foot.x + top.x) / 2, head / 2, (foot.z + top.z) / 2);
    leg.quaternion.setFromUnitVectors(new Vec3(0, 1, 0), top.clone().sub(foot).normalize());
    add(g, shapes.sphere(0.018, 8, 6), M.brass, foot.x, 0.016, foot.z);
  }
  drum(g, 0.05, 0.055, 0.07, 0, head - 0.02, 0, M.brass, 14);
  const tube = new Node();
  tube.position.set(0, head + 0.09, 0);
  tube.rotation.x = Math.PI / 2 - 0.5;
  g.add(tube);
  turned(tube, [[0, 0.62], [0.05, 0.62], [0.062, 0.61], [0.062, 0.5], [0.052, 0.49], [0.05, 0.06], [0.056, 0.05], [0.056, 0.02], [0.042, 0.01], [0.04, -0.24], [0.045, -0.25],
    [0.045, -0.28], [0.03, -0.29], [0.028, -0.4], [0.034, -0.41], [0.034, -0.44], [0, -0.44]], 0, 0, 0, M.brass, 20);
  turned(tube, [[0.0515, 0.44], [0.0535, 0.43], [0.0535, 0.12], [0.0515, 0.11]], 0, 0, 0, M.leather, 20);
}

/** A tall clock: its moon-faced dial, its pendulum behind glass, a stepped hood. */
export function tallClock(g: Node, M: Mats): void {
  box(g, 0.44, 0.34, 0.27, 0, 0.04, 0.135, M.panel);
  box(g, 0.5, 0.08, 0.31, 0, 0, 0.155, M.timber);
  box(g, 0.32, 0.98, 0.21, 0, 0.38, 0.105, M.panel);
  box(g, 0.4, 0.05, 0.25, 0, 0.36, 0.125, M.oak);
  box(g, 0.2, 0.76, 0.014, 0, 0.5, 0.212, M.dark);
  for (const s of [-1, 1]) box(g, 0.03, 0.82, 0.03, s * 0.115, 0.47, 0.215, M.oak);
  for (const y of [0.47, 1.26]) box(g, 0.26, 0.03, 0.03, 0, y, 0.215, M.oak);
  box(g, 0.008, 0.52, 0.006, 0.012, 0.72, 0.222, M.brass);
  add(g, shapes.cylinder(0.052, 0.052, 0.012, 22).rotateX(Math.PI / 2), M.brass, 0.012, 0.71, 0.226);
  box(g, 0.44, 0.5, 0.27, 0, 1.36, 0.135, M.panel);
  box(g, 0.5, 0.05, 0.31, 0, 1.34, 0.155, M.oak);
  box(g, 0.52, 0.06, 0.32, 0, 1.85, 0.16, M.oak);
  box(g, 0.4, 0.05, 0.26, 0, 1.91, 0.13, M.timber);
  for (const x of [-0.2, 0, 0.2]) add(g, shapes.sphere(x ? 0.024 : 0.034, 10, 8), M.brass, x, x ? 1.98 : 2.0, 0.17);
  for (const s of [-1, 1]) turned(g, [[0.017, 0], [0.022, 0.02], [0.014, 0.04], [0.014, 0.4], [0.022, 0.42], [0.017, 0.44]], s * 0.2, 1.39, 0.285, M.oak, 10);
  add(g, shapes.cylinder(0.165, 0.165, 0.014, 32).rotateX(Math.PI / 2), M.brass, 0, 1.61, 0.277);
  add(g, shapes.circle(0.145, 32), M.paper, 0, 1.61, 0.286);
  for (let k = 0; k < 12; k++) {
    const mark = add(g, shapes.box(0.007, k % 3 ? 0.018 : 0.034, 0.002), M.dark, Math.sin(k * Math.PI / 6) * 0.122, 1.61 + Math.cos(k * Math.PI / 6) * 0.122, 0.288);
    mark.rotation.z = -k * Math.PI / 6;
  }
  for (const [long, wide, turn] of [[0.075, 0.011, -1.05], [0.108, 0.007, 0.7]]) {
    const hand = add(g, shapes.box(wide, long, 0.002).translate(0, long / 2 - 0.012, 0), M.iron, 0, 1.61, 0.291);
    hand.rotation.z = turn;
  }
}

/** A two-shelved trolley on brass wheels, books to go back stood and laid on it. */
export function trolley(g: Node, M: Mats, cloths: Cloths): void {
  const w = 0.68, d = 0.28;
  for (const y of [0.16, 0.56]) {
    box(g, w, 0.025, d, 0, y, d / 2, M.oak);
    for (const z of [0.008, d - 0.008]) box(g, w, 0.06, 0.016, 0, y + 0.025, z, M.panel);
  }
  for (const s of [-1, 1]) {
    for (const z of [0.02, d - 0.02]) {
      box(g, 0.03, 0.82, 0.03, s * w / 2, 0.08, z, M.oak);
      add(g, shapes.torus(0.032, 0.012, 6, 16).rotateY(Math.PI / 2), M.brass, s * w / 2, 0.044, z);
    }
    box(g, 0.024, 0.024, d, s * w / 2, 0.88, d / 2, M.brass);
  }
  bookRow(g, M, cloths, -w / 2 + 0.05, w / 2 - 0.12, 0.585, d / 2 + 0.01, 301);
  bookRow(g, M, cloths, -w / 2 + 0.05, 0.05, 0.185, d / 2 + 0.01, 302);
  bookPile(g, M, cloths, 0.19, 0.185, d / 2, ['#6a2a1e', '#2f3f5e', '#5a3420', '#2e4a3a'], 303);
}

/** A rack of pigeonholes, a scroll or three in most, `wide` across. */
export function scrollRack(g: Node, M: Mats, cloths: Cloths, wide: number, high: number): void {
  const d = 0.3, rng = mulberry(5150), across = Math.round(wide / 0.2), up = Math.round(high / 0.2), [cw, ch] = [wide / across, high / up];
  box(g, wide + 0.05, high + 0.1, 0.02, 0, 0, 0.012, M.timber);
  for (let k = 0; k <= across; k++) box(g, 0.018, high, d, (k / across - 0.5) * wide, 0.06, d / 2, M.panel);
  for (let k = 0; k <= up; k++) box(g, wide + 0.02, 0.018, d, 0, 0.055 + (k / up) * high, d / 2, M.panel);
  box(g, wide + 0.08, 0.06, d + 0.04, 0, 0, d / 2, M.timber);
  box(g, wide + 0.1, 0.05, d + 0.05, 0, high + 0.075, d / 2, M.timber);
  const wax = cloths.of('#8a1f1a');
  for (let i = 0; i < across; i++) for (let j = 0; j < up; j++) {
    for (let n = Math.floor(rng() * 3.8); n > 0; n--) {
      const r = 0.022 + rng() * 0.012, x = ((i + 0.5) / across - 0.5) * wide + (n - 1.7) * 0.047, y = 0.075 + j * ch + r, long = 0.24 + rng() * 0.08;
      if (Math.abs(x - ((i + 0.5) / across - 0.5) * wide) > cw / 2 - r - 0.012) continue;
      add(g, shapes.cylinder(r, r, long, 10).rotateX(Math.PI / 2), M.paper, x, y, long / 2 + 0.03);
      add(g, shapes.torus(r, 0.004, 4, 12), wax, x, y, long * 0.8);
      add(g, shapes.circle(r * 0.45, 8), M.dark, x, y, long + 0.0315).castShadow = false;
    }
  }
}

/** The night sky woven on a great cloth, `w` by `h` m, hung from a pole, its middle at (0, y). */
export function skyCloth(g: Node, M: Mats, w: number, h: number, y: number): void {
  const [cw, ch] = [512, Math.round((512 * h) / w)], c = canvasOf(cw, ch), cx = ctx2d(c), rng = mulberry(1212), mid = ch * 0.5, gold = '#d8b060';
  const deep = cx.createRadialGradient(cw / 2, mid, 20, cw / 2, mid, cw * 0.6);
  deep.addColorStop(0, '#34508a');
  deep.addColorStop(1, '#141c3c');
  cx.fillStyle = deep;
  cx.fillRect(0, 0, cw, ch);
  cx.strokeStyle = gold;
  for (const [inset, line] of [[9, 7], [22, 2]]) { cx.lineWidth = line; cx.strokeRect(inset, inset, cw - inset * 2, ch - inset * 2); }
  // (the rings of the heavens round a sun with its rays, the moon's phases on the outer one)
  for (const [r, line] of [[66, 2], [104, 1.5], [146, 3]]) { cx.lineWidth = line; cx.beginPath(); cx.arc(cw / 2, mid, r, 0, 7); cx.stroke(); }
  cx.fillStyle = gold;
  for (let k = 0; k < 16; k++) {
    const turn = (k * Math.PI) / 8, far = k % 2 ? 44 : 60;
    cx.beginPath();
    cx.moveTo(cw / 2 + Math.cos(turn - 0.13) * 30, mid + Math.sin(turn - 0.13) * 30);
    cx.lineTo(cw / 2 + Math.cos(turn) * far, mid + Math.sin(turn) * far);
    cx.lineTo(cw / 2 + Math.cos(turn + 0.13) * 30, mid + Math.sin(turn + 0.13) * 30);
    cx.fill();
  }
  cx.beginPath(); cx.arc(cw / 2, mid, 27, 0, 7); cx.fill();
  for (let k = 0; k < 8; k++) {
    const turn = (k * Math.PI) / 4, [x, at] = [cw / 2 + Math.cos(turn) * 146, mid + Math.sin(turn) * 146];
    cx.fillStyle = '#e8dcb8'; cx.beginPath(); cx.arc(x, at, 13, 0, 7); cx.fill();
    cx.fillStyle = '#1a2448'; cx.beginPath(); cx.arc(x + (k - 4) * 6.5, at, 13, 0, 7); if (k) cx.fill();
  }
  // (constellations out to the corners)
  for (const sx of [0.13, 0.87]) for (const sy of [0.2, 0.52, 0.82]) {
    const stars = Array.from({ length: 5 }, (_, k) => [cw * sx + (k - 2) * 19, ch * sy + (rng() - 0.5) * 62]);
    cx.strokeStyle = 'rgba(216,176,96,0.6)'; cx.lineWidth = 1.5;
    cx.beginPath(); stars.forEach(([x, at], k) => (k ? cx.lineTo(x, at) : cx.moveTo(x, at))); cx.stroke();
    cx.fillStyle = '#f0e2b8';
    for (const [x, at] of stars) { cx.beginPath(); cx.arc(x, at, 3 + rng() * 2, 0, 7); cx.fill(); }
  }
  for (let k = 0; k < 130; k++) { cx.fillStyle = `rgba(240,228,190,${0.25 + rng() * 0.5})`; cx.fillRect(30 + rng() * (cw - 60), 30 + rng() * (ch - 60), 2, 2); }
  const texture = textureFromCanvas(c), cloth = M.rug.clone(), geometry = wavy(w, h, 0.02);
  texture.anisotropy = 4;
  cloth.map = texture;
  add(g, geometry, cloth, 0, y + h / 2, 0.07);
  add(g, shapes.cylinder(0.02, 0.02, w + 0.24, 10).rotateZ(Math.PI / 2), M.brass, 0, y + h / 2 + 0.01, 0.07);
  for (const s of [-1, 1]) {
    add(g, shapes.sphere(0.036, 12, 9), M.brass, s * (w / 2 + 0.13), y + h / 2 + 0.01, 0.07);
    box(g, 0.03, 0.03, 0.08, s * (w / 2 + 0.05), y + h / 2 - 0.005, 0.04, M.iron);
  }
  for (let k = 0; k <= 40; k++) box(g, 0.012, 0.07, 0.006, (k / 40 - 0.5) * (w - 0.03), y - h / 2 - 0.066, 0.07, M.brass).castShadow = false;
}

/** A pennant over a rail, its top at y 0: a swallow-tailed cloth, a gold hem and a gold star. */
export function pennant(g: Node, cloths: Cloths, colour: string): void {
  const long = 0.78, wide = 0.42, gold = cloths.of('#c89a48');
  const tailed = (w: number, l: number): ReturnType<typeof wavy> => {
    const geometry = wavy(w, l, 0.012), at = geometry.attributes.position;
    for (let k = 0; k < at.count; k++) {
      const down = -at.getY(k) / l;
      at.setY(k, at.getY(k) * (1 - 0.24 * down * (1 - Math.min(1, Math.abs(at.getX(k)) / (w / 2)))));
    }
    geometry.computeVertexNormals();
    return geometry;
  };
  add(g, tailed(wide, long), gold, 0, 0, 0);
  add(g, tailed(wide - 0.05, long - 0.045), cloths.of(colour), 0, 0, 0.006);
  for (let k = 0; k < 4; k++) add(g, shapes.box(0.03, 0.2, 0.004), gold, 0, -0.27, 0.026).rotation.z = (k * Math.PI) / 4;
}

/** A stone bracket on a wall with a candle on it, its flame alone (the light is the room's own). */
export function sconce(g: Node, M: Mats): void {
  box(g, 0.2, 0.05, 0.19, 0, 0, 0.095, M.hearthStone);
  box(g, 0.13, 0.07, 0.12, 0, -0.07, 0.06, M.hearthStone);
  heldCandle(g, M, 0, 0.05, 0.1, 0.15);
}
