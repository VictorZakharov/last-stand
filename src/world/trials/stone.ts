// The Waking Stone (world/houses/trials.ts places it and lights it; data/houses/trials.ts `STONE`): a great jagged stone
// floating over a broken pedestal, veins of cold light running through it, rising and falling a hand's breadth and
// turning slowly; two rings of light orbiting it, each a fading arc with a bright head; shards of its rock floating
// round it; a swirl of runes glowing on the pedestal's top, turning; a shaft of pale light falling onto it from high
// in the roof. Everything slow: its veins wax and wane once every 4.5 s (`CHAMBER.pulse`), the rings go round in
// 15 to 25 s, and nothing flashes. What moves is kept out of the room's merge and casts no shadow (the still shadows are
// drawn once).
import {
  AdditiveBlending, Color, DoubleSide, Euler, floats, Geometry, LitMaterial, Mesh, Node, Quat, UnlitMaterial, Vec3,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { STONE } from '../../data/houses/trials';
import { CHAMBER } from '../../data/trials';
import { canvasOf, ctx2d, granite, pbrMaterialMaps, runeCircle, textureFromCanvas, veins } from '../../core/textures';
import { nearGlow } from '../../core/materials';
import { mulberry, rand, TAU } from '../../util';
import { boulderGeo, type Updater } from '../props';
import { G } from '../../state';
import { col, particles } from '../../fx/particles';
import { stoneSounds } from '../../core/sounds/stone';
import { altar, ALTAR_ROUND, SUNK } from './altar';
import { keepApart } from '../rooms';
import { OPENING, ROOF } from './shape';

/** the altar's height (m) and how far round it reaches at its foot (world/trials/altar.ts) */
export const PEDESTAL = { high: 0.95, round: ALTAR_ROUND };
/** how it stirs as he comes near (Kenneth's round 5: "the stone animates as you approach and as you Touch the stone"):
 *  within `near` m it wakes to him over `ease` s, turning faster (`spin` rad/s more) and rising `lift` m; touched, it
 *  twists a further `twist` rad and rises `rise` m over `for` s, its glow swelling once. Never faster than its veins'
 *  own slow breath, so nothing flashes. */
const STIR = { near: 6.5, far: 8, ease: 1.6, spin: 0.32, lift: 0.18 };
// (round 24, Kenneth: "they spin way too much... a lot less please": its twist 0.75 of a half turn before)
const WAKE = { twist: Math.PI * 0.2, rise: 0.4, for: 3.2 };

/** the stone's touch, from its village use (game/trialsQuest.ts): the time it was touched on the game's clock */
let touchedAt = -Infinity, wakeAsked = false;
/** The stone touched: it twists and rises in its air, its glow swelling, and grinds as it wakes. */
export function wakeStone(): void {
  wakeAsked = true;
  stoneSounds.wake();
  askTrick('spiral');
}

/**
 * How far the stone is woken (round 21, Kenneth: the chamber asleep till he first comes down, then waking to the
 * song; game/chamberWake.ts eases each; 1 is awake, as it was built): its veins' and its runes' glow, how far it has
 * risen off the altar it rests on, each shard's share of the way from its heap on the altar up into its orbit (one
 * number for all, or one a shard), its rings', the shaft of light's, and the shockwave's spread as the shards take
 * flight (0 none, rising to 1 as it spreads and fades), and the ripple of light run out over the island's floor at
 * the waking's last swell (the same).
 */
export const STONE_WAKE: {
  veins: number; afloat: number; shards: number | readonly number[]; rings: number; beam: number; shock: number;
  ripple?: number;
  /** its shards' dance (s since it began; -1: none), game/chamberWake.ts's after the beam (`DANCE`) */
  dance: number;
} = { veins: 1, afloat: 1, shards: 1, rings: 1, beam: 1, shock: 0, dance: -1 };
/** the stone as built, awake: what the Deep's reads */
const WOKEN: typeof STONE_WAKE = { veins: 1, afloat: 1, shards: 1, rings: 1, beam: 1, shock: 0, dance: -1 };
/** how many shards float round it (`lab chamberwake` reads them by name, `shard k`) */
export const SHARDS = 9;
/** how it rests asleep: its height over the altar's top (m) and how far it leans (rad about z) */
const REST = { over: 0.95, lean: 1.2 };
/** the shockwave: its reach at its widest (m) and its ring's width (m) */
const SHOCK = { reach: 9, wide: 0.5 };
/** the ripple over the floor (round 23, Kenneth: the high shot over the flagstones "needs an event synced to the
 *  song"): where it starts and how far it runs (m from the stone, out to the island's rim), its ring's width as a
 *  share of its reach, how high over the floor it's laid (m) and its brightest */
const RIPPLE = { from: 1.6, reach: 14, wide: 0.07, over: 0.2, most: 0.85 };

/**
 * Its tricks once awake (round 21: "the stone does tricks now and then; one in answer to use, and one when he comes
 * near"): its shards wound into a rising spiral round it (touched), drawn toward him and back (as he comes near), or
 * now and then (every `every` s or so) one of the idle ones: laid out in a flat ring that turns, spun up into a
 * vortex over it, flung out in a burst and drawn back, or sent to circle him (round 22, Kenneth: "spinning around the
 * character, orbits, spirals, bursts... different tricks that look cool"). Each is `for` s, eased in and out; the
 * shards spin fast, but nothing large flashes.
 */
export type Trick = 'spiral' | 'greet' | 'ring' | 'vortex' | 'burst' | 'orbit';
const TRICK = { for: 4.2, every: [22, 36] as const, ring: 2.0, spiral: { reach: 1.5, rise: 2.4, turns: 1.5 } };
/** the tricks it plays of itself now and then, one at random */
const IDLE_TRICKS: readonly Trick[] = ['ring', 'vortex', 'burst', 'orbit'];
/**
 * Its shards' dance as the beam wakes it (round 22, Kenneth: "not rock by rock: all together, much faster... spinning
 * in different ways, spinning around the character, orbits, spirals, bursts"): all off their heap at once, then each
 * phase from `at` s, blended in from the one before over `blend` s: tumbling round it on tilted rings like a
 * gyroscope's, spun up into a vortex over it, flown to him to circle him in a helix, burst out from him, and spiralled
 * home to their orbits, let go into them by `home` s. Round 23 (Kenneth: "slow the shards' flight a lot, about half
 * speed... show their journey"): every speed round and every spin half round 22's, and each let go into its orbit
 * over `lets` s, its spin eased down to its orbit's as its place is (`DANCE_SPIN`). Round 24 (Kenneth: "When you
 * interact with the stones, they spin way too much... a lot less please"): each turns about its own upright alone, a
 * slight tilt with it (`tilt`), at a quarter of round 23's rate, where it tumbled about all three.
 */
const DANCE = {
  phases: [
    { at: 0, blend: 0, what: 'gyro' }, { at: 2.5, blend: 0.7, what: 'vortex' }, { at: 5.4, blend: 1.1, what: 'helix' },
    { at: 9.7, blend: 0.25, what: 'burst' }, { at: 10.5, blend: 1.0, what: 'home' },
  ] as const,
  gyro: { reach: 1.8, speed: 2.6 }, vortex: { low: 0.7, wide: 1.9, rise: 3.4, speed: 3.25 },
  helix: { reach: 1.7, low: 0.3, rise: 2.0, speed: 1.8 }, burst: { far: 3.4 }, home: 13.7, lets: 1.6,
  /** how fast each spins as it dances (rad a second: the least, and more for every third), and its tilt's share */
  spin: 0.4, spinMore: 0.25, tilt: 0.15,
} as const;
/** For a harness (`lab chamberwake --canary home`): `snap` sets each shard's spin as round 22 did, the dance's own
 *  rate from the clock till the cutscene ends, where it snapped to its orbit's. */
export const DANCE_SPIN = { snap: false };
/**
 * How fast a shard spins past its orbit's own while the stone plays a trick (`trick`) and while it circles him as
 * he rises (`roundHim`), rad a second at the full of either, added a frame at a time and kept after, so it never
 * snaps back. Round 24 (Kenneth: "they spin way too much"): both were the game's clock times their weight, so the
 * longer the game had run the faster they spun (a minute in, some 130 rad a second as a trick came in), and their
 * rates 3 and 1.5. `old` puts that back, for a harness (`lab chamberwake --canary spin`).
 */
export const SHARD_SPIN = { trick: 0.75, roundHim: 0.4, old: false };
type DancePhase = (typeof DANCE.phases)[number]['what'];
/** how high a shard's arc off its heap rises over the straight way up (m: round 23's longer flight, 0.8 before) */
const SHARD_ARC = 1.5;
/** the middle of its shards as last drawn (the world: what the hero looks at as they dance, game/chamberWake.ts) */
export const SHARD_MIDDLE = new Vec3(STONE.x, 2.4, STONE.z);
/** the trick asked for, played from its next frame (none while it's asleep) */
let trickAsked: Trick | null = null;
/** The stone asked to play `trick` (`lab chamberwake` asks for each). */
export function askTrick(trick: Trick): void { trickAsked = trick; }
/** the trick it plays now and how far through it is (0 to 1), or null: for a harness */
export let trickNow: { trick: Trick; share: number } | null = null;
/** what draws its shards off it (Kenneth's round 15: "the rocks that float around the big rock go around you and lift
 *  you up"): the place they circle instead (his chest, in the world), and how far they've gone to it (0 to 1) */
const PULL = { to: new Vec3(), share: 0 };
/** How the stone's shards circle round the hero as he rises: each its reach from his middle (m), how high up and down
 *  him it goes (m), how much faster it goes round, and how much it grows as it comes (its size times
 *  1 + this: less than 1, it shrinks) */
// (wide of him and smaller as they come: round 15's first, close and grown, hid him from the camera)
const ROUND_HIM = { reach: [2.4, 3.3] as const, high: 1.1, faster: 2.4, grow: -0.4 };
/** The black hole the stone opens (Kenneth's round 16: "when you are a bit higher or level with rock, you get sucked
 *  into it, should be like a cool black hole effect... you get sucked out of the rock"): a sphere of black swallowing
 *  the stone, its reach (m), a disc of light spun round it, its arcs' reaches (m) and its tilt (rad), and how fast it
 *  turns at its fullest (rad/s); its veins' glow let go as it opens. */
const MAW = { round: 1.9, disc: [2.15, 2.6, 3.2] as const, tilt: 0.42, spin: 7 };
/** how far open the black hole is (0 shut, 1 open: game/trialRise.ts eases it) */
let mawOpen = 0;
/** The stone opened into its black hole `share` of the way (0: shut, the stone as ever). */
export function openMaw(share: number): void {
  mawOpen = Math.min(1, Math.max(0, share));
}

/** How the stone cracks before it bursts to throw him back out (round 19's way back, game/trialRise.ts): its cracks'
 *  glow over its veins at their fullest (the crack shell's opacity), how far its body glows more, and its shudder:
 *  how far it shakes (m) and how fast (rad/s, slow enough that nothing flickers). */
const CRACK = { glow: 0.95, body: 0.8, shake: 0.035, rate: 23 };
/** how far it has cracked (0 whole, 1 about to burst: game/trialRise.ts eases it) */
let cracked = 0;
/** How far it has cracked now (0 to 1: `lab trialshots` reads it). */
export const crackedNow = (): number => cracked;
/** The stone cracked `share` of the way to bursting (0: whole, as ever). */
export function crackStone(share: number): void {
  cracked = Math.min(1, Math.max(0, share));
}

/** The stone's shards drawn off it to circle `at` (his chest, in the world), `share` of the way there (0: round the
 *  stone, as ever; game/trialRise.ts eases it). */
export function pullShards(at: Vec3 | null, share: number): void {
  if (at) PULL.to.copy(at);
  PULL.share = share;
}

/** the stone's size (its half widths, m), how far it rises and falls (m) and in how long (s) */
const BODY = { x: 1.1, y: 1.55, z: 0.95, bob: 0.12, bobFor: 7.5 };
/** its rings: each its radius (m), its tilt (rad about x and z), how long it takes round (s, + one way, - the other) */
const RINGS: readonly (readonly [number, number, number, number])[] = [[2.15, 0.38, 0.12, 16], [2.6, -0.3, -0.34, -23]];
/** the shaft of light: its half width at its foot and at the roof (m), and how bright */
const SHAFT = { foot: 2.3, top: 1.0, opacity: 0.11 };

/** A soft picture for a fading thing: across `u` (0 to 1) as `along` says, across `v` falling off from the middle.
 *  `tall`: the shaft's (brightest low, gone at its foot and top); else a ring's arc (its tail gone, its head bright). */
function fadePicture(tall: boolean): ReturnType<typeof textureFromCanvas> {
  const w = tall ? 32 : 128, h = tall ? 128 : 8, c = canvasOf(w, h), cx = ctx2d(c), image = cx.createImageData(w, h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const u = (i + 0.5) / w, v = (j + 0.5) / h;
      const a = tall
        ? Math.max(0, 1 - (u * 2 - 1) ** 2) ** 1.5 * Math.min(1, (1 - v) * 14) * Math.min(1, v * 3) * (0.45 + 0.55 * v)
        : u ** 2.2 * Math.max(0, 1 - (v * 2 - 1) ** 2);
      const k = (j * w + i) * 4;
      image.data[k] = image.data[k + 1] = image.data[k + 2] = Math.round(255 * a);
      image.data[k + 3] = 255;
    }
  }
  cx.putImageData(image, 0, 0);
  return textureFromCanvas(c);
}

/** `g` drawn out into a great jagged stone: narrowed toward its ends, most to the point it hangs from below. */
function jagged(g: Geometry): Geometry {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), k = 1 - (y < 0 ? 0.55 * (-y) ** 1.3 : 0.3 * y ** 1.6);
    p.setXYZ(i, p.getX(i) * k, y * (y < 0 ? 1.15 : 1), p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}

/** A flat arc in x and z of `radius`, `wide` m across, over `span` rad from angle 0; u runs along it (0 its tail), or
 *  stands at 1 all round it (`even`: a ring as bright all round). */
function arc(radius: number, wide: number, span: number, segments: number, even = false): Geometry {
  const pos: number[] = [], uv: number[] = [], index: number[] = [];
  for (let k = 0; k <= segments; k++) {
    const t = k / segments, a = t * span, s = Math.sin(a), c = Math.cos(a);
    pos.push(s * (radius - wide / 2), 0, c * (radius - wide / 2), s * (radius + wide / 2), 0, c * (radius + wide / 2));
    uv.push(even ? 1 : t, 0, even ? 1 : t, 1);
    if (k < segments) index.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
  }
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(pos), 3));
  g.setAttribute('uv', floats(new Float32Array(uv), 2));
  g.setIndex(index);
  return g;
}

/** The shaft: four tapering planes crossed round its axis, from the floor to the roof. */
function shaftGeometry(): Geometry {
  const pos: number[] = [], uv: number[] = [], index: number[] = [];
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI, s = Math.sin(a), c = Math.cos(a), base = pos.length / 3;
    for (const [side, up] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
      const half = up ? SHAFT.top : SHAFT.foot;
      pos.push(c * side * half, up * (ROOF + OPENING.rise), -s * side * half);
      uv.push((side + 1) / 2, up);
    }
    index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(pos), 3));
  g.setAttribute('uv', floats(new Float32Array(uv), 2));
  g.setIndex(index);
  return g;
}

/** Where shard `k` stands in `trick` at `t`, `share` of the way through it (the stone's frame; `him` his chest in
 *  it), into `into`. */
function trickSpot(trick: Trick, k: number, t: number, share: number, him: Vec3, into: Vec3): Vec3 {
  const u = k / SHARDS;
  if (trick === 'vortex') return danceAt('vortex', k, t, him, into);
  if (trick === 'orbit') return danceAt('helix', k, t, him, into);
  if (trick === 'burst') {
    const a = u * TAU + t * 1.4, r = TRICK.ring + DANCE.burst.far * Math.sin(Math.PI * Math.min(1, share * 1.6));
    return into.set(Math.sin(a) * r, STONE.float + 0.4 * Math.sin(a * 2 + t), Math.cos(a) * r);
  }
  if (trick === 'spiral') {
    const a = (u * TRICK.spiral.turns + share) * TAU, r = TRICK.spiral.reach * (1.2 - u * 0.5);
    return into.set(Math.sin(a) * r, STONE.float - 1.2 + u * TRICK.spiral.rise, Math.cos(a) * r);
  }
  if (trick === 'ring') {
    const a = u * TAU + t * 0.6;
    return into.set(Math.sin(a) * TRICK.ring, STONE.float + 0.2, Math.cos(a) * TRICK.ring);
  }
  // (greet: gathered in a fan on his side of it, at his chest's height, bobbing)
  const fan = (u - 0.5) * 1.6, side = Math.atan2(him.x, him.z) + fan;
  return into.set(Math.sin(side) * 2.3, 1.5 + 0.25 * Math.sin(t * 1.2 + k), Math.cos(side) * 2.3);
}

const _gyro = new Vec3();
/** Where shard `k` stands in a dance's phase at `d` s (the stone's frame; `him` his chest in it), into `into`. */
function danceAt(what: DancePhase, k: number, d: number, him: Vec3, into: Vec3): Vec3 {
  const u = k / SHARDS, way = k % 2 ? 1 : -1;
  switch (what) {
    case 'gyro': {
      // (each on a ring of its own tilt, the rings themselves turning: a gyroscope's)
      const g = DANCE.gyro, a = u * TAU + d * g.speed * way, tilt = 0.35 + (k % 3) * 0.6, turn = k * 0.7 + d * 0.9;
      _gyro.set(Math.cos(a) * g.reach, 0, Math.sin(a) * g.reach);
      const y = _gyro.z * Math.sin(tilt), z = _gyro.z * Math.cos(tilt), x = _gyro.x;
      return into.set(x * Math.cos(turn) + z * Math.sin(turn), STONE.float + y, z * Math.cos(turn) - x * Math.sin(turn));
    }
    case 'vortex': {
      // (a funnel over it: narrow at its foot and wide at its top, all going round one way, fast)
      const v = DANCE.vortex, a = u * TAU * 2 + d * v.speed, r = v.low + (v.wide - v.low) * u;
      return into.set(Math.sin(a) * r, STONE.float - 1.0 + u * v.rise, Math.cos(a) * r);
    }
    case 'helix': {
      // (round him, each a turn up the one before: a helix turning about him)
      const h = DANCE.helix, a = u * TAU * 1.5 + d * h.speed;
      return into.set(him.x + Math.sin(a) * h.reach, h.low + u * h.rise, him.z + Math.cos(a) * h.reach);
    }
    case 'burst': {
      // (flung out from him, still turning)
      const h = DANCE.helix, a = u * TAU * 1.5 + d * h.speed * 0.6;
      const k01 = Math.min(1, Math.max(0, (d - DANCE.phases[3].at) / 0.8)), out = 1 - (1 - k01) ** 3;
      const r = h.reach + DANCE.burst.far * out;
      return into.set(him.x + Math.sin(a) * r, h.low + u * h.rise + out * 1.2, him.z + Math.cos(a) * r);
    }
    case 'home': {
      // (spiralled in to the stone from far out, the reach drawn in as it goes)
      const span = DANCE.home - DANCE.phases[4].at, k01 = Math.min(1, Math.max(0, (d - DANCE.phases[4].at) / span));
      const a = u * TAU + d * 1.6 * (1 - k01 * 0.6), r = 5.2 - 3.0 * k01 * k01 * (3 - 2 * k01);
      return into.set(Math.sin(a) * r, STONE.float - 0.6 + u * 1.4, Math.cos(a) * r);
    }
  }
}

const _was = new Vec3();
const _lying = new Euler();
const _lyingTurn = new Quat();
const _since = new Quat();
/** Where shard `k` dances at `d` s (the stone's frame), each phase blended in from the one before, into `into`;
 *  its weight over its orbit (0 to 1: in at once, let go into its orbit by `DANCE.home`). */
function danceSpot(k: number, d: number, him: Vec3, into: Vec3): number {
  const phases = DANCE.phases;
  let i = 0;
  while (i + 1 < phases.length && phases[i + 1].at <= d) i++;
  danceAt(phases[i].what, k, d, him, into);
  const blend = phases[i].blend, since = d - phases[i].at;
  if (i > 0 && since < blend) {
    const m = since / blend, eased = m * m * (3 - 2 * m);
    danceAt(phases[i - 1].what, k, d, him, _was);
    into.lerp(_was, 1 - eased);
  }
  const lets = Math.max(0, Math.min(1, (DANCE.home - d) / DANCE.lets));
  return lets * lets * (3 - 2 * lets);
}

/** A mote of light left behind a shard in flight, at `at` (the stone's frame). */
function trail(at: Vec3): void {
  particles.glow.spawn({
    x: STONE.x + at.x, y: at.y, z: STONE.z + at.z, vx: rand(-0.05, 0.05), vy: rand(-0.05, 0.08), vz: rand(-0.05, 0.05),
    life: rand(0.6, 1.1), size: rand(0.05, 0.08), sizeEnd: 0.01,
    color: col(CHAMBER.core, 0.8), colorEnd: col(CHAMBER.vein, 0.05), gravity: 0, drag: 0.4,
  });
}

/** What the stone gives the room: its group (by name `waking stone`) and what its lights follow. */
export interface WakingStone {
  group: Node;
  /** its veins' glow now (0 to 1), which the room's lights at the stone follow */
  pulse(): number;
}

/** The Waking Stone, its pedestal, rings, shards, runes and shaft, built into `group` (their motion into `updaters`);
 *  `floating` false builds the altar, its runes and the shaft alone (the Guardian's Deep: Kenneth's round 16, "for the
 *  battleground where the fight happens, there should not be a rock there"). */
export function buildStone(group: Node, updaters: Updater[], loose: LitMaterial, afloat = true): WakingStone {
  const rng = mulberry(8123);
  const stone = new Node();
  stone.name = 'waking stone';
  stone.position.set(STONE.x, 0, STONE.z);
  group.add(stone);
  // --- the altar: an ancient carved round in three tiers, the rune circle sunk into its top (world/trials/altar.ts) ---
  const carved = new LitMaterial({ ...pbrMaterialMaps(granite(7), 1, 1.3), map: null, vertexColors: true, roughness: 0.9 });
  const plinth = new Mesh(altar(), carved);
  plinth.name = 'altar';
  plinth.castShadow = plinth.receiveShadow = true;
  stone.add(plinth);
  // (the runes on its top: a swirl of them, turning slowly)
  const runes = nearGlow(new UnlitMaterial({
    map: runeCircle(7, 512), color: new Color(CHAMBER.vein).multiplyScalar(0.9), transparent: true,
    blending: AdditiveBlending, depthWrite: false,
  }));
  const swirl = new Mesh(shapes.plane(SUNK.round * 2, SUNK.round * 2).rotateX(-Math.PI / 2), runes);
  swirl.position.y = PEDESTAL.high - SUNK.deep + 0.008;
  stone.add(swirl);
  // --- the stone itself, floating: jagged, faceted, its veins glowing; a second weave of light over them ---
  const body = new LitMaterial({
    ...pbrMaterialMaps(granite(7), 1, 1), color: 0x2a303a, roughness: 0.6,
    emissive: CHAMBER.vein, emissiveMap: veins(41, 10), emissiveIntensity: 1.6,
  });
  const floating = new Node();
  floating.position.y = STONE.float;
  stone.add(floating);
  const shape = jagged(boulderGeo(812, 1, 1));
  const monolith = new Mesh(shape, body);
  monolith.scale.set(BODY.x, BODY.y, BODY.z);
  monolith.rotation.set(0.12, 0.4, 0.22);
  floating.add(monolith);
  const weave = nearGlow(new UnlitMaterial({
    map: veins(77, 5), color: new Color(CHAMBER.core).multiplyScalar(1.6), transparent: true, opacity: 0.5,
    blending: AdditiveBlending, depthWrite: false,
  }));
  const shell = new Mesh(shape, weave);
  shell.scale.copy(monolith.scale).multiplyScalar(1.02);
  shell.rotation.copy(monolith.rotation);
  floating.add(shell);
  // (its cracks, as it's about to burst: a second shell of light over the weave, in the weave's own look so it's no
  // pipeline of its own, held at a hundredth till it cracks so it's drawn and readied with the room)
  const crackLook = nearGlow(new UnlitMaterial({
    map: veins(19, 16), color: new Color(CHAMBER.core).multiplyScalar(4), transparent: true, opacity: 0.01,
    blending: AdditiveBlending, depthWrite: false,
  }));
  const crackShell = new Mesh(shape, crackLook);
  crackShell.name = 'cracks';
  crackShell.scale.copy(monolith.scale).multiplyScalar(1.03);
  crackShell.rotation.copy(monolith.rotation);
  floating.add(crackShell);
  // --- its black hole: a black sphere and a disc of light spun round it, inside the stone while it's shut (drawn
  // there, out of sight, so its programs are the room's from the start) ---
  const hole = new Mesh(shapes.sphere(1, 32, 20), new UnlitMaterial({ color: 0x000000 }));
  hole.name = 'black hole';
  floating.add(hole);
  const discLook = nearGlow(new UnlitMaterial({
    map: fadePicture(false), color: new Color(CHAMBER.core).multiplyScalar(3), transparent: true,
    blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  }));
  const disc = new Node();
  disc.rotation.set(MAW.tilt, 0, -MAW.tilt * 0.5);
  floating.add(disc);
  const whirl = new Node();
  disc.add(whirl);
  // (its rim: a ring of light hugging the black, always turned to the eye, as light bent round it)
  const rim = new Node();
  floating.add(rim);
  rim.add(new Mesh(arc(1.04, 0.1, TAU, 96).rotateX(Math.PI / 2), discLook));
  rim.add(new Mesh(arc(1.12, 0.05, TAU * 0.7, 72).rotateX(Math.PI / 2).rotateZ(1.3), discLook));
  MAW.disc.forEach((radius, k) => {
    const arm = new Mesh(arc(radius, 0.16 + k * 0.08, TAU * (0.62 + 0.12 * k), 72), discLook);
    arm.rotation.y = k * 2.1;
    whirl.add(arm);
  });
  // --- the rings of light orbiting it: a fading arc each, a bright bead at its head ---
  const ringLook = nearGlow(new UnlitMaterial({
    map: fadePicture(false), color: new Color(CHAMBER.core).multiplyScalar(2.2), transparent: true,
    blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  }));
  const bead = nearGlow(new UnlitMaterial({ color: new Color(CHAMBER.core).multiplyScalar(2.2) }));
  const rings = RINGS.map(([radius, tiltX, tiltZ, round]) => {
    const tilt = new Node();
    tilt.rotation.set(tiltX, 0, tiltZ);
    tilt.position.y = STONE.float;
    stone.add(tilt);
    const turn = new Node();
    tilt.add(turn);
    const span = TAU * 0.78;
    turn.add(new Mesh(arc(radius, 0.09, span, 64), ringLook));
    const head = new Mesh(shapes.sphere(0.06, 8, 6), bead);
    head.position.set(Math.sin(span) * radius, 0, Math.cos(span) * radius);
    turn.add(head);
    return { turn, round };
  });
  // --- shards of its rock floating round it, each on its own slow orbit; asleep, heaped on the altar round it ---
  const heapRng = mulberry(8161);
  const shards = Array.from({ length: SHARDS }, (_, k) => {
    const piece = new Mesh(boulderGeo(900 + k, 1, 1), body);
    piece.name = `shard ${k}`;
    const s = 0.1 + rng() * 0.14;
    piece.scale.set(s, s * (1.6 + rng()), s * 0.9);
    stone.add(piece);
    // (where it lies asleep: round the stone's foot on the altar's top, a few on others, tipped over)
    const lie = (k / SHARDS) * TAU + heapRng() * 0.5, lieR = 0.85 + heapRng() * 0.3;
    const heap = new Vec3(Math.sin(lie) * lieR, PEDESTAL.high + s * 0.55 + (k % 4 === 3 ? s * 1.1 : 0), Math.cos(lie) * lieR);
    return {
      piece, size: piece.scale.clone(), r: 1.8 + rng() * 1.2, y: STONE.float - 1.0 + rng() * 2.6, at: rng() * TAU,
      speed: (0.08 + rng() * 0.1) * (k % 3 ? 1 : -1), spin: (rng() - 0.5) * 0.6, phase: rng() * TAU,
      heap, lying: new Vec3(1.4 + heapRng(), heapRng() * TAU, 0.3 + heapRng()),
      /** how far the dance has turned it past its orbit's own spin (rad, each axis): kept after, so it never snaps */
      turned: new Vec3(),
      /** its orbit's turn as it began to rise off its heap (none while it lies there or once it's risen) */
      roseFrom: null as Quat | null,
    };
  });
  // (the shockwave as its shards take flight: a flat ring of light spreading over the altar, in the rings' own look so
  // it's no pipeline of its own, held at a hundredth till it's wanted so it's drawn and readied with the room)
  const shockLook = nearGlow(new UnlitMaterial({
    map: fadePicture(false), color: new Color(CHAMBER.core).multiplyScalar(2.2), transparent: true, opacity: 0.01,
    blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  }));
  const shock = new Mesh(arc(1, SHOCK.wide, TAU, 96), shockLook);
  shock.name = 'shockwave';
  shock.position.y = PEDESTAL.high + 0.05;
  shock.scale.setScalar(0.3);
  stone.add(shock);
  // (the ripple over the floor: a thin ring of the same light, laid on the flagstones, in the shockwave's look)
  const rippleLook = nearGlow(new UnlitMaterial({
    map: fadePicture(false), color: new Color(CHAMBER.core).multiplyScalar(2.2), transparent: true, opacity: 0.01,
    blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  }));
  const ripple = new Mesh(arc(1, RIPPLE.wide, TAU, 160, true), rippleLook);
  ripple.name = 'floor ripple';
  ripple.position.y = RIPPLE.over;
  ripple.scale.setScalar(RIPPLE.from);
  stone.add(ripple);
  if (!afloat) {
    floating.visible = false;
    for (const ring of rings) ring.turn.parent!.visible = false;
    for (const s of shards) s.piece.visible = false;
  }
  // --- the shaft of pale light falling onto it from the roof ---
  const shaftLook = nearGlow(new UnlitMaterial({
    map: fadePicture(true), color: new Color(0xb8dcff), transparent: true, opacity: SHAFT.opacity,
    blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  }));
  const shaft = new Mesh(shaftGeometry(), shaftLook);
  shaft.name = 'shaft';
  stone.add(shaft);
  keepApart(stone);
  let glow = 0, stirred = 0, turned = 0, ringTurn = 0, shardTurn = 0, near = false;
  let trick: { trick: Trick; at: number } | null = null, nextTrick = rand(...TRICK.every);
  touchedAt = -Infinity;
  const towardHim = new Vec3(), spot = new Vec3();
  updaters.push((dt, t) => {
    // (the Deep's altar and shaft are awake as built: the chamber's waking is the chamber's own)
    const wake = afloat ? STONE_WAKE : WOKEN;
    // (how near he is: woken to him within STIR.near, let go past STIR.far, eased either way)
    const p = G.player?.pos, d = p ? Math.hypot(p.x - STONE.x, p.z - STONE.z) : Infinity;
    if (!near && d < STIR.near) { near = true; stoneSounds.stir(); askTrick('greet'); }
    else if (near && d > STIR.far) near = false;
    stirred += ((near ? 1 : 0) - stirred) * Math.min(1, dt / STIR.ease);
    if (wakeAsked) { wakeAsked = false; touchedAt = t; }
    // (its waking: one swell over WAKE.for s, eased in and out)
    let swell = 0, twist = 0;
    if (touchedAt > -Infinity) {
      const w = Math.max(0, (t - touchedAt) / WAKE.for);
      if (w >= 1) { turned += WAKE.twist; touchedAt = -Infinity; }
      else { swell = Math.sin(Math.PI * w); twist = WAKE.twist * w * w * (3 - 2 * w); }
    }
    glow = 0.5 + 0.5 * Math.sin(t * TAU * CHAMBER.pulse);
    // (asleep: no tricks; awake: the one asked for, else one now and then)
    const awake = wake.veins > 0.99 && wake.afloat > 0.99;
    if (!awake) trickAsked = null;
    else {
      nextTrick -= dt;
      if (!trickAsked && !trick && nextTrick <= 0) trickAsked = IDLE_TRICKS[Math.floor(rand(0, IDLE_TRICKS.length))];
      // (one asked for while another plays waits for its end: dropped, the lab's ask came as an idle one played)
      if (trickAsked && !trick) {
        trick = { trick: trickAsked, at: t };
        trickAsked = null;
      }
    }
    const playing = trick ? Math.min(1, (t - trick.at) / TRICK.for) : 0;
    if (trick && playing >= 1) {
      trick = null;
      nextTrick = rand(...TRICK.every);
    }
    trickNow = trick && { trick: trick.trick, share: playing };
    const trickWeight = trick ? Math.sin(Math.PI * playing) ** 2 : 0;
    // (his chest, in the stone's frame: what greets him and what circles him reach for)
    if (p) towardHim.set(p.x - STONE.x, 1.3, p.z - STONE.z);
    const dancing = wake.dance >= 0 && wake.dance < DANCE.home;
    const veins = wake.veins, lifted = wake.afloat, risen = lifted * lifted * (3 - 2 * lifted);
    // (its black hole: grown out of it as it opens, the disc spun faster the wider it is, its veins let go)
    const open = mawOpen * mawOpen * (3 - 2 * mawOpen);
    hole.scale.setScalar(Math.max(0.02, MAW.round * open));
    disc.scale.setScalar(Math.max(0.02, open));
    rim.scale.setScalar(Math.max(0.02, MAW.round * open));
    if (G.camera) rim.lookAt(G.camera.position);
    rim.rotation.z += dt * 2;
    whirl.rotation.y -= dt * MAW.spin * (0.3 + 0.7 * open);
    discLook.opacity = Math.max(0.01, open);
    const crack = cracked * cracked * (3 - 2 * cracked);
    body.emissiveIntensity = (2.6 + 2.4 * glow) * (1 + 0.25 * stirred + 0.5 * swell + CRACK.body * crack) * (1 - 0.9 * open)
      * (0.02 + 0.98 * veins);
    crackLook.opacity = Math.max(0.01, CRACK.glow * crack * (1 - open));
    weave.opacity = (0.3 + 0.55 * (1 - glow)) * (1 + 0.3 * stirred) * veins;
    runes.opacity = veins;
    // (asleep it rests leaning on the altar; woken, it rises to float, its bob and stir with it)
    const aloft = STONE.float + BODY.bob * Math.sin(t * TAU / BODY.bobFor) + STIR.lift * stirred + WAKE.rise * swell;
    floating.position.y = PEDESTAL.high + REST.over + (aloft - PEDESTAL.high - REST.over) * risen;
    turned += dt * (0.09 + STIR.spin * stirred) * risen;
    floating.rotation.y = turned + twist;
    floating.rotation.z = 0.08 * swell * Math.sin(t * 1.3) + REST.lean * (1 - risen);
    // (cracking, it shudders: more as it nears bursting)
    if (crack > 0) {
      floating.position.x = CRACK.shake * crack * Math.sin(t * CRACK.rate);
      floating.position.z = CRACK.shake * crack * Math.sin(t * CRACK.rate * 1.31 + 1.7);
    } else floating.position.x = floating.position.z = 0;
    swirl.rotation.y = -t * 0.12 - turned * 0.4;
    ringTurn += dt * (1 + 1.2 * stirred + 2 * swell);
    shardTurn += dt * (1 + 0.8 * stirred + 1.5 * swell);
    const ringsUp = wake.rings * wake.rings * (3 - 2 * wake.rings);
    for (const ring of rings) {
      ring.turn.rotation.y = ringTurn * TAU / ring.round;
      ring.turn.scale.setScalar(Math.max(0.01, ringsUp));
      // (shrunk asleep, never hidden: a hidden mesh compiles nothing)
      ring.turn.parent!.visible = afloat;
    }
    // (the shockwave spreading as its shards take flight, fading as it goes)
    const spread = wake.shock;
    shock.scale.setScalar(0.3 + SHOCK.reach * spread);
    shockLook.opacity = spread > 0 && spread < 1 ? Math.max(0.01, 0.9 * (1 - spread) ** 1.5) : 0.01;
    // (the ripple running out over the floor, swelling in and fading as it nears the rim)
    const run = wake.ripple ?? 0, out = 1 - (1 - run) ** 2;
    ripple.scale.setScalar(RIPPLE.from + (RIPPLE.reach - RIPPLE.from) * out);
    rippleLook.opacity = run > 0 && run < 1
      ? Math.max(0.01, RIPPLE.most * Math.min(1, run / 0.12) * (1 - run) ** 1.2) : 0.01;
    const pulled = PULL.share, eased = pulled * pulled * (3 - 2 * pulled);
    SHARD_MIDDLE.set(0, 0, 0);
    shards.forEach((s, k) => {
      const a = s.at + shardTurn * s.speed;
      const out = 1 + 0.12 * stirred + 0.3 * swell;
      s.piece.position.set(Math.sin(a) * s.r * out, s.y + 0.18 * Math.sin(t * 0.5 + s.phase) + STIR.lift * stirred, Math.cos(a) * s.r * out);
      s.piece.rotation.set(t * s.spin + s.turned.x, t * s.spin * 0.7 + s.phase + s.turned.y, 0.3 + s.turned.z);
      // (a trick: each shard drawn to its place in it and back, `trickWeight` of the way)
      if (trick && trickWeight > 0) {
        trickSpot(trick.trick, k, t, playing, towardHim, spot);
        s.piece.position.lerp(spot, trickWeight);
        if (trick.trick !== 'ring' && trick.trick !== 'greet') {
          if (SHARD_SPIN.old) s.piece.rotation.x += trickWeight * t * 3;
          else s.turned.x += dt * SHARD_SPIN.trick * trickWeight;
        }
      }
      // (the waking's dance: drawn into it at once, let go into its orbit at its end, spinning fast, a trail behind;
      // its spin past its orbit's grows by the dance's weight, so it eases down to its orbit's as its place does)
      if (dancing) {
        const weight = danceSpot(k, wake.dance, towardHim, spot);
        s.piece.position.lerp(spot, weight);
        const fast = DANCE.spin + (k % 3) * DANCE.spinMore, way = k % 2 ? 1 : -1;
        if (DANCE_SPIN.snap) s.piece.rotation.set(t * fast * DANCE.tilt, t * fast * way + s.phase, 0.3);
        else {
          s.turned.x += dt * fast * DANCE.tilt * weight;
          s.turned.y += dt * fast * way * weight;
        }
        if (weight > 0.1 && Math.random() < dt * 24) trail(s.piece.position);
      }
      // (asleep, on its heap; woken, up off it on an arc to its orbit, a trail of light behind it as it flies)
      const share = typeof wake.shards === 'number' ? wake.shards : wake.shards[k] ?? 1;
      if (share < 1) {
        const up = share * share * (3 - 2 * share);
        spot.copy(s.heap).lerp(s.piece.position, up);
        spot.y += Math.sin(Math.PI * up) * SHARD_ARC;
        s.piece.position.copy(spot);
        // (turned from how it lies to its orbit's turn as it rose off the heap, the short way between those two, and
        // its orbit's turn since laid on top: its angles eased one by one, an orbit's turn tens of radians a minute
        // into a game spun it round many times as it rose, round 24's 39 rad a second; eased the short way to the
        // orbit's turn as it moves, the way flipped sides as the two came half a turn apart)
        _lyingTurn.setFromEuler(_lying.set(s.lying.x, s.lying.y, s.lying.z));
        if (share <= 0) {
          s.roseFrom = null;
          s.piece.quaternion.copy(_lyingTurn);
        } else {
          s.roseFrom ??= s.piece.quaternion.clone();
          _since.copy(s.roseFrom).invert().multiply(s.piece.quaternion);
          s.piece.quaternion.copy(_lyingTurn.slerp(s.roseFrom, up).multiply(_since));
        }
        if (share > 0.02 && Math.random() < dt * 30) trail(spot);
      } else s.roseFrom = null;
      SHARD_MIDDLE.add(s.piece.position);
      if (!eased) {
        s.piece.scale.copy(s.size);
        return;
      }
      // (round him instead, each on its own ring about his middle, faster: in the stone's frame, as they're its)
      const b = s.at + shardTurn * s.speed * ROUND_HIM.faster, k01 = k / (shards.length - 1);
      const r = ROUND_HIM.reach[0] + (ROUND_HIM.reach[1] - ROUND_HIM.reach[0]) * ((k * 0.37) % 1);
      const hx = PULL.to.x - STONE.x + Math.sin(b) * r, hz = PULL.to.z - STONE.z + Math.cos(b) * r;
      const hy = PULL.to.y + (k01 - 0.5) * 2 * ROUND_HIM.high * Math.sin(t * 0.7 + s.phase);
      const p = s.piece.position;
      p.set(p.x + (hx - p.x) * eased, p.y + (hy - p.y) * eased, p.z + (hz - p.z) * eased);
      // (grown as they come to him: at the stone's size they were specks round a man)
      s.piece.scale.copy(s.size).multiplyScalar(1 + ROUND_HIM.grow * eased);
      if (SHARD_SPIN.old) s.piece.rotation.y += eased * t * 1.5;
      else s.turned.y += dt * SHARD_SPIN.roundHim * eased;
    });
    SHARD_MIDDLE.multiplyScalar(1 / shards.length);
    SHARD_MIDDLE.x += STONE.x;
    SHARD_MIDDLE.z += STONE.z;
    shaftLook.opacity = SHAFT.opacity * (0.85 + 0.15 * Math.sin(t * TAU * 0.05)) * wake.beam;
  });
  return { group: stone, pulse: () => glow };
}
