// The Ornate Dagger (data/decor.ts): a gilt-hilted dagger standing point down in a block of dark stone on a walnut
// plinth, as a blade is shown that was drawn from one: a double-edged blade with a raised fuller and bevelled edges, a
// curved gold crossguard ending in balls, a wire-wrapped grip, a garnet pommel in a gold setting on top.
// (it lay on a green velvet board slanting back on a stand, a slope like the brooch's easel and the boxes' raised lids,
// that read alike from the room, "both like a laptop", from Victor's review of #1076: upright, it's a cross)
import { Node, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, setStone, slab } from '../decorKit';
import type { Mats } from '../rooms';

/** the plinth and the stone block on it: breadth, depth, height (m) */
const PLINTH = { w: 0.13, d: 0.1, high: 0.016 };
const BLOCK = { w: 0.105, d: 0.078, high: 0.046 };
/** the dagger's scale, and how much of its blade is in the stone (in its own frame, from the point: m) */
const SCALE = 0.9;
const SUNK = 0.06;

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (the plinth: walnut with a brass plate at its front; the block of slate on it, a dark slot where the blade goes in)
  slab(g, PLINTH.w, PLINTH.high, PLINTH.d, [0, 0, 0], F.walnut);
  part(g, shapes.box(0.05, 0.008, 0.0015), F.brass, [0, PLINTH.high / 2, PLINTH.d / 2 + 0.0007]);
  slab(g, BLOCK.w, BLOCK.high, BLOCK.d, [0, PLINTH.high, 0], F.slate);
  const blockTop = PLINTH.high + BLOCK.high;
  for (const y of [.003, .014, blockTop - .01]) {
    const base = y < PLINTH.high;
    slab(g, base ? .132 : .107, .0025, base ? .102 : .08, [0, y, 0], F.gold);
  }
  slab(g, .094, .004, .068, [0, blockTop, 0], F.ebony);
  for (const s of [-1, 1]) {
    part(g, shapes.box(.013, .013, .003), F.gold, [s * .036, .037, .039], [0, 0, Math.PI / 4]);
  }
  setStone(g, .011, new Vec3(0, .037, .04), new Vec3(0, 0, 1), F.garnet, F.gold);
  // (the dagger in its own frame, its blade along +x and its face up, turned point down with its face to the room:
  // laid as it lay on the board, then stood)
  const stood = new Node();
  stood.rotation.z = -Math.PI / 2 + .14;
  stood.scale.setScalar(SCALE);
  g.add(stood);
  const faced = new Node();
  faced.rotation.x = Math.PI / 2;
  stood.add(faced);
  const knife = new Node();
  knife.position.set(0, -0.0065, 0);
  faced.add(knife);
  const blade = 0.17;
  const bladeX = 0.02;
  // (the blade: double-edged, tapering from the ricasso to its point, its edges ground down to a bevel either side of a
  // raised spine, a dark fuller down its middle; one outline extruded, its bevels its edges: a box and a cone read flat)
  const outline = new shapes.Outline([new Vec2(0, -0.0116), new Vec2(blade * 0.55, -0.0104), new Vec2(blade, -0.0061),
    new Vec2(blade + 0.028, 0), new Vec2(blade, 0.0061), new Vec2(blade * 0.55, 0.0104), new Vec2(0, 0.0116)]);
  const steel = shapes.extrude(outline, { depth: 0.0012, bevelEnabled: true, bevelThickness: 0.0011, bevelSize: 0.0034,
    bevelSegments: 2, curveSegments: 1 }).rotateX(Math.PI / 2);
  part(knife, steel, F.steel, [bladeX, 0.0058, 0]);
  part(knife, shapes.box(blade * 0.72, 0.0008, 0.0034), F.ebony, [bladeX + blade * 0.36 + 0.004, 0.0073, 0]);
  // (an etched vine of gold along the blade's forte, either side of the fuller)
  for (let k = 0; k < 9; k++) {
    for (const side of [-1, 1]) {
      part(knife, shapes.sphere(0.0011, 5, 4), F.gold, [bladeX + 0.008 + k * 0.006, 0.007, side * (0.0058 + (k % 2) * 0.0016)]);
    }
  }
  // (the guard: a curved bar with a ball at each end, a gilt langet down the blade)
  part(knife, shapes.box(0.012, 0.0095, 0.084), F.gold, [bladeX - 0.006, 0.006, 0]);
  for (const s of [-1, 1]) part(knife, shapes.box(0.012, 0.0095, 0.03), F.gold, [bladeX - 0.01, 0.006, s * 0.034], [0, s * 0.35, 0]);
  for (const s of [-1, 1]) part(knife, shapes.sphere(0.0085, 10, 8), F.gold, [bladeX - 0.008, 0.006, s * 0.042]);
  part(knife, shapes.box(0.03, 0.004, 0.012), F.gold, [bladeX + 0.014, 0.0045, 0]);
  // (the grip: a rod wrapped in gold wire, with a swell, ring-bound; the pommel with the garnet)
  part(knife, shapes.cylinder(0.0085, 0.0085, 0.07, 12).rotateZ(Math.PI / 2), F.leather, [-0.022, 0.0065, 0]);
  for (let k = 0; k < 12; k++) {
    part(knife, shapes.torus(0.0088, 0.0012, 5, 12).rotateY(Math.PI / 2), F.gold, [-0.052 + k * 0.0055, 0.0065, 0]);
  }
  // The two front stones face the viewer in the small inventory portrait.
  for (const x of [-.064, .013]) {
    setStone(knife, .0105, new Vec3(x, .018, 0), new Vec3(0, 1, 0), F.garnet, F.gold);
  }
  for (const s of [-1, 1]) {
    part(knife, shapes.box(.037, .005, .004), F.gold, [.035, .011, s * .007], [0, s * .35, 0]);
  }
  part(knife, shapes.sphere(0.014, 12, 8).scale(1.2, 1, 1), F.gold, [-0.064, 0.0065, 0]);
  setStone(knife, 0.0085, new Vec3(-0.0775, 0.0065, 0), new Vec3(-1, 0, 0), F.garnet, F.gold);
  const point = bladeX + blade + 0.028;
  const exposed = (point - SUNK) * SCALE;
  stood.position.set(-Math.cos(stood.rotation.z) * exposed, blockTop - Math.sin(stood.rotation.z) * exposed, 0);
}
