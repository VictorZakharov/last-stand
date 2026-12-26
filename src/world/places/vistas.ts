// What the watchtowers look out on (data/vistas.ts): a windmill turning over its strips of field, a lake with a jetty and
// old stones on its island, a keep fallen in on its hill, and a run of broken arches with a beacon burning past them;
// and round it all a line of low hills. Seen from some forty metres off and never walked to, so each is a few hundred
// faces in the houses' one grain (world/houseKit.ts), merged with the village's still parts, and stands round nothing.
import { Attribute, Color, Geometry, Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { VISTAS, type Vista } from '../../data/vistas';
import { TOWERS } from '../../data/watchtowers';
import { mulberry } from '../../util';
import { Blocks, shaded, type HouseMats } from '../houseKit';
import type { PlaceKit } from '../placeKit';

const OAK = 0x6b4d31, STONE = 0x948b7b, STONE_DARK = 0x77705f, GRASS = 0x66793a, THATCH = 0xb2935a, EARTH = 0x6a4c33;
const CROPS = [0xc2a14c, 0x73853d, 0x7c5a3b, 0xa9a24e, 0x5f7a3a];
/** the hills: how far from the village's middle (m), and how many faces round */
const HILLS = { near: 114, far: 144, sides: 72 };
/** how far over the meadow the lake's water stands (m) */
const LAKE_UP = 0.75;
/** the mill's sails: how fast they turn (rad/s) */
const TURNS = 0.42;

type Build = (b: Blocks, H: HouseMats, rng: () => number, kit: PlaceKit) => void;

/** A mound `r` round and `high`, its foot sunk under the grass. */
function mound(b: Blocks, H: HouseMats, r: number, high: number, tone = GRASS): void {
  const hill = b.mesh(shapes.sphere(1, 64, 20, 0, Math.PI * 2, 0, Math.PI / 2).scale(r, high, r), H.dressed, (x, y, z, into) => into.set(tone)
    .multiplyScalar(0.62 + 0.2 * Math.sin(x * 2.3 + z) * Math.sin(z * 2.9 - x * 0.7) + 0.16 * Math.sin(x * 7.1 + 2) * Math.sin(z * 6.3) + 0.2 * y / high));
  hill.position.y = -0.1;
  hill.castShadow = false;
}

/** A round wall of stone, `r` out and `high`, broken off along its top where `broken` says how much of it is left. */
function roundWall(b: Blocks, H: HouseMats, r: number, high: number, broken: (turn: number) => number, rng: () => number): void {
  const sides = 20, course = 0.62;
  for (let k = 0; k < sides; k++) {
    const turn = (k + 0.5) / sides * Math.PI * 2, tall = high * broken(turn), wide = 2 * r * Math.sin(Math.PI / sides) + 0.04;
    for (let y = 0; y < tall; y += course) {
      const stone = b.box(wide, course - 0.05, 0.55 + rng() * 0.12, Math.sin(turn) * r, y, Math.cos(turn) * r, H.dressed, [STONE, STONE_DARK, 0xa2998a][Math.floor(rng() * 3)]);
      stone.rotation.y = turn;
    }
  }
}

const mill: Build = (b, H, rng, kit) => {
  // (its strips of field, each ploughed or sown in rows, running toward the tower)
  for (let k = 0; k < 6; k++) {
    const x = -17.5 + k * 7, tone = CROPS[k % CROPS.length], strip = b.at(x, 0, 4 + (k % 2) * 2);
    for (let row = 0; row < 8; row++) strip.trim(0.62, 0.16 + (tone === EARTH ? 0 : 0.14 * rng()), 22, -2.8 + row * 0.8, 0, 0, H.dressed, new Color(tone).multiplyScalar(0.85 + rng() * 0.25).getHex());
  }
  mound(b, H, 11, 1.7);
  const at = b.at(0, 1.4, 0);
  at.mesh(shapes.cylinder(1.75, 2.7, 7.4, 16), H.dressed, shaded(0xd9cdb2, -3.7, 0, 0.25)).position.y = 3.7;
  at.mesh(shapes.cylinder(2.78, 2.9, 0.9, 16), H.dressed, STONE).position.y = 0.45;
  at.mesh(shapes.cylinder(0.25, 2.15, 2.0, 16), H.dressed, THATCH).position.y = 8.35;
  at.trim(0.95, 1.9, 0.3, 0, 0.1, 2.55, H.dressed, 0x4c3320);
  for (const [y, z] of [[3.0, 2.3], [5.4, 1.98]]) at.trim(0.6, 0.8, 0.2, 0, y, z, H.pane);
  const sails = new Node(), s = new Blocks(sails);
  sails.position.set(0, 7.9, 2.75);
  sails.userData.noMerge = true;
  at.g.add(sails);
  s.mesh(shapes.cylinder(0.2, 0.2, 1.1, 8).rotateX(Math.PI / 2), H.dressed, OAK).position.z = -0.4;
  for (let k = 0; k < 4; k++) {
    const arm = new Node(), a = new Blocks(arm);
    arm.rotation.z = k * Math.PI / 2 + 0.4;
    sails.add(arm);
    a.box(0.15, 5.6, 0.12, 0, 0.1, 0, H.dressed, OAK);
    a.box(0.95, 4.2, 0.03, 0.55, 1.35, -0.03, H.dressed, 0xe8dcc2);
    for (let bar = 0; bar < 8; bar++) a.trim(1.1, 0.06, 0.06, 0.52, 1.35 + bar * 0.59, 0.02, H.dressed, OAK);
    a.trim(0.06, 4.2, 0.06, 1.03, 1.35, 0.02, H.dressed, OAK);
  }
  kit.updaters.push((dt) => { sails.rotation.z -= dt * TURNS; });
  for (const [x, z] of [[7.5, 5], [9.6, 3.2], [-8, 6]]) {
    b.mesh(shapes.cylinder(0.9, 1.15, 1.3, 12), H.dressed, THATCH).position.set(x, 0.65, z);
    b.mesh(shapes.cone(1.3, 1.2, 12), H.dressed, 0xc4a56a).position.set(x, 1.9, z);
  }
};

const lake: Build = (land, H, rng) => {
  // (its water stands over the meadow's blades, which grow under all that's out here, in a low bank of earth)
  const b = land.at(0, LAKE_UP, 0);
  // (its shore's outline wandering, one low bank of sand round it)
  const shore = (grow: number, y: number, tone: number, metal: boolean): void => {
    const n = 44, at: number[] = [], uv: number[] = [], out = (k: number): [number, number] => {
      const a = (k % n) / n * Math.PI * 2, r = 1 + Math.sin(a * 3 + 1) * 0.09 + Math.sin(a * 5) * 0.05;
      return [Math.sin(a) * (24 * r + grow), Math.cos(a) * (13 * r + grow)];
    };
    for (let k = 0; k < n; k++) {
      const [x0, z0] = out(k), [x1, z1] = out(k + 1);
      at.push(0, y, 0, x0, y, z0, x1, y, z1);
      uv.push(0, 0, x0 / 3, z0 / 3, x1 / 3, z1 / 3);
      if (metal) continue;
      // (the bank's own slope, down into the grass)
      const down = -LAKE_UP - 0.1, wide = 1.12;
      at.push(x0, y, z0, x0 * wide, down, z0 * wide, x1, y, z1, x1, y, z1, x0 * wide, down, z0 * wide, x1 * wide, down, z1 * wide);
      uv.push(0, 0, 0, 1, 1, 0, 1, 0, 0, 1, 1, 1);
    }
    const g = new Geometry();
    g.setAttribute('position', new Attribute(new Float32Array(at), 3));
    g.setAttribute('uv', new Attribute(new Float32Array(uv), 2));
    g.computeVertexNormals();
    b.mesh(g, metal ? H.metal : H.dressed, tone).castShadow = false;
  };
  shore(1.3, 0.04, 0xa38c62, false);
  shore(0, 0.09, 0x4f7f97, true);
  // (the island, its ring of old stones, and a pine)
  const isle = b.at(-3, 0, -2.5);
  mound(isle, H, 5.4, 1.3);
  for (let k = 0; k < 7; k++) {
    const a = k / 7 * Math.PI * 2, stone = isle.box(0.85, 2.3 + rng() * 1.1, 0.5, Math.sin(a) * 2.9, 0.7, Math.cos(a) * 2.9, H.dressed, STONE);
    stone.rotation.set((rng() - 0.5) * 0.16, a, (rng() - 0.5) * 0.16);
  }
  // (a jetty from the near shore with a boat tied up)
  const jetty = b.at(9, 0, 11.5, 0.3);
  for (let k = 0; k < 12; k++) jetty.box(1.5, 0.1, 0.46, 0, 0.55, 3 - k * 0.52, H.dressed, k % 2 ? 0x94724c : 0x86663f);
  for (const s of [-1, 1]) for (const z of [2.6, 0, -2.6]) jetty.box(0.16, 1.2, 0.16, s * 0.75, -0.2, z, H.dressed, OAK);
  const boat = jetty.at(2.1, 0.05, -1.5, 0.15);
  boat.mesh(shapes.sphere(1, 14, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(0.75, 0.5, 2), H.dressed, 0x7a3b2c).position.y = 0.5;
  boat.trim(1.1, 0.06, 0.3, 0, 0.42, 0.2, H.dressed, BOAT_SEAT);
  for (let k = 0; k < 46; k++) {
    const a = 0.4 + rng() * 5.6, x = Math.sin(a) * 23.6, z = Math.cos(a) * 12.8;
    b.trim(0.07, 0.9 + rng() * 0.9, 0.07, x + rng() * 1.4, 0, z + rng() * 1.2, H.dressed, k % 4 ? 0x6f8440 : 0x6b4a2a);
  }
};
const BOAT_SEAT = 0xb08a5c;

const keep: Build = (b, H, rng) => {
  mound(b, H, 17, 4.2);
  const at = b.at(0, 3.7, 0);
  roundWall(at, H, 3.6, 10.5, (turn) => 0.5 + 0.5 * Math.max(0, Math.cos(turn - 2.2)) + rng() * 0.05, rng);
  roundWall(at.at(9.4, -1.6, 1.5), H, 2.2, 6, (turn) => 0.32 + 0.45 * Math.max(0, Math.sin(turn)) + rng() * 0.08, rng);
  // (what's left of its curtain wall, a gate's arch in it, and the stones fallen down the hill)
  for (let k = 0; k < 7; k++) {
    if (k === 3) continue;
    at.box(1.0, 2.2 + rng() * 2.2, 0.7, 3.4 + k * 0.92, -1.2, 2.2, H.dressed, [STONE, STONE_DARK][k % 2]);
  }
  at.box(2.9, 0.6, 0.75, 6.1, 2.1, 2.2, H.dressed, STONE);
  for (let k = 0; k < 20; k++) {
    const a = rng() * 6.28, r = 4 + rng() * 8, stone = b.box(0.5 + rng() * 0.8, 0.45, 0.6, Math.sin(a) * r, 4.1 * Math.sqrt(Math.max(0, 1 - (r / 17) ** 2)) - 0.25, Math.cos(a) * r, H.dressed, STONE_DARK);
    stone.rotation.set(rng() * 0.6, rng() * 6, rng() * 0.6);
  }
};

const arches: Build = (b, H, rng) => {
  const span = 6, high = 8.2;
  for (let k = -4; k <= 4; k++) {
    const x = k * span, whole = k !== 1 && k !== 2;
    b.box(1.5, whole ? high : 3.2 + rng() * 2.4, 1.7, x, 0, 0, H.dressed, shaded(STONE, -4, 1, 0.3));
    b.trim(1.8, 0.35, 2.0, x, whole ? 4.7 : 2.4, 0, H.dressed, STONE_DARK);
    if (!whole || k === 0 || k === 4) continue;
    // (the arch to the next: its stones round a half circle, and the wall over them)
    for (let s = 0; s < 9; s++) {
      const a = (s + 0.5) / 9 * Math.PI, stone = b.box(0.9, 0.7, 1.6, 0, 0, 0, H.dressed, s % 2 ? STONE : 0xa2998a);
      stone.position.set(x + span / 2 - Math.cos(a) * 2.45, high - 2.7 + Math.sin(a) * 2.45, 0);
      stone.rotation.z = Math.PI / 2 - a;
    }
    b.box(span, 1.3, 1.6, x + span / 2, high, 0, H.dressed, STONE);
    b.trim(span, 0.3, 1.95, x + span / 2, high + 1.3, 0, H.dressed, 0xa89f8e);
  }
  for (let k = 0; k < 12; k++) {
    const stone = b.box(0.8 + rng(), 0.6, 0.9, 5 + rng() * 9, 0, (rng() - 0.5) * 7, H.dressed, STONE_DARK);
    stone.rotation.set(rng() * 0.5, rng() * 6, rng() * 0.5);
  }
  // (the beacon on its rise past them, its basket of coals lit at every hour)
  const hill = b.at(8.5, 0, -20);
  mound(hill, H, 12, 5);
  roundWall(hill.at(0, 4.5, 0), H, 1.6, 6.2, () => 1, rng);
  hill.mesh(shapes.cylinder(1.5, 0.9, 1.1, 10), H.dressed, 0x35322f).position.y = 11.2;
  const coals = hill.mesh(shapes.icosahedron(1.15, 1), H.pane);
  coals.position.y = 12.1;
  coals.scale.set(1.15, 1.5, 1.15);
  coals.castShadow = false;
};

const BUILDS: Record<Vista, Build> = { arches, keep, lake, mill };

/** The hills round the horizon as one strip: a near line of wooded ones before a further, higher line. */
function hills(H: HouseMats, scene: Node): void {
  const at: number[] = [], normals: number[] = [], uv: number[] = [], colours: number[] = [], tone = new Color();
  const rows: [r: number, high: (a: number) => number, foot: number, head: number][] = [
    [HILLS.far, (a) => 17 + 7 * Math.sin(a * 3 + 0.8) + 4 * Math.sin(a * 7 + 2) + 1.5 * Math.sin(a * 17), 0x56683a, 0x6d7f52],
    [HILLS.near, (a) => 7 + 3.5 * Math.sin(a * 4 + 3) + 2 * Math.sin(a * 9) + 0.9 * Math.sin(a * 23), 0x4d6231, 0x5d7539],
  ];
  for (const [r, high, foot, head] of rows) for (let k = 0; k < HILLS.sides; k++) {
    const [a0, a1] = [k, k + 1].map((n) => (n / HILLS.sides) * Math.PI * 2);
    const corner = (a: number, up: number): [Vec3, number] => [new Vec3(Math.sin(a) * (r + up * 12), up ? high(a) : -0.5, Math.cos(a) * (r + up * 12)), up ? head : foot];
    for (const [a, up] of [[a0, 0], [a0, 1], [a1, 1], [a0, 0], [a1, 1], [a1, 0]]) {
      const [p, colour] = corner(a, up);
      at.push(p.x, p.y, p.z);
      const n = new Vec3(-Math.sin(a), 1.1, -Math.cos(a)).normalize();
      normals.push(n.x, n.y, n.z);
      uv.push(a * r / 6, p.y / 6);
      tone.set(colour).toArray(colours, colours.length);
    }
  }
  const g = new Geometry();
  g.setAttribute('position', new Attribute(new Float32Array(at), 3));
  g.setAttribute('normal', new Attribute(new Float32Array(normals), 3));
  g.setAttribute('uv', new Attribute(new Float32Array(uv), 2));
  g.setAttribute('color', new Attribute(new Float32Array(colours), 3));
  const mesh = new Blocks(scene).mesh(g, H.dressed);
  mesh.name = 'hills';
  mesh.castShadow = false;
}

export function build(kit: PlaceKit): void {
  const H = kit.M.house;
  hills(H, kit.scene);
  TOWERS.forEach((tower, k) => {
    const { what, out } = VISTAS[tower.id], node = new Node();
    node.name = `vista ${what}`;
    node.position.set(tower.x - Math.sin(tower.turn) * out, 0, tower.z - Math.cos(tower.turn) * out);
    node.rotation.y = tower.turn;
    kit.scene.add(node);
    BUILDS[what](new Blocks(node), H, mulberry(1300 + k * 9), kit);
  });
}
