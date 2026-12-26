// The Marshal's Medallion (from play, Kenneth's: "he hands you an artifact (that look very good)"): the war table's
// challenges' reward (game/challengeReward.ts), given from Hollis's own hand and kept after in the Hall of Records,
// hung on its velvet easel on the trophy cabinet's top shelf, between the trophies' stands. A commander's medallion as
// a goldsmith would make one: a thick gold disc with a bevelled rim and a beaded wire round its face, its midnight blue enamel
// engine-turned in fine rays inside a band of engraved lettering, a laurel wreath in relief tied with a red ribbon at
// its foot, two steel swords crossed behind a faceted silver war-star, a ruby in a gold collet at the star's heart ringed
// in gold beads, a sapphire at each of the star's long points, a crowned bale at its top with its ring, and a pearl
// drop under it. Its stones' glow is their emissive alone, raised a little as Hollis holds it out (`glowMedallion`).
// Its geometries and materials are made once and shared by every medallion (the one on its easel, the one in
// Hollis's hand: world/houses/library.ts, the curio's: world/decor/medallion.ts).
import { Color, floats, Geometry, LitMaterial, Mat4, Material, Mesh, Node, RepeatWrapping, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import type { TrophyDef } from '../../data/houses';
import type { Mats } from '../rooms';
import type { TrophyModel } from '../trophyKit';
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import { keptPicture } from '../../core/keptPictures';
import { fineMats, gemCut, turned } from '../decorKit';
import { mulberry } from '../../util';
import { CHALLENGE_IDS } from '../../data/challenges';

/** the disc (m): its radius, its thickness, the field's radius and how far up its face it lies, the beaded wire's
 *  radius on the rim and its beads */
const DISC = { r: 0.046, thick: 0.0064, field: 0.0405, fieldZ: 0.0052, beads: 64, beadR: 0.00105, beadAt: 0.0433 };
/** the laurel wreath: its radius, where each branch begins and ends (rad from +x: the right one's, the left mirrors
 *  it), its leaves on each, a leaf's half sizes and how far they stand off the stem in turn */
const WREATH = { r: 0.0335, from: -1.36, to: 0.98, leaves: 11, leaf: [0.0052, 0.0019, 0.0011] as const, off: 0.0028 };
/** the war-star: its long (cardinal) and short points' radii, its valleys', and how high its heart rises over its foot */
const STAR = { long: 0.0235, short: 0.0158, valley: 0.0072, heart: 0.0036, valleyHigh: 0.0009 };
/** the swords crossed behind it: a blade's length past the guard and its width, the grip's length */
const SWORD = { blade: 0.036, wide: 0.0034, grip: 0.0075, angle: Math.PI / 4 };
/** the ruby's radius, its beads' ring; the sapphires' radius and where they stand */
const RUBY = { r: 0.0056, beads: 14, beadR: 0.0009, ring: 0.0082 };
const SAPPHIRE = { r: 0.0026, at: 0.0272 };
/** the bale over the disc's top and its ring's radius; the pearl drop under it */
const BALE = { high: 0.0062, ring: 0.0046 };
const PEARL = { r: 0.0036 };
/** where the bale's ring's middle is over the medallion's middle (m) */
const RING_AT = DISC.r + 0.0012 + BALE.high + BALE.ring;

/** the easel it hangs on (m): its plinth, its board (its velvet's width, height and thickness), how far it leans back
 *  (rad), where on the board the medallion's middle hangs, and the hook over it */
const EASEL = { plinth: [0.17, 0.022, 0.09] as const, board: [0.13, 0.21, 0.012] as const, lean: 0.2, hang: 0.104, hook: 0.188 };

// --- the parts ---

/** The disc's body: a lathe round +z from its back (z 0) to its face, the rim bevelled up and stepping down to the
 *  field. */
function discGeometry(): Geometry {
  const { r, thick } = DISC;
  return turned([
    [0, 0], [r - 0.0012, 0], [r, 0.0012], [r, thick * 0.62], [r - 0.0016, thick * 0.92], [r - 0.0034, thick],
    // The engraved insert supplies the face. A second gold face beneath it flickered through.
    [DISC.field + 0.0008, thick], [DISC.field, DISC.fieldZ],
  ], 72).rotateX(Math.PI / 2);
}

/** The war-star: eight points, the cardinal ones long, each faceted as a cut star is, its two faces meeting along a
 *  ridge from its tip to the raised heart (flat faces: each catches the light on its own). */
function starGeometry(): Geometry {
  const rim: Vec3[] = [];
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 + Math.PI / 2;
    const tip = k % 2 === 0, r = tip ? (k % 4 === 0 ? STAR.long : STAR.short) : STAR.valley;
    rim.push(new Vec3(Math.cos(a) * r, Math.sin(a) * r, tip ? 0 : STAR.valleyHigh));
  }
  const positions: number[] = [];
  for (let k = 0; k < 16; k++) {
    const p = rim[k], q = rim[(k + 1) % 16];
    positions.push(0, 0, STAR.heart, p.x, p.y, p.z, q.x, q.y, q.z);
  }
  const g = new Geometry();
  g.setAttribute('position', floats(positions, 3));
  g.computeVertexNormals();
  return g;
}

/** A sword pointing up +y, its guard's middle at y 0, lying flat in xy (its blade's flat toward +z): a blade
 *  tapering to its point with a ridge down its middle, a guard, a grip and a pommel. */
function swordGeometry(): { blade: Geometry; hilt: Geometry } {
  const w = SWORD.wide / 2, L = SWORD.blade;
  // (its two faces each side of the ridge, flat-shaded: the ridge raised, the edges thin)
  const P = (x: number, y: number, z: number): number[] => [x, y, z];
  const ridge = 0.0007;
  const quads = [
    [P(-w, 0, 0), P(0, 0, ridge), P(0, L * 0.86, ridge), P(-w * 0.9, L * 0.82, 0)],
    [P(0, 0, ridge), P(w, 0, 0), P(w * 0.9, L * 0.82, 0), P(0, L * 0.86, ridge)],
  ];
  const tris = [
    [P(-w * 0.9, L * 0.82, 0), P(0, L * 0.86, ridge), P(0, L, 0)],
    [P(0, L * 0.86, ridge), P(w * 0.9, L * 0.82, 0), P(0, L, 0)],
  ];
  const positions: number[] = [];
  for (const [a, b, c, d] of quads) positions.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (const [a, b, c] of tris) positions.push(...a, ...b, ...c);
  const blade = new Geometry();
  blade.setAttribute('position', floats(positions, 3));
  blade.computeVertexNormals();
  const guard = shapes.box(0.0118, 0.0016, 0.0016);
  const quillons = [-1, 1].map((s) => shapes.sphere(0.0011, 8, 6).translate(s * 0.0062, 0, 0));
  const grip = shapes.cylinder(0.0011, 0.0013, SWORD.grip, 8).translate(0, -SWORD.grip / 2 - 0.0008, 0);
  const pommel = shapes.sphere(0.0019, 10, 8).translate(0, -SWORD.grip - 0.0022, 0);
  return { blade, hilt: joined([guard, ...quillons, grip, pommel]) };
}

/** A laurel leaf: a flattened ellipsoid along x. */
const leafGeometry = (): Geometry => shapes.sphere(1, 10, 6).scale(WREATH.leaf[0], WREATH.leaf[1], WREATH.leaf[2]);

/** geometries joined into one (their positions and normals) */
function joined(parts: Geometry[]): Geometry {
  const positions: number[] = [], normals: number[] = [];
  for (const part of parts) {
    const g = part.index ? part.toNonIndexed() : part;
    positions.push(...(g.attributes.position.array as Float32Array));
    normals.push(...(g.attributes.normal.array as Float32Array));
  }
  const g = new Geometry();
  g.setAttribute('position', floats(positions, 3));
  g.setAttribute('normal', floats(normals, 3));
  return g;
}

/** The field's engine-turning: fine rays from the middle, crossed by a faint wave so they shimmer as they turn to the
 *  light, a band of engraved lettering round its edge between two cut lines (under the wreath's outer leaves and over
 *  the rim's step), its cuts dark and their lower edges lit as engraved gold catches light. */
function fieldPicture(): ReturnType<typeof textureFromCanvas> {
  const map = textureFromCanvas(keptPicture('medallion field', paintField));
  map.wrapS = RepeatWrapping;
  return map;
}

/** The field painted. */
function paintField(): HTMLCanvasElement {
  const s = 512, c = canvasOf(s), cx = ctx2d(c), mid = s / 2, rng = mulberry(5113);
  const base = cx.createRadialGradient(mid * 0.8, mid * 0.7, 0, mid, mid, mid);
  base.addColorStop(0, '#f6dc8e'); base.addColorStop(0.6, '#dcae55'); base.addColorStop(1, '#b8873a');
  cx.fillStyle = base;
  cx.fillRect(0, 0, s, s);
  // The silver star and gilt leaves read against deep blue enamel inside the inscription.
  const enamel = cx.createRadialGradient(mid * 0.8, mid * 0.7, 0, mid, mid, mid * 0.87);
  enamel.addColorStop(0, '#5184a3'); enamel.addColorStop(0.62, '#21436b'); enamel.addColorStop(1, '#0a1932');
  cx.fillStyle = enamel;
  cx.beginPath(); cx.arc(mid, mid, mid * 0.87, 0, Math.PI * 2); cx.fill();
  // (the rays: a cut every few degrees, alternately deeper, wavering a little as an engine-turned field's do)
  for (let k = 0; k < 180; k++) {
    const a = (k / 180) * Math.PI * 2;
    cx.strokeStyle = k % 2 ? 'rgba(150,210,240,0.36)' : 'rgba(5,12,40,0.5)';
    cx.lineWidth = k % 2 ? 1.4 : 0.9;
    cx.beginPath();
    for (let r = mid * 0.12; r <= mid * 0.86; r += 6) {
      const wob = Math.sin(r * 0.09) * 0.012;
      const x = mid + Math.cos(a + wob) * r, y = mid + Math.sin(a + wob) * r;
      if (r === mid * 0.12) cx.moveTo(x, y); else cx.lineTo(x, y);
    }
    cx.stroke();
  }
  /** a circle cut into the gold: dark in its groove, lit along its lower edge */
  const cut = (r: number, width: number) => {
    cx.lineWidth = width;
    cx.strokeStyle = 'rgba(255,240,190,0.6)';
    cx.beginPath(); cx.arc(mid, mid + 1.2, r, 0, Math.PI * 2); cx.stroke();
    cx.strokeStyle = 'rgba(70,40,10,0.9)';
    cx.beginPath(); cx.arc(mid, mid, r, 0, Math.PI * 2); cx.stroke();
  };
  cut(mid * 0.87, 2.2);
  cut(mid * 0.985, 2.6);
  // (the lettering: little strokes and serifs round the band, a dot between words, as an inscription reads from afar)
  const band = mid * 0.927;
  cx.lineCap = 'round';
  let a = -Math.PI / 2 + 0.12;
  while (a < Math.PI * 1.5 - 0.12) {
    const letters = 3 + Math.floor(rng() * 5);
    for (let n = 0; n < letters && a < Math.PI * 1.5 - 0.12; n++, a += 0.045) {
      const tall = 9 + rng() * 3, lean = (rng() - 0.5) * 0.4;
      const x = mid + Math.cos(a) * band, y = mid + Math.sin(a) * band;
      const ux = Math.cos(a), uy = Math.sin(a), tx = -uy, ty = ux;
      cx.strokeStyle = 'rgba(70,40,10,0.85)';
      cx.lineWidth = 1.6;
      cx.beginPath();
      cx.moveTo(x - ux * tall / 2 + tx * lean * 6, y - uy * tall / 2 + ty * lean * 6);
      cx.lineTo(x + ux * tall / 2 - tx * lean * 6, y + uy * tall / 2 - ty * lean * 6);
      if (rng() < 0.5) { cx.moveTo(x - tx * 3, y - ty * 3); cx.lineTo(x + tx * 3, y + ty * 3); }
      cx.stroke();
    }
    cx.fillStyle = 'rgba(70,40,10,0.85)';
    const dot = a + 0.02;
    cx.beginPath(); cx.arc(mid + Math.cos(dot) * band, mid + Math.sin(dot) * band, 1.8, 0, Math.PI * 2); cx.fill();
    a += 0.07;
  }
  return c;
}

// --- made once, shared ---

interface Kit {
  disc: Geometry; field: Geometry; bead: Geometry; rope: Geometry;
  star: Geometry; blade: Geometry; hilt: Geometry; leaf: Geometry; stem: Geometry; berry: Geometry;
  ribbon: Geometry; tail: Geometry; collet: Geometry; ruby: Geometry; sapphire: Geometry;
  baleBlock: Geometry; baleBall: Geometry; baleRing: Geometry; dropLoop: Geometry; pearl: Geometry;
  link: Geometry;
  gold: Material; satin: Material; engraved: Material; silver: Material; steel: Material; enamel: Material;
  rubyMat: LitMaterial; sapphireMat: LitMaterial; pearlMat: Material;
}
let made: Kit | null = null;

/** a stone's material of the medallion's own (its glow raised as Hollis holds it out, the curios' own left alone) */
const stone = (colour: number, glow: number): LitMaterial => new LitMaterial({
  color: colour, roughness: 0.12, metalness: 0.25, flatShading: true,
  emissive: new Color(colour).multiplyScalar(glow), envMapIntensity: 2.4,
});
/** the glowing stones' materials' names, found again on a medallion built in a worker (`stonesOf`) */
const STONE_NAMES = { ruby: 'medallion ruby', sapphire: 'medallion sapphire', rim: 'medallion rim' };
/** `material` named `name` */
const named = <M extends Material>(material: M, name: string): M => Object.assign(material, { name });
/** the stones' own glow at rest */
const GLOW = { ruby: 0.32, sapphire: 0.3 };

function kit(): Kit {
  if (made) return made;
  const F = fineMats();
  const { blade, hilt } = swordGeometry();
  made = {
    disc: discGeometry(),
    field: shapes.circle(DISC.field, 72).translate(0, 0, DISC.fieldZ),
    bead: shapes.sphere(DISC.beadR, 8, 6),
    rope: shapes.torus(DISC.field + 0.0004, 0.00062, 5, 120),
    star: starGeometry(),
    blade, hilt,
    leaf: leafGeometry(),
    stem: shapes.torus(WREATH.r, 0.00055, 4, 64, WREATH.to - WREATH.from),
    berry: shapes.sphere(0.0011, 8, 6),
    ribbon: shapes.box(0.0072, 0.0046, 0.0016),
    tail: shapes.box(0.0036, 0.0085, 0.0011),
    collet: turned([[0, 0], [RUBY.r * 1.22, 0], [RUBY.r * 1.25, 0.0014], [RUBY.r * 1.05, 0.0024], [0, 0.0024]], 24)
      .rotateX(Math.PI / 2),
    ruby: gemCut(RUBY.r).rotateX(Math.PI / 2),
    sapphire: gemCut(SAPPHIRE.r).rotateX(Math.PI / 2),
    baleBlock: shapes.box(0.012, 0.0052, 0.0044),
    baleBall: shapes.sphere(0.0016, 10, 8),
    baleRing: shapes.torus(BALE.ring, 0.0012, 8, 28),
    dropLoop: shapes.torus(0.0018, 0.0006, 6, 16).rotateY(Math.PI / 2),
    pearl: shapes.sphere(PEARL.r, 16, 12).scale(1, 1.25, 1),
    link: shapes.torus(0.0017, 0.00048, 5, 12),
    gold: F.gold,
    satin: new LitMaterial({ color: 0xe8b85a, metalness: 0.95, roughness: 0.34, envMapIntensity: 1.6 }),
    engraved: new LitMaterial({ color: 0xffffff, map: fieldPicture(), metalness: 0.52, roughness: 0.42, envMapIntensity: 1.2 }),
    silver: new LitMaterial({ color: 0xe4e8ee, metalness: 0.68, roughness: 0.34, flatShading: true, envMapIntensity: 1.25 }),
    steel: new LitMaterial({ color: 0xc4c9d2, metalness: 0.75, roughness: 0.35, flatShading: true, envMapIntensity: 1.35 }),
    enamel: new LitMaterial({ color: 0xa8141e, roughness: 0.2, metalness: 0.05, envMapIntensity: 1.4 }),
    rubyMat: named(stone(0xd0202c, GLOW.ruby), STONE_NAMES.ruby),
    sapphireMat: named(stone(0x2050e0, GLOW.sapphire), STONE_NAMES.sapphire),
    pearlMat: F.pearl,
  };
  return made;
}

/** The medallion's parts gathered by material, each material's merged into one geometry (made once: a medallion is a
 *  handful of meshes, not its hundred and more beads and leaves each drawn alone). */
class Parts {
  readonly by = new Map<Material, Geometry[]>();
  /** `geo` in `mat`, moved by `m` */
  add(mat: Material, geo: Geometry, m: Mat4): void {
    const list = this.by.get(mat) ?? [];
    list.push(geo.clone().applyMatrix4(m));
    this.by.set(mat, list);
  }
  /** `geo` in `mat` at (x, y, z), turned `rz` about the face's normal, `s` times its size */
  put(mat: Material, geo: Geometry, x: number, y: number, z: number, rz = 0, s = 1): void {
    this.add(mat, geo, new Mat4().makeTranslation(x, y, z).multiply(new Mat4().makeRotationZ(rz)).multiply(new Mat4().makeScale(s, s, s)));
  }
}

/** each material's geometry of the medallion, merged (made once) */
let merged: { mat: Material; geo: Geometry }[] | null = null;
// Draw the lit stones as a prefix of one shared mesh. The empty sockets remain visible beneath them.
let stones: Geometry | undefined;
let charge = 0;
let lifting = 0;

/** The medallion's parts, laid out round its middle, its face toward +z, its bale up +y. */
function medallionParts(): { mat: Material; geo: Geometry }[] {
  if (merged) return merged;
  const k = kit(), P = new Parts();
  P.put(k.gold, k.disc, 0, 0, 0);
  P.put(k.gold, k.rope, 0, 0, DISC.fieldZ + 0.0003);
  const lights: Geometry[] = [];
  const socket = fineMats().iron, socketScale = 2.35;
  const pitch = 2 * Math.PI / CHALLENGE_IDS.length;
  for (let i = 0; i < CHALLENGE_IDS.length; i++) {
    const a = Math.PI / 2 - (i + 0.5) * pitch;
    const x = DISC.beadAt * Math.cos(a), y = DISC.beadAt * Math.sin(a);
    P.put(socket, k.bead, x, y, DISC.thick + 0.0006, 0, socketScale);
    lights.push(k.sapphire.clone().scale(0.78, 0.78, 0.78).translate(x, y, DISC.thick + 0.0025));
  }
  stones = joined(lights);
  stones.setDrawRange(0, 0);
  // (the beaded wire along the rim's crest)
  for (let i = 0; i < DISC.beads; i++) {
    const a = (i / DISC.beads) * Math.PI * 2;
    // Each charging socket replaces the small beads along its section of wire.
    const slot = (Math.PI / 2 - a) / pitch - 0.5;
    if (Math.abs(slot - Math.round(slot)) * pitch * DISC.beadAt < (1 + socketScale) * DISC.beadR) continue;
    P.put(k.gold, k.bead, Math.cos(a) * DISC.beadAt, Math.sin(a) * DISC.beadAt, DISC.thick + 0.0001);
  }
  // (the laurel: a stem round each side from the ribbon at the foot to near the top, its leaves along it in pairs,
  // one leaning out and one in, and a berry among them now and then; the left branch the right's mirror)
  const z = DISC.fieldZ + 0.0009;
  for (const side of [1, -1]) {
    P.put(k.satin, k.stem, 0, 0, z, side > 0 ? WREATH.from : Math.PI - WREATH.to);
    for (let i = 0; i < WREATH.leaves; i++) {
      const t = (i + 0.5) / WREATH.leaves, a = WREATH.from + (WREATH.to - WREATH.from) * t;
      const shrink = 1 - t * 0.35, ax = side > 0 ? a : Math.PI - a;
      for (const out of [1, -1]) {
        const r = WREATH.r + out * WREATH.off * shrink;
        // (the leaf along the stem's way, leaning out or in, toward the branch's end)
        const along = ax + side * Math.PI / 2 + out * side * 0.5;
        P.put(k.satin, k.leaf, Math.cos(ax) * r, Math.sin(ax) * r, z + 0.0004, along, shrink);
      }
      if (i % 3 === 1) P.put(k.gold, k.berry, Math.cos(ax) * (WREATH.r - 0.0002), Math.sin(ax) * (WREATH.r - 0.0002), z + 0.0011);
    }
  }
  // (the ribbon tying the branches at the foot, its two tails hanging)
  const foot = -WREATH.r - 0.0004;
  P.put(k.enamel, k.ribbon, 0, foot, z + 0.0008);
  for (const s of [-1, 1]) P.put(k.enamel, k.tail, s * 0.0034, foot - 0.0046, z + 0.0004, s * 0.35);
  // (the swords crossed behind the star, their points up and out, their pommels toward the foot: each blade from its
  // guard 1.2 cm under the crossing, so the cross stands over the star's heart)
  for (const s of [-1, 1]) {
    const crossed = new Mat4().makeTranslation(0, -0.004, DISC.fieldZ + 0.0006).multiply(new Mat4().makeRotationZ(s * SWORD.angle));
    P.add(k.steel, k.blade, crossed.clone().multiply(new Mat4().makeTranslation(0, -0.012, 0)));
    P.add(k.gold, k.hilt, crossed.clone().multiply(new Mat4().makeTranslation(0, -0.012, 0.0006)));
  }
  // (the war-star over them, its heart raised, and the ruby in its collet at its heart, gold beads round it)
  const starZ = DISC.fieldZ + 0.0016;
  P.put(k.silver, k.star, 0, 0, starZ);
  P.put(k.gold, k.collet, 0, 0, starZ + STAR.heart - 0.0006);
  P.put(k.rubyMat, k.ruby, 0, 0, starZ + STAR.heart + 0.0024);
  for (let i = 0; i < RUBY.beads; i++) {
    const a = (i / RUBY.beads) * Math.PI * 2;
    P.put(k.gold, k.bead, Math.cos(a) * RUBY.ring, Math.sin(a) * RUBY.ring, starZ + STAR.heart * 0.62);
  }
  // (a sapphire past each long point, in the field between the star and the wreath)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const x = Math.cos(a) * SAPPHIRE.at, y = Math.sin(a) * SAPPHIRE.at;
    P.put(k.gold, k.collet, x, y, DISC.fieldZ, 0, SAPPHIRE.r / RUBY.r);
    P.put(k.sapphireMat, k.sapphire, x, y, DISC.fieldZ + 0.0026);
  }
  // (the crowned bale at its top: a block, three balls along it, its ring for the chain, in the face's plane; the
  // pearl drop at its foot on a little loop)
  const top = DISC.r + 0.0012;
  P.put(k.gold, k.baleBlock, 0, top + 0.0012, DISC.thick / 2);
  for (const x of [-0.0045, 0, 0.0045]) P.put(k.gold, k.baleBall, x, top + 0.0042 + (x ? 0 : 0.0008), DISC.thick / 2);
  P.put(k.gold, k.baleRing, 0, RING_AT, DISC.thick / 2);
  P.put(k.gold, k.dropLoop, 0, -DISC.r - 0.0015, DISC.thick / 2);
  P.put(k.pearlMat, k.pearl, 0, -DISC.r - 0.0034 - PEARL.r * 1.2, DISC.thick / 2);
  merged = [...P.by].map(([mat, geos]) => ({ mat, geo: joined(geos) }));
  // (and the engraved field, its picture's own uvs kept: alone)
  merged.push({ mat: k.engraved, geo: k.field });
  merged.push({ mat: named(stone(0x49e8ff, 3.2), STONE_NAMES.rim), geo: stones });
  // The curio preview can close while Hollis and the cabinet still use these meshes.
  for (const { geo } of merged) geo.userData.shared = true;
  return merged;
}

/** The medallion, its middle at the origin, its face toward +z, its bale up +y (its back on z 0). */
export function buildMedallion(): Node {
  const g = new Node();
  g.name = 'medallion';
  for (const { mat, geo } of medallionParts()) {
    const m = new Mesh(geo, mat);
    if (geo === stones) m.name = 'medallion lights';
    m.castShadow = true;
    m.userData.noBake = true;
    m.userData.noMerge = true;
    g.add(m);
  }
  return g;
}

/** A chain of little gold links along each of `ways`' points (a link every `step` m, each turned a quarter from the
 *  last), as one geometry. */
function chainGeometry(ways: readonly (readonly Vec3[])[], step = 0.0029): Geometry {
  const k = kit(), links: Geometry[] = [], link = new Node();
  for (const points of ways) for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i], b = points[i + 1], along = b.clone().sub(a), len = along.length(), n = Math.max(1, Math.round(len / step));
    for (let j = 0; j < n; j++) {
      const at = a.clone().addScaledVector(along, (j + 0.5) / n);
      link.position.copy(at);
      link.quaternion.identity();
      // (its long way along the chain, each link turned about it a quarter from the last)
      link.lookAt(at.clone().add(along));
      link.rotateY(Math.PI / 2);
      if ((i * n + j) % 2) link.rotateX(Math.PI / 2);
      link.scale.set(1.35, 1, 1);
      link.updateMatrix();
      links.push(k.link.clone().applyMatrix4(link.matrix));
    }
  }
  return joined(links);
}
/** the easel's chain (made once) */
let easelChain: Geometry | null = null;

/** The same satin brass as the cabinet labels, with the name split to keep it legible on the small easel. */
let plaqueMaterial: LitMaterial | undefined;
function engravedBrass(): LitMaterial {
  if (plaqueMaterial) return plaqueMaterial;
  const c = canvasOf(256, 80), cx = ctx2d(c);
  const brass = cx.createLinearGradient(0, 0, 0, c.height);
  brass.addColorStop(0, '#ffe19a');
  brass.addColorStop(0.5, '#e5b55e');
  brass.addColorStop(1, '#bf863e');
  cx.fillStyle = brass;
  cx.fillRect(0, 0, c.width, c.height);
  cx.strokeStyle = '#764414';
  cx.lineWidth = 2;
  cx.strokeRect(4, 4, 248, 72);
  cx.fillStyle = '#251405';
  cx.textAlign = 'center';
  cx.font = 'bold 34px Georgia, serif';
  cx.fillText('MARSHAL’S', 128, 35, 224);
  cx.fillText('MEDALLION', 128, 68, 224);
  plaqueMaterial = new LitMaterial({ map: textureFromCanvas(c), metalness: 0.3, roughness: 0.5 });
  return plaqueMaterial;
}

/** The medallion on its easel: a walnut plinth with a gilt strip, a board of deep blue velvet leaning back in a gilt
 *  frame with a brass strut behind, the medallion hung on its face from a brass hook by a loop of chain; the plinth's
 *  foot at y 0, its face toward +z. */
export function buildDisplay(): Node {
  const F = fineMats(), k = kit(), g = new Node();
  const [pw, ph, pd] = EASEL.plinth, [bw, bh, bt] = EASEL.board;
  const box = (parent: Node, w: number, h: number, d: number, x: number, y: number, zz: number, mat: Material): Mesh => {
    const m = new Mesh(shapes.box(w, h, d), mat);
    m.position.set(x, y + h / 2, zz);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  // (the plinth: a moulded block, a step on it, a gilt strip along its front)
  box(g, pw, ph, pd, 0, 0, 0, F.walnut);
  box(g, pw - 0.016, 0.008, pd - 0.014, 0, ph, -0.002, F.walnut);
  box(g, pw - 0.004, 0.003, 0.002, 0, ph * 0.45, pd / 2 + 0.0008, F.gold).castShadow = false;
  // (the board, leaning back from the step's back half)
  const board = new Node();
  board.position.set(0, ph + 0.008, -0.012);
  board.rotation.x = -EASEL.lean;
  g.add(board);
  box(board, bw, bh, bt, 0, 0, 0, F.velvetBlue);
  const frame = 0.0055;
  for (const sx of [-1, 1]) box(board, frame, bh + frame, bt + 0.003, sx * (bw / 2 + frame / 2), -frame / 2, 0.0005, F.gold);
  for (const y of [-frame, bh]) box(board, bw + frame * 2, frame, bt + 0.003, 0, y, 0.0005, F.gold);
  // (its strut behind, to the plinth's back)
  const strut = box(board, 0.012, bh * 0.82, 0.006, 0, 0, -bt / 2 - 0.004, F.walnut);
  strut.rotation.x = 0.38;
  strut.position.z -= 0.022;
  // (a brass plate at the board's foot, and the hook near its top)
  const plate = box(board, 0.096, 0.03, 0.0018, 0, 0.007, bt / 2 + 0.0009, engravedBrass());
  // Only the front carries lettering. The edges and back sample plain brass outside the border.
  const { normal, uv } = plate.geometry.attributes;
  for (let i = 0; i < uv.count; i++) if (normal.getZ(i) < 1) uv.setXY(i, 0, 0.5);
  const hook = new Mesh(shapes.cylinder(0.0016, 0.0016, 0.012, 8).rotateX(Math.PI / 2), F.brass);
  hook.position.set(0, EASEL.hook, bt / 2 + 0.006);
  board.add(hook);
  board.add(new Mesh(shapes.sphere(0.0024, 10, 8), F.brass).translateY(EASEL.hook).translateZ(bt / 2 + 0.012));
  // (the medallion on the velvet, its back on it, hung by a loop of chain from its ring up to the hook)
  const medallion = buildMedallion();
  medallion.position.set(0, EASEL.hang, bt / 2 + 0.0004);
  board.add(medallion);
  const ringY = EASEL.hang + RING_AT, face = bt / 2 + 0.004, hookAt = new Vec3(0, EASEL.hook + 0.0015, bt / 2 + 0.009);
  easelChain ??= chainGeometry([-1, 1].map((s) => [new Vec3(0, ringY + 0.002, face),
    new Vec3(s * 0.0085, ringY + 0.012, face + 0.001), new Vec3(s * 0.0072, EASEL.hook - 0.012, face + 0.003), hookAt]));
  easelChain.userData.shared = true;
  const links = new Mesh(easelChain, k.gold);
  links.castShadow = true;
  board.add(links);
  g.traverse((m) => { m.userData.noBake = true; m.userData.noMerge = true; });
  return g;
}

/** the medallion as a trophy model (world/houses/records.ts globs every file here for `model`) */
export const model: TrophyModel = (g: Node, _def: TrophyDef, _M: Mats) => {
  g.add(buildDisplay());
};

// --- in Hollis's hand ---

let held: Node | null = null;

/** The disc stays seated on the salver throughout the hand-over. Its back is at local z = 0. */
export function buildHeldMedallion(): Node {
  const root = new Node();
  held = buildMedallion();
  held.rotation.x = -Math.PI / 2;
  root.add(held);
  return root;
}

/** The medallion for Hollis's hand as `buildHeldMedallion` built it in a worker, taken up as the page's: the disc his
 *  hand-over's camera follows and its stones, which the scene lights (world/roomLives/library.ts). Built in the worker
 *  alone, the page had none: the camera stopped over his hands and no stone lit. */
export function adoptHeldMedallion(root: Node): void {
  held = root.getObjectByName('medallion') ?? null;
  if (!held) throw new Error('no medallion on its salver');
  adopted.set('hand', stonesOf(held));
  lightRims();
}

/** Track the disc itself as the camera comes over Hollis's hands. */
export function heldMedallionAt(out: Vec3): Vec3 | null {
  if (!held) return null;
  held.updateWorldMatrix(true, false);
  return held.localToWorld(out.set(0, 0, DISC.fieldZ));
}

/** Only the gift is visible when the rim lights. */
export function glowMedallion(k: number): void {
  lifting = k;
  const power = charge / CHALLENGE_IDS.length;
  const ruby = 0.3 + power * power * 14 + k * 2.2, sapphire = 0.5 + power * 6 + k * 1.6;
  if (made) {
    made.rubyMat.emissiveIntensity = ruby;
    made.sapphireMat.emissiveIntensity = sapphire;
  }
  for (const taken of adopted.values()) {
    for (const stone of taken.ruby) (stone.material as LitMaterial).emissiveIntensity = ruby;
    for (const stone of taken.sapphire) (stone.material as LitMaterial).emissiveIntensity = sapphire;
  }
}

/** The stones of a medallion built in a worker: those that glow, and the rim's, lit one by one. Kept as meshes, never
 *  as their materials: a finished room draws its pieces in copies of theirs (world/roomGhosts.ts), made after these are
 *  taken up, and a glow set on the first ones never showed on the easel. */
interface Stones { ruby: Mesh[]; sapphire: Mesh[]; rim: Mesh[] }
/** those of the medallions the page has taken up: the one in Hollis's hand and the one on its easel */
const adopted = new Map<'hand' | 'easel', Stones>();

/** `medallion`'s stones, found by their materials' names (merged, its parts keep no names of their own). */
function stonesOf(medallion: Node): Stones {
  const found: Stones = { ruby: [], sapphire: [], rim: [] };
  medallion.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const { name } = part.material as LitMaterial;
    if (name === STONE_NAMES.ruby) found.ruby.push(part);
    else if (name === STONE_NAMES.sapphire) found.sapphire.push(part);
    else if (name === STONE_NAMES.rim) found.rim.push(part);
  });
  return found;
}

/** Every medallion's rim lit as far as it's charged. */
function lightRims(): void {
  const rims = [...adopted.values()].flatMap(({ rim }) => rim.map((stone) => stone.geometry));
  if (stones) rims.push(stones);
  for (const rim of rims) {
    rim.setDrawRange(0, ((rim.index ?? rim.attributes.position).count / CHALLENGE_IDS.length) * charge);
  }
  glowMedallion(lifting);
}

// --- on its easel in the Hall of Records ---

/** the medallion on its easel as placed (one: the house of records' cabinet top shelf), refreshed from the game */
let placed: Node | null = null;
/** whether the slot has it out on a display spot in the player's house (a curio there), which leaves the cabinet's
 *  place bare */
let onShow = false;

/** The medallion on its easel set in `frame` (world/houses/records.ts, the trophy cabinet's top shelf), its foot at
 *  `y`, `scale` times a curio's size (the cabinet's shelf seen from across the room). */
export function placeMedallion(frame: Node, x: number, y: number, z: number, scale = 1): void {
  placed?.parent?.remove(placed);
  placed = buildDisplay();
  placed.name = 'challenge medallion';
  // (merged within itself as a trophy is, shown and hidden as one)
  placed.userData.mergeWithin = true;
  placed.position.set(x, y, z);
  placed.scale.setScalar(scale);
  frame.add(placed);
  placed.visible = false;
}

/** The medallion on its easel as `placeMedallion` placed it, taken up as the game's to refresh (the room built in a
 *  worker, its life on the page: world/roomLives/records.ts), its stones with it, which its glow is set on
 *  (`glowMedallion`). Merged within itself, its parts are its easel's meshes now. */
export function adoptMedallion(display: Node): void {
  placed = display;
  adopted.set('easel', stonesOf(display));
  lightRims();
}

/** The medallion as the slot's arrangement has it: out on a display spot or not (world/homeDecor.ts, game/rooms.ts). */
export function medallionOnShow(out: boolean): void {
  onShow = out;
}

/** the medallion on its easel as placed, shown while the reward is taken, else null */
export function medallionPlaced(): Node | null {
  return placed?.visible ? placed : null;
}

/** show it only while `shows` (the reward taken: the game passes its own) and it isn't out on a display spot */
export function refreshMedallion(shows: boolean, count: number): void {
  if (placed) placed.visible = shows && !onShow;
  if (charge === count) return;
  charge = count;
  lightRims();
}

/** shown for the room's warm-up's draw, so its pipelines are made with the room's (the next refresh hides it again) */
export function showMedallionForWarmUp(): void {
  if (placed) placed.visible = true;
}
