// What wakes with the ruins as the Sunken Key turns (round 20, Kenneth: "have the ruins completely unlively, symbols not
// glowing, entry closed, and blocked off... small cutscene of the ruins starting to form, symbols appear, entry opens
// up, blue effect appears, everything starts to work"; game/ruinsWake.ts plays it, world/places/ruins.ts holds it):
// - the gate's lost stones: the east pillar's two top drums and its cap, and the arch's ring from the west pillar's
//   springing over to the east, lying fallen in the court and the grass while the ruins sleep, each lifted off the
//   ground, hovering a moment turning, flown home on an arc a little past its place and settled down into it
//   (`flight`: round 22, Kenneth, "eased arcs, a proper floating motion, overlap and settle"), a cold glow on it
//   while it flies;
// - the sunken door: two stone leaves shut in the doorway behind the arch, a seal of light where they meet (its rune
//   lit as the key turns), drawn apart into the walls as it opens;
// - the portal: a swirl of the chamber's cold light in the doorway, blooming as the door opens, turning slowly after;
// - the storm: three bands of wind and light turning over the stair's foot as it opens, at three speeds (its light
//   steady: it turns, it never flickers);
// - the key: an old ornate key of worn bronze (sunkenKey.ts), runes glowing in its bow, lifted off his palm, floated
//   down the stair to the lock and turned there about its shaft.
// Built in the stair's frame (world/trials/stair.ts: x across, y up from the ground, -z down the stair). Every glow is
// the glyphs' kind of material (unlit, additive, near-dimmed), whose pipeline the village has made already.
import {
  AdditiveBlending, Color, DoubleSide, Mesh, Node, UnlitMaterial, Vec3, type Geometry, type Material,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { CHAMBER } from '../../data/sunkenTrials';
import { nearGlow } from '../../core/effectGlow';
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import { mulberry, TAU } from '../../util';
import type { Stair } from './stair';
import { gapUnder, solidsIn } from './settle';
import { KEY_GLOW, KEY_SIZE, keyMetal, keyParts } from './sunkenKey';
import { boundsOf, Box3, type LitMaterial } from '../../engine/api/index.ts';
import { emblem, joinStone } from './orderStone';
import { raisedBorder, type WornOptions } from './worn';

/** the door into the hill and the gate pillars, as the stair has them (world/trials/stair.ts's `DOOR`, `PILLAR`) */
export interface StairPlan {
  door: { half: number; jamb: number; ring: number };
  pillar: { out: number; up: number; side: number; tall: readonly [number, number] };
  /** the landing's height, where the back wall's inner face stands (z) */
  foot: number;
  back: number;
}

/** what the stair's builder hands the wake: how to lay a block of its stone, and its stone */
export interface WakeStone {
  stone: Material;
  /** a gate pillar's capital, about its middle */
  cap: () => Geometry;
  /** a worn block `w` by `h` by `d` at (x, y, z), turned `turn` about its upright, in `parent` */
  block: (parent: Node, m: Material, w: number, h: number, d: number, x: number, y: number, z: number,
    worn?: WornOptions) => Mesh;
}

/** One of the gate's lost stones: its mesh, where it lies fallen and where it's laid home (place and turn), and
 *  whether home it rests on what's under it (the drums, the cap and the arch's last
 *  stone on it; its others are held in their ring). */
interface LostStone {
  mesh: Mesh; glow: Mesh; fallen: { at: Vec3; turn: Vec3 }; home: { at: Vec3; turn: Vec3 }; rests: boolean;
}

/** What wakes, as built. */
export interface StairWake {
  lost: LostStone[];
  leaves: [Mesh, Mesh];
  seal: UnlitMaterial;
  portal: { mesh: Mesh; material: UnlitMaterial };
  storm: { node: Node; bands: Mesh[]; material: UnlitMaterial };
  key: { node: Node; metal: LitMaterial; runes: UnlitMaterial; halo: Mesh };
  /** where the key goes into the lock (the stair's frame) */
  lock: Vec3;
  plan: StairPlan;
}

/** How far each part is woken (0 asleep, 1 awake): read each frame by `lookWake` and the ruins' updater. */
export interface WakeLook {
  /** the ruins' life: the glyphs' and the depths' glow, the lanterns lit, the mist (0: dark, dead) */
  life: number;
  /** the share of the stair's runes lit, one by one in their order (world/trials/stair.ts's `runes`) */
  runes: number;
  /** the fallen stone choking the stair's foot floated aside (0: it lies there; 1: every piece hangs by the side
   *  walls, `stairRubble.ts`) */
  rubble: number;
  /** the share of the ruins' lanterns lit, one by one from the stair outward (places/ruins.ts) */
  lanterns: number;
  /** how far each lost stone is on its way home, by its place in `StairWake.lost` (one number: every stone so) */
  stones: number | readonly number[];
  /** the seal's rune lit as the key turns */
  seal: number;
  /** the door drawn apart */
  open: number;
  /** the portal's swirl in the doorway */
  portal: number;
  /** the storm turning over the stair's foot */
  storm: number;
  /** the key: shown, where its middle is (the stair's frame), its shaft's way round the upright (`yaw`: 0 along the
   *  stair's +x, a quarter turn its tip down the stair), how far it's rolled about its shaft (`roll`: 0 its bit
   *  hanging, a quarter turn lying flat; in the lock, a quarter turn more turns it) and its runes' glow; none: put
   *  away */
  key: { at: Vec3; yaw: number; roll: number; glow: number } | null;
}

/** the gate's lost stones: the east pillar's drums (each this tall) and the arch's stones (its ring's step round, rad,
 *  as the west pillar's springing stones are laid: world/trials/stair.ts), how far along the court past the pillars
 *  they lie fallen and how deep into it (m), and how high a stone flies over its way home (m). Kept to a band by the
 *  gate: 2.6 m deep, they lay up to the hall's back wall, and stood round as solid (world/solids.ts) they closed the
 *  court, neither way round the hall reaching the stair (`lab trials`); the lane along the hall stays clear. */
const LOST = {
  drum: 0.62, step: Math.PI / 14, firstArch: 3, lastArch: 13, spread: 4.2, deep: 0.5, arc: 1.6,
} as const;
/** how many stones the gate has lost: the pillar's two drums and cap, and the arch's from its third on */
export const LOST_STONES = 3 + LOST.lastArch - LOST.firstArch + 2;
/** Each lost stone in `w` set down where it lies fallen onto what's under it in `place` (the court's paving, the
 *  village's ground: built after the stair, so read once the ruins are built whole). Laid at half its smaller side
 *  whatever way it was turned, a stone tipped onto its side hung 10 to 20 cm over the court (round 23, Kenneth: "some
 *  rocks seem floaty"). The stair's node stands level, so a world gap is a gap in its frame. */
export function* settleFallenSteps(w: StairWake, place: Node): Generator<void, void, undefined> {
  const all = new Set<Node>(w.lost.flatMap((s) => [s.mesh, s.glow]));
  // Collect static ground candidates once over the union box of all fallen/home stones instead of re-traversing the
  // entire village scene 20 times.
  const union = new Box3();
  for (const s of w.lost) {
    for (const where of s.rests ? [s.fallen, s.home] : [s.fallen]) {
      s.mesh.position.copy(where.at);
      s.mesh.rotation.set(where.turn.x, where.turn.y, where.turn.z);
      s.mesh.updateMatrix();
      s.mesh.updateWorldMatrix(true, false);
      const b = boundsOf(s.mesh);
      b.min.y -= 1;
      union.union(b);
    }
  }
  const baseGrounds = solidsIn(place, union, all);
  for (const s of w.lost) {
    settleWith(s, s.fallen, baseGrounds);
    yield;
  }
  // (home, the drums and the cap each onto the pillar's top and the stone laid under it, in the order they're laid:
  // each drum built 2 cm short of its course stood 1 to 2 cm over the one under it)
  const homeGrounds = [...baseGrounds];
  for (const s of w.lost.filter((stone) => stone.rests)) {
    settleWith(s, s.home, homeGrounds);
    homeGrounds.push(s.mesh);
    yield;
  }
}

export function settleFallen(w: StairWake, place: Node): void {
  for (const _ of settleFallenSteps(w, place)) { /* run synchronously */ }
}

/** Stone `s` laid at `where` (its fallen or home place and turn), then `where`'s height moved by its gap to `grounds`. */
function settleWith(s: LostStone, where: { at: Vec3; turn: Vec3 }, grounds: readonly Mesh[]): void {
  s.mesh.position.copy(where.at);
  s.mesh.rotation.set(where.turn.x, where.turn.y, where.turn.z);
  s.mesh.updateMatrix();
  s.mesh.updateWorldMatrix(true, false);
  const gap = gapUnder(s.mesh, grounds);
  if (gap === null) return;
  where.at.y -= gap;
  // (laid there, for the stone laid on it next)
  s.mesh.position.y = where.at.y;
  s.mesh.updateMatrix();
  s.mesh.updateWorldMatrix(true, false);
}

/** A lost stone's flight home, as shares of its own time (0 to 1): lifted off the ground `lift` m by `lifted`,
 *  hovering and turning till `leaves`, flown home by `lands` to `over` m above its place, and settled down into it
 *  by its end; its hover's sway (rad) and how many whole turns it takes about its upright as it flies. */
export const FLIGHT = { lift: 0.55, lifted: 0.22, leaves: 0.3, lands: 0.86, over: 0.1, sway: 0.18, turns: 1 } as const;
/** the door's leaves: how thick (m), how far behind the back wall's inner face they stand (m: in the doorway, the
 *  wall's thickness round them, before the mist's first veil), how far each is drawn into its wall as the door opens
 *  (a share of the door's half width) */
const LEAF = { thick: 0.16, behind: 0.25, into: 1.08 } as const;
/** the storm's bands: how many, each one's radius (m) and how high over the landing (m), how fast each turns (rad/s:
 *  a slow turn, never a flicker), and its whole size */
const STORM = { radius: [1.1, 1.6, 2.2], high: [1.4, 2.6, 3.8], spin: [0.9, -0.6, 0.4], width: 0.55 } as const;
/** where the storm turns (the stair's frame): its foot's height over the court (m) and how far up the stair from its
 *  back wall its middle stands (m). Built at the stair's foot it turned inside its walls, seen from no shot. */
export const STORM_AT = { up: -0.4, out: 2.6 } as const;
/** the portal's swirl: how fast it turns (rad/s) and how far over the door's opening it reaches (a share) */
const PORTAL = { spin: 0.35, reach: 0.96 } as const;

/** A glow in the chamber's cold light: unlit, additive, dimmed near the camera (the glyphs' kind). */
export function coldGlow(map?: ReturnType<typeof textureFromCanvas>, color: number = CHAMBER.vein): UnlitMaterial {
  return nearGlow(new UnlitMaterial({
    map, color: new Color(color), transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false,
    side: DoubleSide,
  }));
}

/** A swirl's picture: arms of light turning out from the middle, soft, white on black (laid on additively). */
function swirlPicture(arms: number, seed: number): ReturnType<typeof textureFromCanvas> {
  const px = 256, c = canvasOf(px), cx = ctx2d(c), rng = mulberry(seed);
  cx.fillStyle = '#000';
  cx.fillRect(0, 0, px, px);
  cx.globalCompositeOperation = 'lighter';
  for (let a = 0; a < arms; a++) {
    const start = (a / arms) * TAU + rng() * 0.4;
    for (let s = 0; s < 60; s++) {
      const t = s / 60, r = t * px * 0.48, turn = start + t * 3.2;
      const x = px / 2 + Math.cos(turn) * r, y = px / 2 + Math.sin(turn) * r;
      const g = cx.createRadialGradient(x, y, 0, x, y, 10 + t * 18);
      const light = Math.round(70 * (1 - t) + 20);
      g.addColorStop(0, `rgb(${light},${light},${light})`);
      g.addColorStop(1, 'rgb(0,0,0)');
      cx.fillStyle = g;
      cx.beginPath();
      cx.arc(x, y, 10 + t * 18, 0, TAU);
      cx.fill();
    }
  }
  // (a soft core, and the edge faded to nothing so no rim of the disc is seen)
  const core = cx.createRadialGradient(px / 2, px / 2, 0, px / 2, px / 2, px * 0.2);
  core.addColorStop(0, 'rgb(120,120,120)');
  core.addColorStop(1, 'rgb(0,0,0)');
  cx.fillStyle = core;
  cx.fillRect(0, 0, px, px);
  cx.globalCompositeOperation = 'destination-in';
  const edge = cx.createRadialGradient(px / 2, px / 2, px * 0.3, px / 2, px / 2, px * 0.5);
  edge.addColorStop(0, 'rgba(255,255,255,1)');
  edge.addColorStop(1, 'rgba(255,255,255,0)');
  cx.fillStyle = edge;
  cx.fillRect(0, 0, px, px);
  return textureFromCanvas(c);
}

/** A band of wind's picture: streaks along it, faded at its two edges (u along the band, v across it). */
function streakPicture(seed: number): ReturnType<typeof textureFromCanvas> {
  const w = 256, h = 32, c = canvasOf(w, h), cx = ctx2d(c), rng = mulberry(seed);
  cx.fillStyle = '#000';
  cx.fillRect(0, 0, w, h);
  for (let k = 0; k < 40; k++) {
    const y = 4 + rng() * (h - 8), x = rng() * w, long = 30 + rng() * 90, light = Math.round(60 + rng() * 140);
    const g = cx.createLinearGradient(x, 0, x + long, 0);
    g.addColorStop(0, 'rgb(0,0,0)');
    g.addColorStop(0.5, `rgb(${light},${light},${light})`);
    g.addColorStop(1, 'rgb(0,0,0)');
    cx.fillStyle = g;
    cx.fillRect(x, y - 1, long, 2 + rng() * 2);
  }
  cx.globalCompositeOperation = 'destination-in';
  const edge = cx.createLinearGradient(0, 0, 0, h);
  edge.addColorStop(0, 'rgba(255,255,255,0)');
  edge.addColorStop(0.5, 'rgba(255,255,255,1)');
  edge.addColorStop(1, 'rgba(255,255,255,0)');
  cx.fillStyle = edge;
  cx.fillRect(0, 0, w, h);
  return textureFromCanvas(c);
}

/** A soft round glow's picture (white on black). */
export function haloPicture(): ReturnType<typeof textureFromCanvas> {
  const px = 64, c = canvasOf(px), cx = ctx2d(c);
  const g = cx.createRadialGradient(px / 2, px / 2, 0, px / 2, px / 2, px / 2);
  g.addColorStop(0, 'rgb(255,255,255)');
  g.addColorStop(0.35, 'rgb(90,90,90)');
  g.addColorStop(1, 'rgb(0,0,0)');
  cx.fillStyle = g;
  cx.fillRect(0, 0, px, px);
  return textureFromCanvas(c);
}

/** What wakes with the ruins, built into the stair's `node`. */
export function buildWake(node: Node, stone: WakeStone, plan: StairPlan): StairWake {
  const rolls = mulberry(5021), { door, pillar } = plan;
  let rng = rolls;
  const glowMaterial = coldGlow(haloPicture());
  // --- the gate's lost stones ---
  const lost: LostStone[] = [];
  const lay = (mesh: Mesh, home: Vec3, homeTurn: Vec3, w: number, h: number, rests = true): void => {
    // (fallen: lying on its side in the court or the grass beside the gate, turned any way)
    const side = rng() < 0.62 ? 1 : -1;
    const fallen = new Vec3(side * (pillar.out + 0.4 + rng() * LOST.spread), Math.min(w, h) / 2 + 0.02,
      pillar.up + 0.6 + rng() * LOST.deep);
    const turn = new Vec3(rng() < 0.5 ? Math.PI / 2 : 0, rng() * TAU, (rng() - 0.5) * 0.3);
    const glow = new Mesh(shapes.plane(Math.max(w, h) * 2.2, Math.max(w, h) * 2.2), glowMaterial);
    glow.userData.noBake = glow.userData.noMerge = true;
    glow.visible = false;
    node.add(glow);
    mesh.userData.noBake = mesh.userData.noMerge = true;
    lost.push({ mesh, glow, fallen: { at: fallen, turn }, home: { at: home, turn: homeTurn }, rests });
  };
  // (the east pillar's two top drums and its cap: whole again it stands as tall as the west)
  const east = pillar.out, eastTop = 0.32 + pillar.tall[1];
  for (let k = 0; k < 2; k++) {
    const mesh = stone.block(node, stone.stone, pillar.side - 0.02, LOST.drum - 0.02, pillar.side - 0.02, 0, 0, 0,
      { whole: true, wear: 1, round: 0.055 });
    lay(mesh, new Vec3(east, eastTop + (k + 0.5) * LOST.drum, pillar.up), new Vec3(0, (rng() - 0.5) * 0.05, 0),
      pillar.side, LOST.drum);
  }
  const capAt = eastTop + 2 * LOST.drum + 0.12;
  const cap = new Mesh(stone.cap(), stone.stone);
  cap.castShadow = cap.receiveShadow = true;
  node.add(cap);
  lay(cap, new Vec3(east, capAt, pillar.up), new Vec3(0, 0, 0), pillar.side + 0.22, 0.24);
  // (the arch's ring on from the west springing's two stones over to the east pillar: its third stone too, which
  // the springing leaves out asleep as it would hang over nothing, and which was never laid, a gap in the arch made
  // whole. It rolls its own numbers, so every other stone lies as it did)
  // (fourteen stones to the half circle, the last set down on the east cap as the first is on the west: stepped by
  // 0.22 the ring ended short of the pillar, and its last stone stood 26 cm over the cap)
  const third = LOST.firstArch - 1;
  const spring = 0.32 + pillar.tall[0] + 0.24;
  for (let v = third; v <= LOST.lastArch; v++) {
    rng = v === third ? mulberry(5077) : rolls;
    const a = Math.PI - (v + 0.5) * LOST.step;
    // (at least as wide as its share of the ring: at the crown the stones lie 0.55 m apart, and at 0.5 m wide showed
    // the sky. Every other one stands 1 cm in, front and back, so where two overlap no two faces lie in one plane)
    const share = LOST.step * pillar.out * Math.hypot(Math.sin(a), Math.cos(a) * 0.55);
    const wide = Math.max(0.5, share + 0.02);
    const deep = pillar.side - 0.06 - (v % 2) * 0.02;
    const mesh = stone.block(node, stone.stone, wide, 0.42, deep, 0, 0, 0, { whole: true, wear: 1, round: 0.045 });
    lay(mesh, new Vec3(Math.cos(a) * pillar.out, spring + 0.21 + Math.sin(a) * pillar.out * 0.55, pillar.up),
      new Vec3(0, 0, a - Math.PI / 2), wide, 0.42, v === LOST.lastArch);
  }
  // --- the sunken door: two leaves behind the arch, a seal where they meet ---
  const leafZ = plan.back - LEAF.behind, leafHigh = door.jamb + door.half + 0.25;
  const leaves = [-1, 1].map((side) => {
    const leaf = stone.block(node, stone.stone, door.half + 0.04, leafHigh, LEAF.thick, side * (door.half / 2 + 0.01),
      plan.foot + leafHigh / 2, leafZ, { whole: true });
    // (carved: two sunk panels in raised borders, the order's mark in the upper one)
    leaf.geometry = joinStone([leaf.geometry,
      raisedBorder({ w: door.half * 0.56, h: leafHigh * 0.3 }, LEAF.thick / 2 - 0.004, 1).translate(0, -leafHigh * 0.27, 0),
      raisedBorder({ w: door.half * 0.56, h: leafHigh * 0.34 }, LEAF.thick / 2 - 0.004, 1).translate(0, leafHigh * 0.14, 0),
      emblem(0.1).translate(side * 0.1, leafHigh * 0.2, LEAF.thick / 2 - 0.006)]);
    leaf.userData.noBake = leaf.userData.noMerge = true;
    leaf.userData.side = side;
    return leaf;
  }) as [Mesh, Mesh];
  const seal = coldGlow(sealPicture());
  const sealMesh = new Mesh(shapes.circle(0.34, 28), seal);
  sealMesh.position.set(0, plan.foot + door.jamb * 0.62, leafZ + LEAF.thick / 2 + 0.03);
  sealMesh.userData.noBake = sealMesh.userData.noMerge = true;
  node.add(sealMesh);
  const lock = new Vec3(0, plan.foot + door.jamb * 0.62, leafZ + LEAF.thick / 2 + 0.04);
  // --- the portal's swirl in the doorway, behind where the leaves stand ---
  const portalMaterial = coldGlow(swirlPicture(5, 77));
  const portal = new Mesh(shapes.circle(door.half * PORTAL.reach * 1.6, 40), portalMaterial);
  portal.position.set(0, plan.foot + door.jamb * 0.7, leafZ - 0.08);
  portal.userData.noBake = portal.userData.noMerge = true;
  node.add(portal);
  // --- the storm over the stair's foot ---
  const storm = new Node();
  storm.name = 'ruins storm';
  storm.position.set(0, STORM_AT.up, plan.back + STORM_AT.out);
  const stormMaterial = coldGlow(streakPicture(91), 0xbfefff);
  const bands = STORM.radius.map((radius, i) => {
    const band = new Mesh(shapes.cylinder(radius, radius * 0.82, STORM.width, 40, 1, true), stormMaterial);
    band.position.y = STORM.high[i];
    band.rotation.x = (i - 1) * 0.16;
    band.userData.noBake = band.userData.noMerge = true;
    storm.add(band);
    return band;
  });
  node.add(storm);
  // --- the key: its metal lit as metal, its runes glowing cold, about its middle ---
  const keyMetalMaterial = keyMetal(), keyRunesMaterial = coldGlow(undefined, CHAMBER.vein);
  const keyNode = new Node();
  keyNode.name = 'sunken key';
  keyNode.rotation.order = 'YXZ';
  for (const part of keyParts(keyMetalMaterial, keyRunesMaterial)) {
    part.position.x = -KEY_SIZE.long * 0.5;
    part.castShadow = false;
    part.userData.noBake = part.userData.noMerge = true;
    part.updateMatrix();
    keyNode.add(part);
  }
  const halo = new Mesh(shapes.plane(0.36, 0.36), glowMaterial);
  halo.userData.noBake = halo.userData.noMerge = true;
  keyNode.add(halo);
  keyNode.visible = false;
  node.add(keyNode);
  return {
    lost, leaves, seal, portal: { mesh: portal, material: portalMaterial }, storm: { node: storm, bands, material: stormMaterial },
    key: { node: keyNode, metal: keyMetalMaterial, runes: keyRunesMaterial, halo }, lock, plan,
  };
}

/** The seal's picture: a ring of light with a rune in it and a keyhole at its middle. */
function sealPicture(): ReturnType<typeof textureFromCanvas> {
  const px = 128, c = canvasOf(px), cx = ctx2d(c), mid = px / 2;
  cx.fillStyle = '#000';
  cx.fillRect(0, 0, px, px);
  cx.strokeStyle = cx.fillStyle = '#fff';
  cx.lineWidth = 5;
  cx.beginPath();
  cx.arc(mid, mid, px * 0.44, 0, TAU);
  cx.stroke();
  cx.lineWidth = 3;
  cx.beginPath();
  cx.arc(mid, mid, px * 0.36, 0, TAU);
  cx.stroke();
  // (eight ticks round it, a rune's marks)
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    cx.beginPath();
    cx.moveTo(mid + Math.cos(a) * px * 0.36, mid + Math.sin(a) * px * 0.36);
    cx.lineTo(mid + Math.cos(a) * px * 0.44, mid + Math.sin(a) * px * 0.44);
    cx.stroke();
  }
  // (the keyhole: a round and a slot under it)
  cx.beginPath();
  cx.arc(mid, mid - 6, 9, 0, TAU);
  cx.fill();
  cx.fillRect(mid - 4, mid - 6, 8, 26);
  return textureFromCanvas(c);
}

const _toward = new Vec3();

/** How far stone `i` of `n` is home, by the whole of their rebuilding (one number) or by its own (a list). */
const stoneShare = (stones: WakeLook['stones'], i: number): number =>
  (typeof stones === 'number' ? stones : stones[i] ?? 0);

/** Eased in and out (0 to 1). */
const smooth = (t: number): number => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};
/** Eased in and out more softly at both ends (0 to 1): a body's start and stop. */
const softer = (t: number): number => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * c * (c * (c * 6 - 15) + 10);
};
/** `t`'s share of the way from `a` to `b` (0 before, 1 after). */
const within = (t: number, a: number, b: number): number => Math.max(0, Math.min(1, (t - a) / (b - a)));

const _from = new Vec3(), _to = new Vec3();
/** Where lost stone `s` is, `k` of the way through its flight (`FLIGHT`), into its mesh's place and turn. */
function flight(s: LostStone, k: number, seed: number): void {
  const lifted = softer(within(k, 0, FLIGHT.lifted)), along = softer(within(k, FLIGHT.leaves, FLIGHT.lands));
  const settled = softer(within(k, FLIGHT.lands, 1));
  // (from over where it lay, lifted, to a little over its home, then down into it)
  _from.copy(s.fallen.at).setY(s.fallen.at.y + FLIGHT.lift * lifted);
  _to.copy(s.home.at).setY(s.home.at.y + FLIGHT.over * (1 - settled));
  const at = s.mesh.position.copy(_from).lerp(_to, along);
  at.y += Math.sin(Math.PI * along) * LOST.arc;
  // (hovering it sways, turning a little as if found by the light; flying it turns over to how it's laid home)
  const hover = Math.sin(Math.PI * within(k, FLIGHT.lifted * 0.5, FLIGHT.leaves + 0.1));
  const sway = FLIGHT.sway * hover * Math.sin(k * 9 + seed);
  const turnBy = (from: number, to: number): number => from + (to - from) * along;
  s.mesh.rotation.set(
    turnBy(s.fallen.turn.x, s.home.turn.x) + sway,
    turnBy(s.fallen.turn.y, s.home.turn.y) + FLIGHT.turns * TAU * along * (seed % 2 ? 1 : -1),
    turnBy(s.fallen.turn.z, s.home.turn.z) + sway * 0.6,
  );
}

/** A moving part's matrix made from its place, turn and size: the village freezes all it builds (`standStill` in
 *  world/props.ts), the stair with it, and a part placed without it stands where it was built. */
const placed = (part: Node): void => part.updateMatrix();

/** The wake as `look` has it now, `t` the clock (s) its turning is read off, the camera's place `eye` (the world)
 *  for its glows to face. */
export function lookWake(w: StairWake, look: WakeLook, t: number, eye: Vec3 | null): void {
  // (the lost stones, each on an arc from where it fell to its home, turning as it flies; its glow while it does)
  w.lost.forEach((s, i) => {
    const k = stoneShare(look.stones, i);
    flight(s, k, i);
    const at = s.mesh.position;
    placed(s.mesh);
    const flying = k > 0.001 && k < 0.97;
    s.glow.visible = flying;
    if (flying) {
      s.glow.position.copy(at);
      if (eye) s.glow.lookAt(_toward.copy(eye));
      placed(s.glow);
    }
  });
  // (the glows on the flying stones: the halo material's, bright while any flies)
  const flying = w.lost.some((s) => s.glow.visible);
  const halo = w.key.halo.material as UnlitMaterial;
  halo.opacity = Math.max(flying ? 0.55 : 0, look.key ? KEY_GLOW.halo * look.key.glow : 0);
  // (the door: its leaves drawn apart into the walls)
  const open = smooth(look.open);
  for (const leaf of w.leaves) {
    const side = leaf.userData.side as number;
    leaf.position.x = side * (w.plan.door.half / 2 + 0.01 + open * w.plan.door.half * LEAF.into);
    leaf.visible = open < 0.999;
    placed(leaf);
  }
  w.seal.opacity = 0.9 * look.seal * (1 - open);
  // (the portal: blooming, turning slowly)
  w.portal.material.opacity = 0.85 * look.portal;
  w.portal.mesh.visible = look.portal > 0.001;
  w.portal.mesh.rotation.z = t * PORTAL.spin;
  const bloom = 0.6 + 0.4 * smooth(look.portal);
  w.portal.mesh.scale.set(bloom, bloom, 1);
  placed(w.portal.mesh);
  // (the storm: its bands turning, rising as it gathers)
  w.storm.node.visible = look.storm > 0.001;
  w.storm.material.opacity = look.storm;
  w.storm.bands.forEach((band, i) => {
    band.rotation.y = t * STORM.spin[i];
    const grow = 0.7 + 0.3 * smooth(look.storm);
    band.scale.set(grow, 1, grow);
    placed(band);
  });
  // (the key: where it floats, turned in the lock, its halo facing the eye)
  w.key.node.visible = look.key !== null;
  if (look.key) {
    w.key.node.position.copy(look.key.at);
    // (YXZ: round the upright, then about its shaft)
    w.key.node.rotation.set(look.key.roll, look.key.yaw, 0, 'YXZ');
    w.key.runes.opacity = KEY_GLOW.base + KEY_GLOW.runes * look.key.glow;
    placed(w.key.node);
    if (eye) w.key.halo.lookAt(_toward.copy(eye));
    placed(w.key.halo);
  }
}

/** The wake all asleep (the ruins dormant) or all awake. */
export const wakeAll = (awake: boolean): WakeLook => {
  const k = awake ? 1 : 0;
  return { life: k, runes: k, rubble: k, lanterns: k, stones: k, seal: 0, open: k, portal: k, storm: 0, key: null };
};

/** The ruins' wake as the game has it, read each frame by the ruins' updater (world/places/ruins.ts): the cutscene's
 *  look while it plays (game/ruinsWake.ts), else whether the door is open (game/trialsQuest.ts's `ruinsOpen`, set
 *  as it loads; till then the profile's), and the camera's place for the glows to face. */
export const RUINS_WAKE: {
  look: WakeLook | null; isOpen: () => boolean; eye: Vec3 | null;
  /** the cutscene's frame (game/ruinsWake.ts), run by the ruins' updater while the village is drawn */
  tick: ((dt: number) => void) | null;
  /** where each lost stone lies fallen, in the world (for the dust as it lifts) */
  fallen: Vec3[] | null;
  /** the stair as built (for a harness: `lab ruinswake` reads its glows, lanterns and wake) */
  stair: Stair | null;
  /** the ruins' lanterns' glass in the order they light, nearest the stair first (places/ruins.ts) */
  lamps: Mesh[] | null;
} = { look: null, isOpen: () => false, eye: null, tick: null, fallen: null, stair: null, lamps: null };
