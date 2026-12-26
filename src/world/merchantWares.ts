// Odo's Wares filled as a busy merchant's shop is (from play: "let's add more items/products around Odo's shop. Some
// higher quality items. Different texture for table vs floor"): world/houses/merchant.ts builds the room and Odo's counter; this
// dresses its walls and corners with goods, and lays out two showpieces of finer make where they're seen at a glance.
// Everything here stands still, so it's merged into a few meshes by material (`mergeChildren`: dozens of pieces, a
// handful of draws), on the room's materials and a few of its own, all shown with the room and so warmed with it. No
// light is added (the room keeps its ten): the hanging lanterns' panes glow by themselves.
import {
  Color, Geometry, LitMaterial, Material, Mesh, Node, Vec2, Vec3,
} from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { HOUSES } from '../data/houses';
import { box, drum, onWall, piece as solidPiece, type Mats } from './rooms';
import { standing } from './solids';
import {
  armour, bowOnPegs, clothBolt, clothOf, crossedSwords, hangRecord, lanternBody, quiver, restRecord, sack, settle,
  shieldOnPegs, swordOnPegs, type ArmsMats, type ShieldLook,
} from './shopArms';
import type { WeaponMaterials } from '../entities/models/weapons';
import { lathe } from '../entities/models/shapes';
import { potionLabel } from './shopShelves';
import type { Obstacle } from '../types';
import { coinGeometry } from '../entities/models/coin';
import { mail, pbrMaterialMaps } from '../core/textures';
import { mulberry } from '../util';

const V = (x: number, y: number, z: number) => new Vec3(x, y, z);

/** a mesh of `geo` in `m` at `at` in `g`, turned `turn` (Euler, rad), casting a shadow if it's big enough to */
function piece(g: Node, geo: Geometry, m: Material, at: Vec3,
  turn: [number, number, number] = [0, 0, 0], cast = false): Mesh {
  const mesh = new Mesh(geo, m);
  mesh.position.copy(at);
  mesh.rotation.set(...turn);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

/** The materials of the goods, the showpieces' finer ones among them. */
interface Goods {
  polished: LitMaterial; gold: LitMaterial; velvet: LitMaterial;
  ruby: LitMaterial; sapphire: LitMaterial; sacking: LitMaterial;
  glass: LitMaterial; pane: LitMaterial; cloths: LitMaterial[];
  potions: LitMaterial[]; paint: LitMaterial[];
  /** a bottle's cork, the red of a scroll's tie and a bottle's wax seal */
  cork: LitMaterial; seal: LitMaterial;
}

function goods(): Goods {
  const stone = (c: number) => new LitMaterial({ color: c, roughness: 0.04, metalness: 0.25, flatShading: true,
    emissive: new Color(c).multiplyScalar(0.12), envMapIntensity: 2.2 });
  return {
    // (the showpieces' metal: a mirror polish and a rich gold, against the shop's dull iron and brass)
    // (polished, but not a mirror: a mirror in the shop's dim room showed only its dark, a black blade)
    // (a satin polish: at 0.2 rough and white, then at 0.3, the showpiece's blade bloomed to a white glare under the
    // lantern over it)
    polished: new LitMaterial({ color: 0xbcc0c8, metalness: 0.75, roughness: 0.45, envMapIntensity: 1.2 }),
    gold: new LitMaterial({ color: 0xf0c050, metalness: 1, roughness: 0.22, envMapIntensity: 1.6 }),
    velvet: new LitMaterial({ color: 0x3a0e2a, roughness: 1 }),
    ruby: stone(0xd0202c), sapphire: stone(0x2050e0),
    sacking: new LitMaterial({ color: 0x9a8058, roughness: 1 }),
    glass: new LitMaterial({ color: 0xdfe8f0, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.25,
      depthWrite: false, envMapIntensity: 2 }),
    pane: new LitMaterial({ color: 0x2a1a0a, roughness: 0.4, emissive: 0xffb050, emissiveIntensity: 0.9 }),
    cloths: [0x7a1a20, 0x1e4a6a, 0x3a6a2a, 0xc8a050, 0x5a2a6a].map(clothOf),
    // (what's in the bottles: deep colours under the glass, glowing a little)
    potions: [0xa01830, 0x1e68b0, 0x2e8a3c, 0xc07a18, 0x6a2aa0].map((c) => new LitMaterial({ color: c, roughness: 0.1,
      emissive: new Color(c).multiplyScalar(0.18), envMapIntensity: 1.5 })),
    cork: new LitMaterial({ color: 0x9a7048, roughness: 0.95 }),
    seal: new LitMaterial({ color: 0x8a1a14, roughness: 0.55 }),
    paint: [0x6a1e16, 0x23304e, 0x2a4a2a, 0x5a4a1a].map((c) => new LitMaterial({ color: c, roughness: 0.75 })),
  };
}

/** A gem cut as a brilliant, `r` across, its table along +y. */
function gem(r: number): Geometry {
  return shapes.lathe([[0, -r * 0.86], [r, -0.02 * r], [r, 0.02 * r], [r * 0.62, r * 0.36], [0, r * 0.36]]
    .map(([x, y]) => new Vec2(x, y)), 8).toNonIndexed();
}

/** a cabochon of `r` set in gold on a face (+z): a low dome in its stone, a gold bezel round it */
function setStone(parent: Node, stone: Material, gold: Material, r: number, at: Vec3): void {
  piece(parent, shapes.sphere(r, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.55), stone, at);
  piece(parent, shapes.torus(r, r * 0.22, 5, 16), gold, at);
}

/** The same jewelled warrior model hangs in the shop and in Odo’s home displays. */
export function showcaseSword(g: Node, W: WeaponMaterials, G: Pick<Goods, 'gold' | 'ruby' | 'sapphire'>,
  x: number, y: number, face: number, size: number): Node {
  const sword = swordOnPegs(g, W, G.gold, x, y, face, size);
  // (its stones, in its own frame: the guard's block's face, the pommel's wheel, each finial's ball)
  setStone(sword, G.ruby, G.gold, 0.008, V(0, 0.112, 0.0172));
  setStone(sword, G.ruby, G.gold, 0.0085, V(0, -0.134, 0.0142));
  for (const sx of [-1, 1]) setStone(sword, G.sapphire, G.gold, 0.0055, V(sx * 0.13, 0.145, 0.0137));
  return sword;
}

/** how big the showpiece is against the warrior's own sword (a hair over a metre from pommel to point), and where its
 *  pegs stand on the board (m) */
const SHOWPIECE = { k: 0.82, pegY: 2.11 };

/**
 * The showpiece behind his desk: a longsword of fine make on a velvet board on the back wall between his shelves, the
 * warrior's own sword as his smith makes it (`swordOnPegs`, shopArms.ts: a tapered, bevelled blade with its fuller
 * cut down it and its point, a crossguard swept to finials, a wire-wound grip, a wheel pommel) in a showpiece's
 * polish and gold, hung point down by its quillons on two brass pegs; a ruby set in its guard and its pommel, a
 * sapphire in each finial, each in a gold bezel on the metal; a gold plaque under it. (A flat bar of a blade with a
 * black slot for a fuller, gold hoops and gems floating off its guard, and a red-glowing ball, from play: "needs a
 * better sword model".)
 */
function showSword(room: Node, g: Node, M: Mats, A: ArmsMats, G: Goods, hz: number): void {
  const z = -hz + 0.03, x = 0;
  box(g, 0.46, 1.24, 0.03, x, 1.2, z, M.timber);
  box(g, 0.4, 1.18, 0.012, x, 1.23, z + 0.02, G.velvet);
  const face = z + 0.026;
  const W: WeaponMaterials = { ...A.weapon, steel: G.polished, blade: G.polished, engraved: G.gold, brass: G.gold, leather: G.gold,
    leatherDark: M.leather };
  const sword = showcaseSword(g, W, G, x, SHOWPIECE.pegY, face, SHOWPIECE.k);
  restRecord(room, sword, 'the showpiece sword on its pegs', [G.gold]);
  // (a gold plaque under it, and gold tacks at the board's corners)
  box(g, 0.2, 0.05, 0.008, x, 1.27, face + 0.002, G.gold);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) piece(g, shapes.sphere(0.008, 8, 6), G.gold, V(x + sx * 0.19, 1.82 + sy * 0.57, face));
}

/** The showpiece at his counter's end: a gold circlet set with gems, on a velvet cushion on a turned stand. */
function showCirclet(g: Node, M: Mats, G: Goods, at: Vec3): void {
  drum(g, 0.07, 0.08, 0.02, at.x, at.y, at.z, M.timber, 16);
  drum(g, 0.03, 0.045, 0.09, at.x, at.y + 0.02, at.z, M.timber, 12);
  drum(g, 0.08, 0.06, 0.02, at.x, at.y + 0.11, at.z, M.timber, 16);
  piece(g, shapes.sphere(0.075, 18, 10).scale(1, 0.32, 1), G.velvet, V(at.x, at.y + 0.135, at.z));
  const top = at.y + 0.17;
  piece(g, shapes.torus(0.06, 0.006, 8, 36).rotateX(Math.PI / 2), G.gold, V(at.x, top, at.z), [0.18, 0, 0], true);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2, tall = k % 2 ? 0.024 : 0.04;
    const p = V(at.x + Math.sin(a) * 0.06, top + tall / 2 + Math.cos(a) * 0.01, at.z + Math.cos(a) * 0.06);
    piece(g, shapes.cone(0.007, tall, 5), G.gold, p, [0.18, a, 0]);
    if (k % 2 === 0) piece(g, gem(0.007), k % 4 ? G.sapphire : G.ruby, p.clone().add(V(0, -tall / 2 + 0.004, 0)).addScaledVector(V(Math.sin(a), 0, Math.cos(a)), 0.006), [Math.PI / 2, a, 0]);
  }
}

/** The west wall's display between the weapon rack and the corner, on a frame of its own on that wall (so it's cut
 *  away with it; its x runs along the wall, the room's z turned over): two swords crossed behind a round shield, a
 *  quiver of arrows on its strap, and the bow hung level on two pegs (shopArms.ts). */
function bowWall(g: Node, M: Mats, A: ArmsMats): void {
  const west = onWall(g, 'merchant', 'west');
  west.name = 'bow wall';
  const shield: ShieldLook = { r: 0.3, paint: 'quarters', colours: [0x23304e, 0xb89a5a], brassBoss: true };
  const quivered = quiver(west, A, M, -2.3, 2.02), bow = bowOnPegs(west, A, M, -2.4, 2.5);
  const things: [Node, string][] = [
    [crossedSwords(west, A, -1.3, 1.95, shield), 'the crossed swords and their shield'],
    [quivered, 'the quiver'],
    [bow, 'the bow on its pegs'],
  ];
  for (const [thing, name] of things) hangRecord(g, HOUSES.merchant.half, thing, name, 'west');
  restRecord(g, quivered.getObjectByName('quiver strap')!, 'the quiver\'s strap on its peg', [M.oak]);
  restRecord(g, bow.getObjectByName('resting bow')!, 'the bow on its pegs', [M.oak]);
  settle(west);
}

/** Shields hung on the front wall, either side of the door between it and the windows and one past the east window,
 *  each painted planks under an iron rim and a boss, resting on two pegs (shopArms.ts). In the front wall's own group (`front`, its frame:
 *  x along the wall from the room's east, +z into the room), so they're cut away with it: hung in the room's, they
 *  floated over the floor where the camera cut the wall away, and two stood over a window. The two by the door hang over
 *  the scroll cabinet's top (1.63 m, `scrollRack`), level with each other: at 1.7 m the east one's foot was behind it
 *  from the day the cabinet came to stand there (#1378). */
function doorShields(g: Node, front: Node, M: Mats, A: ArmsMats): void {
  const hung = new Node();
  hung.name = 'door shields';
  front.add(hung);
  const looks: [number, number, ShieldLook][] = [
    [-1.35, 2.05, { r: 0.3, paint: 'halves', colours: [0x6a1e16, 0xd8c8a0] }],
    [1.35, 2.05, { r: 0.3, paint: 'stripes', colours: [0x5a4a1a, 0x22261e], brassBoss: true }],
    [-3.65, 1.6, { r: 0.26, paint: 'plain', colours: [0x2a4a2a, 0x2a4a2a] }],
  ];
  looks.forEach(([x, y, look], i) => {
    const shield = shieldOnPegs(hung, A, M, look, 31 + i, x, y, 0.3 * (i - 1));
    const name = `a shield by the door (${i + 1})`;
    hangRecord(g, HOUSES.merchant.half, shield, name, 'front');
    restRecord(g, shield, `${name} on its pegs`, [M.oak]);
  });
  settle(hung);
}

/** a scroll's radius (m): every scroll alike, so a pile's upper ones lie in the grooves between those under them */
const SCROLL_R = 0.022;

/**
 * A rack of scrolls by the door: a cabinet of square cubbies with a back, the scrolls in each piled as scrolls lie,
 * three side by side on its floor and two in the grooves between them, each touching what it lies on; some wound on a
 * rod with turned knobs at its ends, the upper ones tied in red. Each scroll is recorded resting on its cubby's floor or
 * the scrolls under it (`restRecord`): set over its floor by a few centimetres, one in each pile stood in the air
 * (from review).
 */
function scrollRack(room: Node, into: Node, M: Mats, G: Goods, hx: number, hz: number, obstacles: Obstacle[]): void {
  const g = solidPiece(into, 'scroll rack');
  const x = hx - 3.12, z = hz - 0.22, W = 0.8, H = 0.9, D = 0.34, y0 = 0.7;
  box(g, W, 0.03, D, x, y0, z, M.panel);
  box(g, W, 0.03, D, x, y0 + H, z, M.panel);
  box(g, W, H, 0.015, x, y0, z + D / 2 - 0.0075, M.panel);
  for (let i = 0; i <= 3; i++) box(g, 0.025, H, D, x - W / 2 + (i * W) / 3, y0, z, M.panel);
  for (let r = 1; r < 3; r++) box(g, W, 0.02, D, x, y0 + (r * H) / 3, z, M.panel);
  for (const sx of [-1, 1]) box(g, 0.05, y0, 0.05, x + sx * (W / 2 - 0.03), 0, z, M.timber);
  const R = SCROLL_R, rng = mulberry(23);
  const roll = (long: number) => shapes.cylinder(R, R, long, 12).rotateX(Math.PI / 2);
  for (let c = 0; c < 3; c++) {
    for (let r = 0; r < 3; r++) {
      const floor = r === 0 ? y0 + 0.03 : y0 + (r * H) / 3 + 0.02, middle = x - W / 2 + (c + 0.5) * (W / 3);
      // (three on the floor, touching; two in the grooves between them)
      const pile: [number, number, boolean][] = [
        [-2 * R, floor + R, false], [0, floor + R, false], [2 * R, floor + R, false],
        [-R, floor + R + R * Math.sqrt(3), true], [R, floor + R + R * Math.sqrt(3), true],
      ];
      pile.forEach(([dx, y, upper], k) => {
        const long = D - 0.07 - rng() * 0.05, at = V(middle + dx, y, z - 0.01 + (rng() - 0.5) * 0.03);
        const scroll = piece(g, roll(long), M.paper, at);
        restRecord(room, scroll, `a scroll in the rack (${c + 1}, ${r + 1}, ${k + 1})`, [M.panel, M.paper, M.oak]);
        // (wound on a rod: its knobs out past either end)
        if ((c + r + k) % 3 === 1) {
          piece(g, shapes.cylinder(0.004, 0.004, long + 0.03, 6).rotateX(Math.PI / 2), M.oak, at);
          for (const end of [-1, 1]) piece(g, shapes.sphere(0.008, 8, 6), M.oak, at.clone().add(V(0, 0, end * (long / 2 + 0.018))));
        }
        if (upper && (c + r + k) % 2 === 0) {
          piece(g, shapes.cylinder(R + 0.0012, R + 0.0012, 0.01, 12).rotateX(Math.PI / 2), G.seal, at.clone().add(V(0, 0, -long * 0.25)));
        }
      });
    }
  }
  standing(g, into.parent ?? into, obstacles);
}

/** Bolts of cloth on a low bench against the west wall: rolled, in five dyes, stacked two high. */
function clothBench(into: Node, M: Mats, G: Goods, hx: number, obstacles: Obstacle[]): void {
  const g = solidPiece(into, 'cloth bench');
  const x = -hx + 0.32, z = 1.45, L = 1.0;
  box(g, 0.42, 0.05, L, x, 0.4, z, M.oak);
  for (const sz of [-1, 1]) box(g, 0.38, 0.4, 0.05, x, 0, z + sz * (L / 2 - 0.04), M.timber);
  // (each bolt wound on its core, its ends' layers showing: shopArms.ts)
  for (let k = 0; k < 5; k++) {
    const up = k > 2, at = V(x + (up ? (k - 3.5) * 0.15 : (k - 1) * 0.13), 0.45 + 0.065 + (up ? 0.12 : 0), z);
    const bolt = clothBolt(G.cloths[k], M, 0.065, 0.9 - (k % 2) * 0.06);
    bolt.position.copy(at);
    bolt.rotation.y = Math.PI / 2 + 0.03 * k;
    g.add(bolt);
  }
  standing(g, into.parent ?? into, obstacles);
}

/** Sacks of grain and goods slumped by the crates at the door. */
function sacks(into: Node, A: ArmsMats, hx: number, hz: number, obstacles: Obstacle[]): void {
  const g = solidPiece(into, 'sacks');
  ([[hx - 2.65, hz - 0.65, 0.2], [hx - 2.26, hz - 0.66, 0.17], [hx - 2.48, hz - 0.31, 0.18]] as const).forEach(([x, z, r], i) => {
    // (burlap filled and slumped, gathered and tied at its neck: shopArms.ts)
    const s = sack(A, r, 11 + i * 7);
    s.position.set(x, 0, z);
    s.rotation.set(0, i * 1.9, 0.05 * (i - 1));
    g.add(s);
  });
  standing(g, into.parent ?? into, obstacles);
}

/** A bottle's glass as a lathe's profile (radius, height from its foot), and how high its body is filled. */
interface BottleShape {
  profile: [number, number][];
  fill: number;
  /** where its label's band is (its middle's height) and how tall */
  label: [number, number];
}

/** the potions' bottles: a round flask with a long neck, a tall bottle square at its shoulder, a small vial, a squat
 *  onion bottle; their glass a hair thick, their lips rolled */
const BOTTLES: readonly BottleShape[] = [
  { profile: [[0.001, 0], [0.02, 0.002], [0.036, 0.012], [0.043, 0.04], [0.038, 0.068], [0.022, 0.082], [0.011, 0.09],
    [0.01, 0.13], [0.013, 0.133], [0.013, 0.139], [0.009, 0.141]], fill: 0.062, label: [0.04, 0.026] },
  { profile: [[0.001, 0], [0.027, 0], [0.029, 0.006], [0.029, 0.1], [0.024, 0.118], [0.012, 0.128], [0.01, 0.16],
    [0.012, 0.163], [0.012, 0.169], [0.008, 0.171]], fill: 0.09, label: [0.055, 0.045] },
  { profile: [[0.001, 0], [0.012, 0.002], [0.016, 0.01], [0.016, 0.075], [0.012, 0.082], [0.008, 0.085], [0.008, 0.095],
    [0.0095, 0.097], [0.0095, 0.101], [0.007, 0.102]], fill: 0.06, label: [0.04, 0.03] },
  { profile: [[0.001, 0], [0.03, 0], [0.04, 0.018], [0.038, 0.04], [0.026, 0.055], [0.012, 0.064], [0.01, 0.09],
    [0.013, 0.093], [0.013, 0.098], [0.008, 0.1]], fill: 0.042, label: [0.022, 0.018] },
];

/** a bottle's glass's thickness (m) */
const GLASS = 0.0025;

/** The radius of a profile at height `y` (between its points). */
function radiusAt(profile: readonly [number, number][], y: number): number {
  for (let i = 1; i < profile.length; i++) {
    const [r0, y0] = profile[i - 1], [r1, y1] = profile[i];
    if (y >= y0 && y <= y1 && y1 > y0) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  }
  return profile[profile.length - 1][0];
}

/** What fills a bottle to `fill`: its glass's inside up to there, flat on top. */
function liquidOf(shape: BottleShape): Geometry {
  const inside: [number, number][] = shape.profile.filter(([, y]) => y < shape.fill).map(([r, y]) => [Math.max(0.001, r - GLASS), y + (y === 0 ? GLASS : 0)]);
  inside.push([radiusAt(shape.profile, shape.fill) - GLASS, shape.fill], [0.001, shape.fill]);
  return lathe(inside, 12);
}

/**
 * A shelf of potions on the east wall between the hearth and the door, two boards of them: each a bottle of glass of
 * its own shape (`BOTTLES`), its potion's colour in it to where it's filled and the glass clear above, stoppered with
 * a cork (some sealed over in red wax, some tied at the neck), a paper label round its body facing the room. Coloured
 * solid through, with a peg of wood for a stopper, they read as toys (from review).
 */
function potionShelf(g: Node, M: Mats, G: Goods, hx: number): void {
  const wx = hx - 0.15;
  const glass = BOTTLES.map((shape) => lathe(shape.profile, 12)), liquid = BOTTLES.map(liquidOf);
  const room = -Math.PI / 2;
  for (const [y, n] of [[1.15, 0], [1.55, 1]] as const) {
    box(g, 0.24, 0.03, 1.0, wx, y, 2.6, M.oak);
    for (const sz of [-1, 1]) box(g, 0.2, 0.12, 0.03, wx + 0.02, y - 0.12, 2.6 + sz * 0.45, M.timber);
    for (let k = 0; k < 7; k++) {
      const which = (k * 3 + n) % BOTTLES.length, shape = BOTTLES[which];
      const at = V(wx - 0.02 + ((k + n) % 2) * 0.03, y + 0.03, 2.2 + k * 0.13);
      piece(g, liquid[which], G.potions[(k + n * 2) % G.potions.length], at);
      piece(g, glass[which], G.glass, at);
      // (the cork in its neck, a little of it standing out; a wax seal over every third; a cord round the neck of some)
      const top = shape.profile[shape.profile.length - 1][1], neck = radiusAt(shape.profile, top - 0.012) - GLASS;
      piece(g, lathe([[0.001, -0.012], [neck * 0.92, -0.012], [neck * 1.12, 0.008], [neck * 1.05, 0.011], [0.001, 0.011]], 8), G.cork,
        at.clone().add(V(0, top, 0)));
      if ((k + n) % 3 === 0) {
        piece(g, lathe([[neck * 1.5, -0.006], [neck * 1.55, 0.002], [neck * 1.25, 0.012], [0.001, 0.015]], 8), G.seal, at.clone().add(V(0, top, 0)));
      } else if ((k + n) % 3 === 1) {
        piece(g, shapes.torus(radiusAt(shape.profile, top - 0.02) + 0.0015, 0.0015, 4, 14).rotateX(Math.PI / 2), M.leather,
          at.clone().add(V(0, top - 0.02, 0)));
      }
      // (its label, a potion's name of the shop's labels' (shopShelves.ts), facing the room: small, of a size of its own
      // within its body's band, about as wide as it's tall, a cone's side where its body narrows. Blank paper bands
      // read as "no labels", from play)
      const [middle, tall] = shape.label, high = Math.min(tall, 0.016 + ((k * 5 + n * 3) % 4) * 0.004);
      const from = middle - high / 2, to = middle + high / 2;
      const label = potionLabel({ from, to, radius: radiusAt(shape.profile, from), radiusTop: radiusAt(shape.profile, to),
        arc: Math.min(1.8, (high * 1.15) / radiusAt(shape.profile, middle)) });
      label.position.copy(at);
      label.rotation.y = room;
      g.add(label);
    }
  }
}

/** A mannequin by the door wearing a suit of plate over mail (shopArms.ts `armour`, with its mail skirt and
 *  aventail), turned a little to the room. */
function mannequin(into: Node, M: Mats, A: ArmsMats, at: Vec3, obstacles: Obstacle[]): void {
  const g = solidPiece(into, 'mannequin');
  const suit = armour(M, A, new LitMaterial({ color: 0x8a9098, metalness: 0.75, roughness: 0.5,
    ...pbrMaterialMaps(mail(), 6) }));
  suit.position.copy(at);
  suit.rotation.y = Math.PI + 0.5;
  g.add(suit);
  standing(g, into.parent ?? into, obstacles, { one: true });
}

/** Two lanterns hung on chains over the room, their panes glowing (no light of their own: the room keeps its ten). */
function hangingLanterns(g: Node, M: Mats, G: Goods, high: number): void {
  for (const x of [-2.6, 2.6]) {
    const top = high - 0.02, y = high - 0.75;
    // (a lantern with a roof and a ring, its horn panes glowing: shopArms.ts; hung from its ring on a chain of links,
    // each turned a quarter from the last)
    const size = 0.16, foot = y - 0.11, ring = foot + size * 1.35 + size * 0.6 + 0.035;
    lanternBody(g, M, V(x, foot, 0.6), size, G.pane);
    const links = Math.floor((top - ring) / 0.05);
    for (let k = 0; k < links; k++) {
      piece(g, shapes.torus(0.014, 0.0035, 4, 10).scale(1, 1.6, 1), M.iron, V(x, ring + 0.03 + k * 0.05, 0.6), [0, (k % 2) * Math.PI / 2, 0]);
    }
  }
}

/** A sack of coin spilled open on the strongbox: struck coins out of its mouth. */
function spilledCoin(g: Node, M: Mats, A: ArmsMats): void {
  const at = V(1.6, 0.51, 1.95);
  // (a little sack of coin tipped over on its side, its mouth toward the coins)
  const purse = sack(A, 0.07, 5);
  purse.position.copy(at).add(V(-0.05, 0.065, -0.02));
  purse.rotation.set(0, 0.4, 1.35);
  g.add(purse);
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4, d = 0.1 + (k % 3) * 0.03;
    piece(g, coinGeometry(), M.brass, at.clone().add(V(Math.cos(a) * d, 0.003 + (k % 2) * 0.003, Math.sin(a) * d * 0.7 + 0.06)), [0.1 * (k % 3), a, 0]);
  }
}

/**
 * The shop's goods and showpieces, built into a group of their own in `g` and merged by material. `counterEnd` is
 * where the circlet's stand sits on the counter; `steel` the shop's steel for what's for sale.
 */
export function dressWares(g: Node, M: Mats, A: ArmsMats, steel: Material, counterEnd: Vec3,
  obstacles: Obstacle[], front: Node): void {
  const [hx, hz] = HOUSES.merchant.half, high = HOUSES.merchant.high;
  const wares = new Node();
  wares.name = 'shop wares';
  g.add(wares);
  const G = goods();
  showSword(g, wares, M, A, G, hz);
  showCirclet(wares, M, G, counterEnd);
  bowWall(g, M, A);
  doorShields(g, front, M, A);
  scrollRack(g, wares, M, G, hx, hz, obstacles);
  clothBench(wares, M, G, hx, obstacles);
  sacks(wares, A, hx, hz, obstacles);
  potionShelf(wares, M, G, hx);
  mannequin(wares, M, A, V(3.25, 0, 2.45), obstacles);
  hangingLanterns(wares, M, G, high);
  spilledCoin(wares, M, A);
  settle(wares);
}
