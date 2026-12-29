// The models on the war table's map of the Known Lands (world/warTableMap.ts lays them out from the chart,
// world/warTableChart.ts): Wardenhollow's timbered cottages, its well and its stone bridge; the pines of the Thornwood
// and the groves; the Crypt's black castle on its hill, its dead trees and graves; the banners that name the three
// places, a shield under two of them; two ships under sail and the compass rose in the sea. Each is built of parts at
// its own scale (m: a cottage a little over 2 cm long), gathered a material into a `Kit` and drawn as one mesh a
// material, so hundreds of trees and a castle of towers cost a handful of draws.
import { DoubleSide, floats, type Geometry, LitMaterial, type Material, mergeGeometries, Mesh, type Node, Outline } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { DISPLAY, type Mats, writing } from './rooms';

/** Geometries gathered by material, each lot merged into one mesh as the kit is finished. */
export class Kit {
  private readonly lots = new Map<Material, Geometry[]>();
  constructor(private readonly t: Node) {}

  /** `geo` in `mat`, already placed in the table's frame. */
  add(mat: Material, geo: Geometry): void {
    const flat = geo.index ? geo.toNonIndexed() : geo;
    if (!flat.hasAttribute('uv')) flat.setAttribute('uv', floats(new Array(flat.getAttribute('position').count * 2).fill(0), 2));
    let lot = this.lots.get(mat);
    if (!lot) this.lots.set(mat, (lot = []));
    lot.push(flat);
  }

  /** Each material's parts as one mesh, casting and taking shadows. */
  finish(): void {
    for (const [mat, lot] of this.lots) {
      const mesh = new Mesh(mergeGeometries(lot), mat);
      mesh.castShadow = mesh.receiveShadow = true;
      this.t.add(mesh);
    }
    this.lots.clear();
  }
}

/** The models' own materials, made once. */
export interface ModelMats {
  leaf: Material; leafDeep: Material; bark: Material; dead: Material; plaster: Material; thatch: Material;
  tile: Material; beam: Material; lit: Material; stone: Material; crypt: Material; slate: Material; eerie: Material;
  bone: Material; cloth: Material; sail: Material; hull: Material; gilt: Material; ours: Material; theirs: Material; water: Material;
}
let made: ModelMats | undefined;
export const modelMats = (): ModelMats => (made ??= {
  leaf: new LitMaterial({ color: 0x467d51, roughness: 0.9, vertexColors: true }),
  leafDeep: new LitMaterial({ color: 0x315f38, roughness: 0.9, vertexColors: true }),
  bark: new LitMaterial({ color: 0x4a3626, roughness: 0.9 }),
  dead: new LitMaterial({ color: 0x3a3230, roughness: 0.95 }),
  plaster: new LitMaterial({ color: 0xe8dcc0, roughness: 0.85 }),
  thatch: new LitMaterial({ color: 0x9c7c42, roughness: 0.95 }),
  tile: new LitMaterial({ color: 0x8e3a28, roughness: 0.7 }),
  beam: new LitMaterial({ color: 0x3c2a1c, roughness: 0.8 }),
  // (a cottage's windows, lit within)
  lit: new LitMaterial({ color: 0x2a1c0c, roughness: 0.4, emissive: 0xffb860, emissiveIntensity: 1.6 }),
  stone: new LitMaterial({ color: 0xb2a690, roughness: 0.85 }),
  crypt: new LitMaterial({ color: 0x4e4850, roughness: 0.85 }),
  slate: new LitMaterial({ color: 0x2a2830, roughness: 0.6, metalness: 0.1 }),
  // (the Crypt's windows: a sick green light)
  eerie: new LitMaterial({ color: 0x0c1a10, roughness: 0.4, emissive: 0x6cff8c, emissiveIntensity: 1.4 }),
  bone: new LitMaterial({ color: 0xe8e0cc, roughness: 0.6 }),
  cloth: new LitMaterial({ color: 0xeee0bc, roughness: 0.85, side: DoubleSide }),
  sail: new LitMaterial({ color: 0xf2e8d0, roughness: 0.85, side: DoubleSide }),
  hull: new LitMaterial({ color: 0x5c3c24, roughness: 0.7 }),
  water: new LitMaterial({ color: 0x328fb3, roughness: 0.19, emissive: 0x13678d, emissiveIntensity: 0.6 }),
  gilt: new LitMaterial({ color: 0xe8b84c, metalness: 0.9, roughness: 0.3 }),
  ours: new LitMaterial({ color: 0xb02428, roughness: 0.35, envMapIntensity: 1.2 }),
  theirs: new LitMaterial({ color: 0x24262c, roughness: 0.3, metalness: 0.2, envMapIntensity: 1.2 }),
});

/** A random draw 0..1, the map's own. */
export type Rng = () => number;

/** `geo` turned `turn` about y and moved to (x, y, z). */
const at = (geo: Geometry, x: number, y: number, z: number, turn = 0): Geometry => (turn ? geo.rotateY(turn) : geo).translate(x, y, z);
/** A box `w` by `h` by `d`, its foot's middle at (x, y, z) in a model's own frame. */
const block = (w: number, h: number, d: number, x: number, y: number, z: number): Geometry => shapes.box(w, h, d).translate(x, y + h / 2, z);

/** One model's parts in its own frame, placed as a whole: turned `turn`, its foot at (x, y, z). */
class Model {
  private readonly parts: [Material, Geometry][] = [];
  put(mat: Material, geo: Geometry): void { this.parts.push([mat, geo]); }
  into(kit: Kit, x: number, y: number, z: number, turn = 0, size = 1): void {
    for (const [mat, geo] of this.parts) kit.add(mat, at(size !== 1 ? geo.scale(size, size, size) : geo, x, y, z, turn));
  }
}

// One carved tier. Alternate the long, low tips and the shaded folds between
// them around the skirt. Reuse its facets on every pine.
let boughs: Geometry | undefined;
function pineTier(): Geometry {
  if (boughs) return boughs;
  const g = shapes.cone(1, 1, 12).toNonIndexed();
  const p = g.getAttribute('position'), colours: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const tip = Math.cos(6 * Math.atan2(x, z)) > 0;
    const radius = tip ? 1.08 : 0.73;
    if (y < 0 && x * x + z * z > 0.5) p.setXYZ(i, x * radius, tip ? -0.57 : -0.37, z * radius);
    const light = y > 0 ? 1.48 : tip ? 0.82 : 0.38;
    colours.push(light, light, light);
  }
  g.computeVertexNormals();
  g.setAttribute('color', floats(colours, 3));
  return boughs = g;
}

/** A pine: its trunk, four tiers of boughs narrowing up it, a little askew; about 3 cm tall at `size` 1. */
export function pine(kit: Kit, O: ModelMats, rng: Rng, x: number, y: number, z: number, size: number): void {
  const m = new Model(), deep = rng() < 0.5 ? O.leaf : O.leafDeep;
  m.put(O.bark, shapes.cylinder(0.0011, 0.0019, 0.012, 5).translate(0, 0.006, 0));
  const tiers = [[0.0086, 0.013, 0.006], [0.0071, 0.012, 0.0115], [0.0054, 0.011, 0.017], [0.0034, 0.0095, 0.0225]];
  tiers.forEach(([r, h, foot], k) => {
    const lean = (rng() - 0.5) * 0.12;
    const radius = r * (0.92 + rng() * 0.16);
    m.put(k >= 2 ? O.leaf : deep, pineTier().clone().scale(radius, h, radius)
      .rotateZ(lean).rotateY(k * 0.7 + rng()).translate(0, foot + h / 2, 0));
  });
  m.into(kit, x, y - 0.0008, z, rng() * 6.3, size);
}

/** A dead tree: a crooked trunk forking into bare limbs, and those into twigs; about 3 cm tall. */
export function deadTree(kit: Kit, O: ModelMats, rng: Rng, x: number, y: number, z: number, size: number): void {
  const m = new Model();
  const limb = (r: number, len: number, from: [number, number, number], tilt: number, turn: number, depth: number): void => {
    const geo = shapes.cylinder(r * 0.55, r, len, 5).translate(0, len / 2, 0).rotateZ(tilt).rotateY(turn);
    m.put(O.dead, geo.translate(...from));
    if (depth === 0) return;
    const end: [number, number, number] = [from[0] - Math.sin(tilt) * Math.cos(turn) * len, from[1] + Math.cos(tilt) * len,
      from[2] + Math.sin(tilt) * Math.sin(turn) * len];
    const n = depth === 2 ? 3 : 2;
    for (let k = 0; k < n; k++) {
      limb(r * 0.6, len * (0.55 + rng() * 0.2), end, tilt * 0.4 + (0.55 + rng() * 0.45) * (k % 2 ? 1 : -1),
        turn + (k / n) * 6.28 + rng(), depth - 1);
    }
  };
  limb(0.0022, 0.016, [0, -0.001, 0], (rng() - 0.5) * 0.2, rng() * 6.3, 2);
  m.into(kit, x, y, z, rng() * 6.3, size);
}

/** A grave: a stone cross, or a round-topped headstone a little sunk and askew, its mound before it. */
export function grave(kit: Kit, O: ModelMats, rng: Rng, x: number, y: number, z: number, cross: boolean): void {
  const m = new Model();
  if (cross) {
    m.put(O.stone, block(0.0016, 0.011, 0.0016, 0, 0, 0));
    m.put(O.stone, block(0.0062, 0.0016, 0.0016, 0, 0.0068, 0));
  } else {
    m.put(O.stone, block(0.0056, 0.006, 0.0018, 0, 0, 0));
    m.put(O.stone, shapes.cylinder(0.0028, 0.0028, 0.0018, 10, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2)
      .translate(0, 0.006, 0));
  }
  m.put(O.dead, shapes.sphere(0.003, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.9, 0.35, 1.6).translate(0, 0, 0.0042));
  m.into(kit, x, y - 0.001, z, (rng() - 0.5) * 0.4);
}

/** A cottage of Wardenhollow, its front (+z) to the table's near side: plastered walls on a stone footing, a timber
 *  frame (posts, sill, wall plate, braces), a gabled roof of thatch or tile overhanging its eaves, a ridge, a stone
 *  chimney, a door and lit windows. 2.2 cm long at `size` 1. */
export function cottage(kit: Kit, O: ModelMats, rng: Rng, x: number, y: number, z: number, turn: number, size: number): void {
  const m = new Model(), W = 0.022, D = 0.015, H = 0.0105, PITCH = 0.75, over = 0.0018;
  const roofMat = rng() < 0.55 ? O.thatch : O.tile;
  m.put(O.stone, block(W + 0.0012, 0.0018, D + 0.0012, 0, -0.0006, 0));
  m.put(O.plaster, block(W, H, D, 0, 0.0012, 0));
  // (the frame: corner posts, a post either side of the door, the sill and the wall plate, a brace in each bay)
  const beam = 0.0011, out = 0.0003;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.put(O.beam, block(beam, H, beam, sx * (W / 2 - beam / 2 + out), 0.0012, sz * (D / 2 - beam / 2 + out)));
  for (const sz of [-1, 1]) {
    m.put(O.beam, block(W + 0.0006, beam, beam, 0, 0.0012, sz * (D / 2 + out)));
    m.put(O.beam, block(W + 0.0006, beam, beam, 0, 0.0012 + H - beam, sz * (D / 2 + out)));
    m.put(O.beam, block(W + 0.0006, beam * 0.8, beam, 0, 0.0012 + H * 0.52, sz * (D / 2 + out)));
    for (const sx of [-1, 1]) {
      m.put(O.beam, block(beam, H, beam, sx * W * 0.2, 0.0012, sz * (D / 2 + out)));
      m.put(O.beam, shapes.box(beam * 0.8, H * 0.62, beam).rotateZ(sx * 0.62).translate(sx * W * 0.34, 0.0012 + H * 0.27, sz * (D / 2 + out)));
    }
  }
  for (const sx of [-1, 1]) {
    m.put(O.beam, block(beam, beam, D + 0.0006, sx * (W / 2 + out), 0.0012 + H - beam, 0));
    m.put(O.beam, block(beam, H, beam, sx * (W / 2 + out), 0.0012, 0));
  }
  // (the door, under a lintel, and the windows, lit, under their own: front and back, and one in each gable end)
  m.put(O.beam, block(0.0042, 0.0068, 0.0008, 0, 0.0012, D / 2 + 0.0003));
  m.put(O.gilt, shapes.sphere(0.00032, 6, 4).translate(0.0011, 0.004, D / 2 + 0.0008));
  for (const sx of [-1, 1]) {
    const wx = sx * W * 0.33 + (sx < 0 ? 0.0003 : 0);
    m.put(O.beam, block(0.00033, 0.003, 0.00035, wx, 0.00425, D / 2 + 0.00055));
    m.put(O.beam, block(0.0035, 0.00033, 0.00035, wx, 0.0056, D / 2 + 0.00055));
  }
  m.put(O.lit, block(0.0032, 0.0028, 0.0006, -W * 0.33 + 0.0003, 0.0012 + H * 0.3, D / 2 + 0.0002));
  m.put(O.lit, block(0.0032, 0.0028, 0.0006, W * 0.33 - 0.0003, 0.0012 + H * 0.3, D / 2 + 0.0002));
  m.put(O.lit, block(0.0032, 0.0028, 0.0006, 0, 0.0012 + H * 0.3, -D / 2 - 0.0002));
  for (const sx of [-1, 1]) m.put(O.lit, block(0.0006, 0.0026, 0.0028, sx * (W / 2 + 0.0002), 0.0012 + H * 0.35, 0));
  // (the roof: its gables filled in plaster, two slopes over them overhanging all round, a ridge along its top)
  const rise = (D / 2) * Math.tan(PITCH), eave = 0.0012 + H;
  const gable = new Outline();
  gable.moveTo(-D / 2, 0); gable.lineTo(D / 2, 0); gable.lineTo(0, rise); gable.lineTo(-D / 2, 0);
  m.put(O.plaster, shapes.extrude(gable, { depth: W, bevelEnabled: false }).translate(0, 0, -W / 2).rotateY(Math.PI / 2).translate(0, eave, 0));
  const slope = Math.hypot(D / 2, rise) + over, thick = roofMat === O.thatch ? 0.0022 : 0.0012;
  for (const sz of [-1, 1]) {
    m.put(roofMat, shapes.box(W + over * 2, thick, slope).translate(0, thick / 2, sz * slope / 2).rotateX(sz * PITCH)
      .translate(0, eave + rise, 0));
    // Raised courses catch the light from above the table.
    for (let i = 1; i < 4; i++) {
      m.put(roofMat, shapes.box(W + over * 2, 0.00045, 0.0008).translate(0, thick, sz * slope * i / 4)
        .rotateX(sz * PITCH).translate(0, eave + rise, 0));
    }
  }
  m.put(roofMat === O.thatch ? O.thatch : O.beam, shapes.cylinder(0.0011, 0.0011, W + over * 2, 6).rotateZ(Math.PI / 2).translate(0, eave + rise + thick * 0.6, 0));
  // (the chimney at one end, through the roof's back slope, a cap on it)
  const cx = (rng() < 0.5 ? -1 : 1) * W * 0.32;
  m.put(O.stone, block(0.0032, rise + 0.006, 0.0032, cx, eave + 0.001, -D * 0.18));
  m.put(O.stone, block(0.0042, 0.0009, 0.0042, cx, eave + rise + 0.007, -D * 0.18));
  m.put(O.beam, block(0.0023, 0.0002, 0.0023, cx, eave + rise + 0.0079, -D * 0.18));
  m.into(kit, x, y, z, turn, size);
}

/** The well on Wardenhollow's green: a round stone curb, two posts, a little pitched roof, its windlass and bucket. */
export function well(kit: Kit, O: ModelMats, x: number, y: number, z: number): void {
  const m = new Model();
  // Stagger the joints in the two courses of stone and leave the blue water visible between them.
  m.put(O.dead, shapes.cylinder(0.0052, 0.0053, 0.004, 16, 1, true).translate(0, 0.002, 0));
  for (let row = 0; row < 2; row++) for (let i = 0; i < 14; i++) {
    const turn = (2 * i + row) * Math.PI / 14;
    m.put(O.stone, block(0.00222, 0.002, 0.00135, 0, 0.00214 * row, 0.00515).rotateY(turn));
  }
  m.put(O.water, shapes.circle(0.0049, 16).rotateX(-Math.PI / 2).translate(0, 0.0032, 0));
  for (const sx of [-1, 1]) m.put(O.beam, block(0.0009, 0.0135, 0.0009, sx * 0.005, 0, 0));
  m.put(O.beam, shapes.cylinder(0.00048, 0.00048, 0.012, 8).rotateZ(Math.PI / 2).translate(0, 0.0095, 0));
  // Hang an open pail to one side, its handle meeting the line from the windlass.
  const bx = 0.0023;
  m.put(O.thatch, shapes.cylinder(0.00074, 0.00074, 0.0017, 8).rotateZ(Math.PI / 2).translate(bx, 0.0095, 0));
  m.put(O.thatch, shapes.cylinder(0.00016, 0.00016, 0.0024, 6).translate(bx, 0.0081, 0));
  m.put(O.thatch, shapes.cylinder(0.00135, 0.00105, 0.002, 10, 1, true).translate(bx, 0.005, 0));
  m.put(O.beam, shapes.circle(0.00128, 10).rotateX(-Math.PI / 2).translate(bx, 0.0058, 0));
  for (const [h, r] of [[0.0043, 0.0011], [0.0059, 0.00133]]) m.put(O.gilt, shapes.torus(r, 0.00016, 4, 10)
    .rotateX(Math.PI / 2).translate(bx, h, 0));
  m.put(O.gilt, shapes.torus(0.0012, 0.00013, 4, 8, Math.PI).translate(bx, 0.0059, 0));
  for (const sz of [-1, 1]) m.put(O.tile, shapes.box(0.014, 0.0007, 0.0058).rotateX(sz * 0.6).translate(0, 0.0148, sz * 0.0024));
  m.put(O.beam, block(0.0143, 0.0006, 0.0009, 0, 0.01645, 0));
  m.into(kit, x, y, z, -0.34);
}

/** The stone bridge on the Thornwood road: a humped deck over one round arch, each face's arch
 *  ringed with voussoirs, parapets with their coping, piers on each bank. Along x, `span` long, turned `turn`. */
export function bridge(kit: Kit, O: ModelMats, x: number, y: number, z: number, turn: number, span: number): void {
  const m = new Model(), wide = 0.0085, r = 0.0095, hump = 0.0095, deck = 0.002;
  /** the deck's top's height `s` along it (-1..1), over the arch's springing (the model's foot, at the water) */
  const rise = (s: number): number => 0.004 + hump * (1 - s * s);
  const N = 10;
  for (let k = 0; k < N; k++) {
    const s0 = (k / N) * 2 - 1, s1 = ((k + 1) / N) * 2 - 1, xm = ((s0 + s1) / 2) * span / 2, len = (s1 - s0) * span / 2;
    const y0 = rise(s0), y1 = rise(s1), tilt = Math.atan2(y1 - y0, len);
    const at0 = (y0 + y1) / 2;
    m.put(O.stone, shapes.box(len + 0.0004, deck, wide).rotateZ(tilt).translate(xm, at0 - deck / 2, 0));
    for (const sz of [-1, 1]) {
      m.put(O.stone, shapes.box(len + 0.0004, 0.0024, 0.0011).rotateZ(tilt).translate(xm, at0 + 0.0012, sz * (wide / 2 - 0.0005)));
      m.put(O.stone, shapes.box(len + 0.0006, 0.0006, 0.0015).rotateZ(tilt).translate(xm, at0 + 0.0027, sz * (wide / 2 - 0.0005)));
    }
    // (the spandrel under the deck, down to the arch or the bank)
    const below = Math.abs(xm) < r ? Math.sqrt(r * r - xm * xm) : 0;
    const foot = below > 0 ? below - 0.0002 : -0.002, high = at0 - deck - foot;
    if (high > 0) m.put(O.stone, shapes.box(len, high, wide * 0.94).translate(xm, foot + high / 2, 0));
  }
  // (the arch: its soffit, and a ring of voussoirs proud of each face)
  m.put(O.stone, shapes.cylinder(r, r, wide * 0.94, 16, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2));
  for (let k = 0; k < 9; k++) {
    const a = (k + 0.5) / 9 * Math.PI;
    for (const sz of [-1, 1]) {
      m.put(O.stone, shapes.box(0.0016, 0.0024, 0.0008).translate(0, 0.0012, 0).rotateZ(a - Math.PI / 2)
        .translate(Math.cos(a) * r, Math.sin(a) * r, sz * (wide / 2 - 0.0002)));
    }
  }
  for (const sx of [-1, 1]) m.put(O.stone, block(0.004, 0.006, wide + 0.0012, sx * (span / 2 - 0.001), -0.004, 0));
  m.into(kit, x, y, z, turn);
}

/** The Crypt's castle, black stone on its hill: a curtain wall round a court, battlemented, five round towers at its
 *  corners under steep slate spires, a gatehouse toward Wardenhollow, a tall keep with turrets at its corners and a
 *  spire over all, a chapel with its own steep roof; windows lit a sick green. About 9 cm across. */
export function cryptCastle(kit: Kit, O: ModelMats, x: number, y: number, z: number, turn: number): void {
  const m = new Model(), R = 0.04, WALL = { high: 0.016, thick: 0.004 };
  const corners = [0, 1, 2, 3, 4].map((k) => {
    const a = (k / 5) * Math.PI * 2 + Math.PI / 2, r = R * (k % 2 ? 0.92 : 1.04);
    return [Math.cos(a) * r, Math.sin(a) * r] as const;
  });
  /** a run of battlemented wall from `a` to `b` (its gate's gap, if `gate`) */
  const wall = (a: readonly [number, number], b: readonly [number, number], gate: boolean): void => {
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), ang = -Math.atan2(dz, dx);
    const runs: [number, number][] = gate ? [[0, 0.4], [0.6, 1]] : [[0, 1]];
    for (const [s0, s1] of runs) {
      const l = (s1 - s0) * len, mid = (s0 + s1) / 2;
      m.put(O.crypt, block(l, WALL.high, WALL.thick, 0, 0, 0).rotateY(ang).translate(a[0] + dx * mid, 0, a[1] + dz * mid));
      const n = Math.floor(l / 0.0034);
      for (let k = 0; k < n; k += 2) {
        const s = s0 + ((k + 0.5) / n) * (s1 - s0);
        m.put(O.crypt, block(0.0018, 0.0026, WALL.thick + 0.0004, 0, WALL.high, 0).rotateY(ang).translate(a[0] + dx * s, 0, a[1] + dz * s));
      }
    }
  };
  for (let k = 0; k < 5; k++) wall(corners[k], corners[(k + 1) % 5], k === 4);
  // (the towers: a drum, a corbelled ring, merlons round it, a steep slate spire and its iron finial, arrow slits)
  const tower = (tx: number, tz: number, r: number, high: number): void => {
    m.put(O.crypt, shapes.cylinder(r, r * 1.08, high, 12).translate(tx, high / 2, tz));
    m.put(O.crypt, shapes.cylinder(r * 1.22, r, 0.0024, 12).translate(tx, high + 0.0012, tz));
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      m.put(O.crypt, block(0.0016, 0.0022, 0.0016, tx + Math.cos(a) * r * 1.1, high + 0.0024, tz + Math.sin(a) * r * 1.1));
    }
    m.put(O.slate, shapes.cone(r * 1.15, r * 4.2, 12).translate(tx, high + 0.0024 + r * 2.1, tz));
    m.put(O.slate, shapes.cylinder(0.0003, 0.0003, 0.006, 4).translate(tx, high + 0.0024 + r * 4.2 + 0.003, tz));
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + 0.4;
      m.put(O.eerie, block(0.0008, 0.0034, 0.0008, tx + Math.cos(a) * r * 1.02, high * (0.35 + k * 0.18), tz + Math.sin(a) * r * 1.02));
    }
  };
  corners.forEach(([cx, cz], k) => tower(cx, cz, 0.0058, 0.026 + (k % 2) * 0.006));
  // (the gatehouse on the fifth wall: two towers flanking an arch, its portcullis dark)
  const [ga, gb] = [corners[4], corners[0]], gm = [(ga[0] + gb[0]) / 2, (ga[1] + gb[1]) / 2], gAng = -Math.atan2(gb[1] - ga[1], gb[0] - ga[0]);
  const along = [gb[0] - ga[0], gb[1] - ga[1]], gl = Math.hypot(along[0], along[1]);
  for (const s of [-1, 1]) tower(gm[0] + (along[0] / gl) * s * 0.0068, gm[1] + (along[1] / gl) * s * 0.0068, 0.0042, 0.022);
  m.put(O.crypt, block(0.012, 0.0048, WALL.thick + 0.002, 0, 0.012, 0).rotateY(gAng).translate(gm[0], 0, gm[1]));
  m.put(O.slate, block(0.0072, 0.011, WALL.thick + 0.0026, 0, 0, 0).rotateY(gAng).translate(gm[0], 0, gm[1]));
  // (the keep: a tall square tower, its battlements, a turret at each corner under its own spire, the great spire)
  const K = 0.024, KH = 0.058, kx = -0.004, kz = -0.002;
  m.put(O.crypt, block(K, KH, K, kx, 0, kz));
  m.put(O.crypt, block(K + 0.003, 0.0024, K + 0.003, kx, KH, kz));
  for (let k = 0; k < 12; k++) {
    const side = k % 4, s = Math.floor(k / 4) / 2 - 0.5;
    const px = side < 2 ? s * K : (side === 2 ? -1 : 1) * (K / 2 + 0.0012), pz = side < 2 ? (side === 0 ? -1 : 1) * (K / 2 + 0.0012) : s * K;
    m.put(O.crypt, block(0.0022, 0.003, 0.0022, kx + px, KH + 0.0024, kz + pz));
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const tx = kx + sx * (K / 2 + 0.0008), tz = kz + sz * (K / 2 + 0.0008);
    m.put(O.crypt, shapes.cylinder(0.0034, 0.0026, 0.016, 10).translate(tx, KH - 0.004, tz));
    m.put(O.slate, shapes.cone(0.0042, 0.019, 10).translate(tx, KH + 0.004 + 0.0095, tz));
  }
  m.put(O.slate, shapes.cone(K * 0.62, 0.05, 4).rotateY(Math.PI / 4).translate(kx, KH + 0.0024 + 0.025, kz));
  m.put(O.slate, shapes.cylinder(0.0004, 0.0004, 0.012, 4).translate(kx, KH + 0.0024 + 0.05 + 0.005, kz));
  m.put(O.slate, block(0.006, 0.0004, 0.0004, kx, KH + 0.06, kz));
  for (let k = 0; k < 4; k++) {
    for (let row = 0; row < 3; row++) {
      const a = k * Math.PI / 2, ox = Math.cos(a) * (K / 2 + 0.0002), oz = Math.sin(a) * (K / 2 + 0.0002);
      for (const s of [-0.25, 0.25]) {
        const sx = -Math.sin(a) * s * K, sz = Math.cos(a) * s * K;
        m.put(O.eerie, block(Math.abs(Math.cos(a)) > 0.5 ? 0.0008 : 0.0022, 0.0052, Math.abs(Math.cos(a)) > 0.5 ? 0.0022 : 0.0008,
          kx + ox + sx, 0.012 + row * 0.015, kz + oz + sz));
      }
    }
  }
  // (the chapel against the keep: a long hall, a steep roof, a rose window lit at its end)
  const cx = 0.019, cz = 0.006, CL = 0.024, CW = 0.012, CH = 0.016;
  m.put(O.crypt, block(CL, CH, CW, cx, 0, cz));
  const gable = new Outline();
  gable.moveTo(-CW / 2 - 0.001, 0); gable.lineTo(CW / 2 + 0.001, 0); gable.lineTo(0, 0.014); gable.lineTo(-CW / 2 - 0.001, 0);
  m.put(O.slate, shapes.extrude(gable, { depth: CL + 0.002, bevelEnabled: false }).translate(0, 0, -CL / 2 - 0.001).rotateY(Math.PI / 2).translate(cx, CH, cz));
  m.put(O.eerie, shapes.circle(0.0032, 10).rotateY(Math.PI / 2).translate(cx + CL / 2 + 0.0002, CH * 0.62, cz));
  for (let k = 0; k < 3; k++) m.put(O.eerie, block(0.0022, 0.0068, 0.0006, cx - CL * 0.3 + k * CL * 0.3, 0.004, cz + CW / 2 + 0.0002));
  // (its foot sunk a little in the hill)
  m.into(kit, x, y - 0.003, z, turn);
}

/** A banner naming a place: a cream ribbon between two posts, the name lettered on it, its ends folded back and
 *  forked, leant back to face the table's near side from above; and, under it, a shield with the place's device. */
export function banner(t: Node, kit: Kit, M: Mats, O: ModelMats, name: string, x: number, y: number, z: number,
  device: 'leaf' | 'skull' | null): void {
  const high = 0.026, wide = 0.0072 * name.length + 0.022, lift = 0.052, LEAN = 0.42;
  const px = Math.min(1024, 1024 * wide / 0.11), words = writing(M, Math.round(px), Math.round(px * high / wide), wide, high);
  words.write((cx, w, h) => {
    const g = cx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#f3e6c4'); g.addColorStop(0.5, '#fbf1d6'); g.addColorStop(1, '#dcc69a');
    cx.fillStyle = g; cx.fillRect(0, 0, w, h);
    cx.strokeStyle = '#5a3a1c'; cx.lineWidth = h * 0.05; cx.strokeRect(h * 0.08, h * 0.1, w - h * 0.16, h * 0.8);
    cx.fillStyle = '#2e1a0c'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.font = `700 ${Math.round(h * 0.6)}px ${DISPLAY}`;
    cx.fillText(name, w / 2, h * 0.54, w * 0.9);
  });
  // (named for the lab, which reads where the ribbon is drawn: `lab village --only tableMarkersOverFlags`)
  words.mesh.name = `banner ${name}`;
  words.mesh.rotation.x = -LEAN;
  words.mesh.position.set(x, y + lift, z);
  words.mesh.castShadow = true;
  t.add(words.mesh);
  // (the ribbon's ends: a fold back at each side, then a forked tail)
  const back = Math.sin(LEAN), up = Math.cos(LEAN);
  for (const sx of [-1, 1]) {
    const fold = new Outline(), tl = 0.02;
    fold.moveTo(0, -high * 0.42); fold.lineTo(tl, -high * 0.5); fold.lineTo(tl * 0.72, 0); fold.lineTo(tl, high * 0.5);
    fold.lineTo(0, high * 0.42); fold.lineTo(0, -high * 0.42);
    const tail = shapes.extrude(fold, { depth: 0.0006, bevelEnabled: false }).rotateY(sx < 0 ? Math.PI - 0.5 : 0.5)
      .rotateX(-LEAN).translate(x + sx * (wide / 2 - 0.0015), y + lift - 0.002 * up, z - 0.004 * back);
    kit.add(O.cloth, tail);
  }
  // (the posts, behind the ribbon, a gilt knob on each)
  for (const sx of [-1, 1]) {
    const postX = x + sx * (wide / 2 - 0.006), postZ = z - 0.0035, tall = lift + high * 0.5 + 0.004;
    kit.add(M.timber, shapes.cylinder(0.0009, 0.0011, tall, 6).translate(postX, y + tall / 2 - 0.002, postZ));
    kit.add(O.gilt, shapes.sphere(0.0017, 8, 6).translate(postX, y + tall - 0.0012, postZ));
  }
  if (!device) return;
  // (the shield, hung under the ribbon's middle: dark, a gilt rim, the device in bone)
  const shield = new Outline(), sw = 0.0105, sh = 0.013;
  shield.moveTo(-sw, sh); shield.lineTo(sw, sh); shield.lineTo(sw, sh * 0.1);
  shield.quadraticCurveTo(sw * 0.9, -sh * 0.7, 0, -sh); shield.quadraticCurveTo(-sw * 0.9, -sh * 0.7, -sw, sh * 0.1);
  shield.lineTo(-sw, sh);
  const sy = y + lift - high / 2 - sh - 0.001, sz = z + Math.sin(LEAN) * (high / 2 + sh) + 0.001;
  const place = (geo: Geometry, dz = 0): Geometry => geo.rotateX(-LEAN * 0.6).translate(x, sy, sz + dz);
  kit.add(O.theirs, place(shapes.extrude(shield, { depth: 0.0016, bevelEnabled: true, bevelThickness: 0.0004, bevelSize: 0.0006,
    bevelSegments: 1, curveSegments: 6 })));
  kit.add(device === 'skull' ? O.theirs : O.ours, place(shapes.extrude(shield, { depth: 0.0002, bevelEnabled: false, curveSegments: 6 })
    .scale(0.84, 0.84, 1), 0.0019));
  if (device === 'skull') {
    kit.add(O.bone, place(shapes.sphere(0.0046, 12, 8).scale(1, 0.95, 0.5).translate(0, 0.002, 0.0026)));
    kit.add(O.bone, place(shapes.box(0.005, 0.0026, 0.0018).translate(0, -0.0028, 0.0026)));
    for (const sx of [-1, 1]) kit.add(O.theirs, place(shapes.sphere(0.0013, 8, 6).translate(sx * 0.0017, 0.0018, 0.0046)));
    kit.add(O.theirs, place(shapes.cone(0.0007, 0.0014, 3).rotateX(Math.PI).translate(0, 0.0002, 0.0046)));
  } else {
    const leaf = new Outline(), lobes = 5;
    for (let k = 0; k <= lobes * 2; k++) {
      const a = Math.PI / 2 + (k / (lobes * 2)) * Math.PI * 2, r = k % 2 ? 0.0024 : 0.0062;
      if (k === 0) leaf.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else leaf.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    kit.add(O.bone, place(shapes.extrude(leaf, { depth: 0.0006, bevelEnabled: false }).translate(0, 0.0012, 0.0021)));
    kit.add(O.bone, place(shapes.box(0.0008, 0.005, 0.0006).translate(0, -0.0042, 0.0024)));
  }
}

/** A ship under sail: a round-bellied hull with its sheer, a deck, a raised stern castle, two masts with yards and
 *  bellied square sails, a lateen on the mizzen, a pennant at the main truck. Along x, about 6 cm long. */
export function ship(kit: Kit, O: ModelMats, x: number, y: number, z: number, turn: number): void {
  const m = new Model(), L = 0.058, B = 0.016, Dp = 0.009;
  m.put(O.hull, shapes.sphere(1, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(L / 2, Dp, B / 2).translate(0, 0.0025, 0));
  m.put(O.hull, shapes.cylinder(1, 1, 0.003, 20).scale(L / 2, 1, B / 2).translate(0, 0.004, 0));
  m.put(O.beam, shapes.cylinder(1, 1, 0.0005, 20).scale(L / 2 - 0.001, 1, B / 2 - 0.001).translate(0, 0.0057, 0));
  m.put(O.hull, block(0.013, 0.0065, B * 0.82, -L / 2 + 0.009, 0.004, 0));
  m.put(O.beam, block(0.014, 0.0008, B * 0.86, -L / 2 + 0.009, 0.0105, 0));
  m.put(O.lit, block(0.0006, 0.0022, 0.009, -L / 2 + 0.0024, 0.0065, 0));
  m.put(O.hull, shapes.cylinder(0.0006, 0.0009, 0.022, 5).rotateZ(-1.25).translate(L / 2 + 0.006, 0.0085, 0));
  const mast = (mx: number, tall: number, sails: number): void => {
    m.put(O.hull, shapes.cylinder(0.0006, 0.0009, tall, 6).translate(mx, 0.004 + tall / 2, 0));
    for (let k = 0; k < sails; k++) {
      const top = 0.004 + tall * (0.95 - k * 0.42), h = tall * 0.36, w = 0.022 - k * 0.004;
      m.put(O.hull, shapes.cylinder(0.0004, 0.0004, w + 0.003, 4).rotateX(Math.PI / 2).translate(mx, top, 0));
      const R = w / 1.04;
      m.put(O.sail, shapes.cylinder(R, R, h, 8, 1, true, Math.PI / 2 - 0.55, 1.1).translate(mx - R * 0.86, top - h / 2 - 0.0005, 0));
    }
  };
  mast(0.008, 0.048, 2);
  mast(-0.012, 0.038, 2);
  m.put(O.hull, shapes.cylinder(0.0005, 0.0007, 0.026, 5).translate(-L / 2 + 0.008, 0.0105 + 0.013, 0));
  const lateen = new Outline();
  lateen.moveTo(0, 0); lateen.lineTo(-0.013, 0.003); lateen.lineTo(0.004, 0.022); lateen.lineTo(0, 0);
  m.put(O.sail, shapes.extrude(lateen, { depth: 0.0003, bevelEnabled: false }).translate(-L / 2 + 0.008, 0.013, 0.0006));
  m.put(O.ours, shapes.box(0.012, 0.0028, 0.0003).translate(0.008 - 0.006, 0.004 + 0.048 + 0.0025, 0));
  m.into(kit, x, y, z, turn);
}

/** The compass rose lying on the sea: a ring of brass, a star of eight points (the four long ones gilt and dark by
 *  halves, ridged), N toward the chart's north; its letters on small plates. `north`: the way north lies on the table
 *  (rad about y from +x). */
export function compassRose(t: Node, kit: Kit, M: Mats, O: ModelMats, x: number, y: number, z: number, north: number): void {
  const R = 0.046;
  kit.add(M.brass, shapes.torus(R, 0.0016, 6, 48).rotateX(Math.PI / 2).translate(x, y + 0.0012, z));
  kit.add(M.brass, shapes.torus(R * 0.82, 0.0008, 5, 40).rotateX(Math.PI / 2).translate(x, y + 0.001, z));
  kit.add(M.paper, shapes.cylinder(R * 0.99, R * 0.99, 0.0012, 48).translate(x, y + 0.0004, z));
  for (let k = 0; k < 16; k++) {
    const a = north + (k / 16) * Math.PI * 2, long = k % 4 === 0, mid = k % 2 === 0;
    const len = long ? R * 1.02 : mid ? R * 0.68 : R * 0.42, wide = long ? R * 0.13 : mid ? R * 0.1 : R * 0.06;
    // (each point in two halves, gilt one side and dark the other, raised to a ridge down its middle)
    for (const side of [-1, 1]) {
      const half = new Outline();
      half.moveTo(0, 0); half.lineTo(len, 0); half.lineTo(len * 0.18, side * wide); half.lineTo(0, 0);
      const geo = shapes.extrude(half, { depth: long ? 0.0026 : 0.0018, bevelEnabled: false }).rotateX(-Math.PI / 2)
        .rotateY(a).translate(x, y + 0.001 + (long ? 0.0004 : 0), z);
      kit.add(side > 0 ? O.gilt : (long ? O.theirs : M.timber), geo);
    }
  }
  kit.add(O.gilt, shapes.sphere(0.0035, 12, 8).scale(1, 0.6, 1).translate(x, y + 0.004, z));
  ['N', 'E', 'S', 'W'].forEach((letter, k) => {
    const a = north - (k * Math.PI) / 2, plate = writing(M, 96, 96, 0.014, 0.014);
    plate.write((cx, w, h) => {
      cx.fillStyle = '#e8d8b0'; cx.fillRect(0, 0, w, h);
      cx.fillStyle = '#3a220e'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.font = `700 ${Math.round(h * 0.8)}px ${DISPLAY}`; cx.fillText(letter, w / 2, h * 0.55);
    });
    // (each letter upright as the chart reads it: its top toward north)
    plate.mesh.rotation.set(-Math.PI / 2, 0, north - Math.PI / 2);
    plate.mesh.position.set(x + Math.cos(a) * R * 1.22, y + 0.0012, z - Math.sin(a) * R * 1.22);
    t.add(plate.mesh);
  });
}
