// A false stone in the lintel of the library fire. Coordinates in this frame
// run across the hearth, up from the floor and out from the east wall.
import { LitMaterial, Mesh, Node, Vec3 } from '../../engine/api';
import { cylinder, torus, octahedron, box as block } from '../../engine/api/shapes';
import { mergeGeometries } from '../../engine/api/geometry';
import { box, keepApart, type Mats } from '../rooms';

export const LOCK = new Vec3(-0.63, 1.175, 0.858);
export const RELIC = new Vec3(-0.29, 1.176, 0.725);
export interface HearthKey {
  frame: Node; slab: Mesh; latch: Node; plain: Mesh;
}

export function hearthKey(g: Node, at: Vec3, m: Mats): HearthKey {
  const frame = new Node();
  frame.name = 'library mantel';
  frame.position.copy(at);
  frame.rotation.y = -Math.PI / 2;
  g.add(frame);
  // Back, reveal and shelf sit just forward of the chimney breast (0.634 m).
  // (its back a little short of the two shelves' faces, or it lay in one plane with each)
  box(frame, 1.97, 0.33, 0.014, 0, 1.01, 0.645, m.dark);
  for (const y of [1.005, 1.304]) box(frame, 1.98, 0.041, 0.202, 0, y, 0.746, m.hearthStone);
  for (const x of [-0.974, 0.974, -0.525, -0.055, 0.405]) {
    box(frame, 0.028, 0.255, 0.136, x, 1.047, 0.72, m.stone, false);
  }
  // Recessed lining. The brass ribs, fan corners and dial are all fixed to
  // the vault, so its empty setting remains when the key lifts away.
  const lining = new LitMaterial({ color: 0x142444, emissive: 0x060e21, roughness: 0.94 });
  const enamel = new LitMaterial({ color: 0x126680, metalness: 0.46, roughness: 0.32, emissive: 0x062434 });
  const braid = new LitMaterial({ color: 0x395179, metalness: 0.35, roughness: 0.65, emissive: 0x111c32 });
  box(frame, 0.436, 0.247, 0.007, RELIC.x, 1.051, 0.658, lining);
  const dial = new Node();
  dial.position.set(RELIC.x - 0.083, RELIC.y, 0.663);
  frame.add(dial);
  for (const r of [0.064, 0.082, 0.086]) dial.add(new Mesh(torus(r, 0.0011, 5, 56), braid));
  for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16, large = i % 4 === 0;
    const ray = new Mesh(octahedron(1).scale(large ? 0.013 : 0.006, large ? 0.003 : 0.0015, 0.0018), large ? m.brass : braid);
    ray.position.set(Math.cos(a) * 0.073, Math.sin(a) * 0.073, 0.001);
    ray.rotation.z = a;
    dial.add(ray);
  }
  for (const side of [-1, 1]) {
    // Fluted iron reveals with beaded inner and outer lips.
    for (const z of [0.674, 0.748, 0.777]) {
      box(frame, 0.009, 0.24, 0.007, RELIC.x + side * 0.216, 1.055, z, m.brass);
      box(frame, 0.423, 0.009, 0.007, RELIC.x, 1.171 + side * 0.118, z, m.brass);
    }
    for (let i = -3; i <= 3; i++) {
      box(frame, 0.012, 0.016, 0.081, RELIC.x + side * 0.217, 1.167 + i * 0.03, 0.714, m.iron);
    }
    for (let i = -4; i <= 4; i++) {
      const gem = new Mesh(octahedron(1).scale(0.006, 0.0035, 0.002), i % 2 ? m.brass : enamel);
      gem.position.set(RELIC.x + i * 0.029, 1.175 + side * 0.098, 0.666);
      frame.add(gem);
    }
    for (const inset of [0, 0.007]) {
      box(frame, 0.403 - inset * 2, 0.0024, 0.002, RELIC.x, 1.174 + side * (0.102 - inset), 0.664, m.brass);
      box(frame, 0.0025, 0.203 - inset * 2, 0.002, RELIC.x + side * (0.201 - inset), 1.074 + inset, 0.664, m.brass);
    }
    for (const sy of [-1, 1]) {
      const corner = new Node();
      corner.position.set(RELIC.x + side * 0.19, 1.175 + sy * 0.09, 0.666);
      corner.rotation.z = Math.atan2(-sy, -side);
      frame.add(corner);
      for (const a of [-0.61, 0, 0.61]) {
        const leaf = new Mesh(octahedron(1).scale(a ? 0.028 : 0.021, 0.005, 0.0025), m.brass);
        leaf.position.set(0.023 * Math.cos(a), 0.023 * Math.sin(a), 0);
        leaf.rotation.z = a;
        corner.add(leaf);
      }
      corner.add(new Mesh(torus(0.009, 0.002, 6, 12), m.brass));
      corner.add(new Mesh(octahedron(0.009), enamel));
    }
  }
  // Two brass hooks in the recess, under the neck and the ward.
  for (const x of [-0.32, -0.233]) {
    box(frame, 0.008, 0.008, 0.11, x, 1.157, 0.70, m.brass);
    box(frame, 0.008, 0.014, 0.009, x, 1.157, 0.751, m.brass);
    const pin = new Mesh(octahedron(0.006), enamel);
    pin.position.set(x, 1.167, 0.755);
    frame.add(pin);
  }
  for (const [x, width] of [[-0.755, 0.45], [0.175, 0.45], [0.694, 0.57]]) {
    box(frame, width, 0.25, 0.06, x, 1.05, 0.815, m.stone, false);
  }
  const slab = box(frame, 0.456, 0.25, 0.058, RELIC.x, 1.05, 0.816, m.stone, false);
  slab.name = 'sliding firestone';
  slab.castShadow = false;
  keepApart(slab);
  const latch = new Node();
  latch.position.copy(LOCK);
  frame.add(latch);
  const escutcheon = new Mesh(cylinder(0.039, 0.044, 0.015, 8).rotateX(Math.PI / 2), m.iron);
  escutcheon.position.z = -0.006;
  latch.add(escutcheon);
  latch.add(new Mesh(torus(0.033, 0.002, 5, 20), m.brass));
  const rim = new Mesh(torus(0.045, 0.003, 6, 32), m.brass);
  rim.position.copy(LOCK);
  frame.add(rim);
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    const petal = new Mesh(octahedron(1).scale(0.013, 0.006, 0.003), m.brass);
    petal.position.copy(LOCK).add(new Vec3(0.055 * Math.cos(angle), 0.055 * Math.sin(angle), -0.011));
    petal.rotation.z = angle;
    frame.add(petal);
    if (i !== 6) {
      const pin = new Mesh(octahedron(0.0035), i === 2 ? enamel : m.brass);
      pin.position.set(0.024 * Math.cos(angle), 0.024 * Math.sin(angle), 0.002);
      latch.add(pin);
    }
  }
  const hole = new Mesh(cylinder(0.009, 0.009, 0.004, 12).rotateX(Math.PI / 2), m.dark);
  hole.position.z = 0.003;
  latch.add(hole);
  box(latch, 0.009, 0.024, 0.004, 0, -0.023, 0.003, m.dark);
  keepApart(latch);
  // One plain iron bow at the origin. The last 37 mm disappear into the slot.
  const plain = new Mesh(mergeGeometries([
    torus(0.021, 0.004, 6, 20),
    cylinder(0.0048, 0.0048, 0.11, 10).rotateZ(-Math.PI / 2).translate(0.073, 0, 0),
    block(0.022, 0.017, 0.006).translate(0.111, -0.01, 0),
  ].map(geo => geo.toNonIndexed())), m.pewter);
  plain.name = 'plain hearth key';
  plain.visible = false;
  frame.add(plain);
  keepApart(plain);
  return { frame, plain, slab, latch };
}
