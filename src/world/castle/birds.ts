// The castle's birds: Needle, Wren's falcon, on Wren's fist till she's sent up to ring the ward and comes back to it; and
// the ravens, who peck about the ward, hop off from whoever walks near, and take to the walls when he comes too close.
import { hearBird, type BirdCue } from '../../core/sounds/falconry';
import { FALCON_AT, type WardSpot } from '../../data/castle';
import { fromWalls, groundAt } from '../../data/castlePlan';
import { Euler, Quat, Vec3, type Node } from '../../engine/api/index.ts';
import { G } from '../../state';
import { clamp, damp, lerp, mulberry, TAU } from '../../util';
import { stands } from '../walkPath';
import { FIST, TO_HAND } from './fist';
import { clearOfTeam } from './freightRoute';
import { birdSteps, PEREGRINE, RAVEN, type Bird } from './plumage';
import { isBuilt } from './wardWays';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** a wing closing: turned back along her and down her flank (rad), and how nearly shut it is as the folded one (plumage.ts)
 *  takes its place */
const FOLDED = { back: 1.68, down: 1.12, till: 0.27 };
const ALONG = new Vec3(0, 0, 1), UPWARD = new Vec3(0, 1, 0);
const _turn = new Quat(), _open = new Euler();

/** The wings folded along the body (`open` 0) or spread and beating (1), `beat` their stroke's angle (rad). */
function wing(bird: Bird, open: number, beat: number, lag = 0, brake = 0): void {
  const lift = clamp((open - 0.23) * 1.38, 0, 1);
  bird.feet.rotation.x = lift * (1 - brake) * 1.39;
  bird.tail.scale.x = 0.78 + open * (0.41 + 0.24 * beat + brake * 0.73);
  bird.tail.rotation.x = 0.11 + (0.13 + 0.53 * brake - beat * 0.17) * open;
  bird.tail.scale.z = 0.71 + open * 0.29;
  for (const { near, far, folded, side } of bird.wings) {
    folded.visible = open < FOLDED.till;
    near.visible = !folded.visible;
    near.scale.set(0.54 + open * 0.46, 1, lerp(0.58, 1, open));
    // (folded, a wing lies down her flank with its tip over the tail: laid flat on her back, two stood out behind her)
    near.position.set(side * lerp(0.084, 0.055, open), lerp(0.006, 0.035, open), lerp(0.052, 0.07, open));
    near.quaternion.setFromAxisAngle(ALONG, side * -FOLDED.down).multiply(_turn.setFromAxisAngle(UPWARD, side * FOLDED.back))
      .slerp(_turn.setFromEuler(_open.set(lag * 0.14, side * 0.1, side * beat)), open);
    far.rotation.set(-0.08 * lag, side * lerp(0.18, 0.21 + Math.max(0, lag) * 0.44, open),
      side * (0.4 * beat - lag * 0.53) * open);
    far.scale.x = lerp(0.7, 1 - Math.max(0, lag) * 0.16, open);
  }
  bird.body.position.y = 0.17 - 0.025 * lift;
  bird.body.rotation.x = lerp(-0.82, -0.045 - 0.4 * brake, open);
}

/** what the birds are told each frame: where he stands, his feet's height with it */
type Hero = { x: number; y: number; z: number };
type Sound = (cue: BirdCue, from: Vec3) => void;

function continuous(previous: number, t: number, dt: number): boolean {
  return dt > 0 && dt <= 0.15 && t > previous && Math.abs(t - previous - dt) < 0.025;
}

export interface Birds { update(dt: number, t: number, hero: Hero): void; /** where Needle is */ needle: Vec3 }

/** Needle's flight (s): the crossing from the block and the two rings, where, how high and how wide. She climbs
 *  in the court between the keep and the wall, and is over both before her rings widen. */
const NEEDLE = { crossing: 1.46, flies: 16, x: 26.8, z: -21.6, high: 29.5, wide: 17 };
/** her block's top (m), where she sits till Wren's there, and how far round from the way Wren faces she looks (rad) */
const BLOCK_TOP = 1.105, LOOKS = -0.35;

/** Needle on the fist, and up over the ward and back to it. */
function studioFalcon(): Bird {
  const steps = birdSteps(PEREGRINE);
  let next = steps.next();
  while (!next.done) next = steps.next();
  return next.value;
}

export function needle(parent: Node, bird = studioFalcon(), sound?: Sound): { update(t: number, dt: number): void; at: Vec3 } {
  bird.root.name = 'Needle';
  bird.head.name = 'falcon head';
  parent.add(bird.root);
  // (`home`: the fist, wherever Wren has walked with it)
  FIST.held = false;
  FIST.call = 0;
  FIST.away = false;
  FIST.airborne = false;
  FIST.whistle = 0;
  FIST.feed = 0;
  const block = V(FALCON_AT.x, groundAt(FALCON_AT.x, FALCON_AT.z) + BLOCK_TOP, FALCON_AT.z);
  const home = block.clone();
  const at = home.clone();
  const start = block.clone();
  let launch = 0;
  let crossing = false, flying = false, elapsed = 0, onDuty = false, divert = false;
  let ready = true;
  let previous = -Infinity, last = 0, calling = false, breath = -Infinity;
  const place = (k: number, out: Vec3): Vec3 => {
    if (crossing) {
      // The block is behind Wren. Pass outside her left shoulder in both directions.
      out.copy(start).lerp(home, k * k * (3 - 2 * k));
      const arc = Math.sin(Math.PI * k);
      out.x += 1.34 * arc * Math.sin(launch + 1.03);
      out.z += 1.34 * arc * Math.cos(launch + 1.03);
      out.y += 1.12 * arc;
      return out;
    }
    // (up in a widening ring round the ward's middle, and down again; off the fist and back onto it)
    const [fromX, fromZ] = [home.x - NEEDLE.x, home.z - NEEDLE.z];
    const ring = Math.atan2(fromZ, fromX) - k * TAU * 2;
    const up = Math.sin(Math.PI * k) ** 0.7;
    const off = Math.min(1, k / 0.16, (1 - k) / 0.16);
    const ease = off * off * (3 - 2 * off);
    // Climb lengthwise along the strip between the new keep and the east wall before circling out.
    const wide = lerp(2.65, NEEDLE.wide, up ** 4);
    const long = lerp(Math.hypot(fromX, fromZ), NEEDLE.wide, up ** 4);
    out.set(lerp(home.x, NEEDLE.x + Math.cos(ring) * wide, ease), home.y + NEEDLE.high * up * ease, lerp(home.z, NEEDLE.z + Math.sin(ring) * long, ease));
    // Push off in the direction of the offered arm. Come in from in front of her on the return.
    const forward = k < 0.5 ? launch : FIST.held || divert ? FIST.facing : -1.5;
    const stride = 6.8 * off * (1 - off) ** 2;
    out.x += stride * Math.sin(forward);
    out.z += stride * Math.cos(forward);
    out.y += 0.65 * stride;
    return out;
  };
  const ahead = V(0, 0, 0);
  bird.root.position.copy(home);
  let facing = -0.9;
  return {
    at,
    update(t, dt) {
      // Use Wren's pose, including the break between the two pinches.
      // A jump into the middle of the action never plays missed breaths.
      const live = continuous(previous, t, dt);
      previous = t;
      const phase = FIST.whistle;
      if (phase <= 0 || phase < last || phase - last > 0.06 || (!live && dt !== 0)) calling = false;
      if (live && !last && phase > 0 && phase < 0.06) calling = true;
      if (live && calling && FIST.held) {
        if (last < 0.235 && phase >= 0.235) {
          breath = t;
          sound?.('first', FIST.at);
        }
        // The two contacts are 0.8 s apart. Her hand can pause in the
        // gap while she talks, long enough for Needle to be back already.
        if (last < 0.435 && phase >= 0.435 && t - breath < 1.08) sound?.('second', FIST.at);
      }
      last = phase;
      const perch = FIST.held ? FIST.at : block;
      const changed = onDuty !== FIST.held;
      onDuty = FIST.held;
      // She can lose the glove partway down. Keep the last approach until she is low enough
      // to peel off towards the block. Moving the whole flight with the perch jumped four metres.
      if (changed && flying && !crossing) divert = true;
      // A conversation sets the phase to zero. Only the start of a new whistle
      // gives another release, even if the entire flight passed while talking.
      if (FIST.whistle > 0 && FIST.whistle < 0.3) ready = true;
      const release = !flying && ready && FIST.whistle >= 0.3;
      if (release || (changed && (!flying || crossing)) || (divert && elapsed >= NEEDLE.flies * 0.92)) {
        start.copy(at);
        launch = FIST.facing;
        crossing = !release;
        divert = false;
        ready = false;
        flying = true;
        elapsed = 0;
        if (live && (crossing || calling)) sound?.('launch', at);
      }
      const duration = crossing ? NEEDLE.crossing : NEEDLE.flies;
      const before = elapsed;
      if (flying) {
        elapsed += dt;
        if (elapsed >= duration) flying = crossing = false;
      }
      const k = elapsed / duration;
      // Keep her first ring independent of Wren's walk. Pick up the moving glove on the descent.
      if (flying && !crossing) {
        if (!divert) home.copy(start).lerp(perch, clamp((k - 0.48) / 0.33, 0, 1));
      }
      else home.copy(perch);
      // The glove rises on approach. Keep Wren outside until the feet land.
      FIST.airborne = flying;
      FIST.away = flying && k < 0.7;
      FIST.call = flying ? clamp((k - 0.7) / 0.08, 0, 1) : damp(FIST.call, 0, 3, dt);
      if (!flying) {
        at.copy(home);
        const offer = clamp((FIST.feed - 0.12) / 0.196, 0, 1) * clamp((0.91 - FIST.feed) / 0.24, 0, 1);
        const back = (FIST.held ? FIST.facing + lerp(LOOKS, TO_HAND, offer) : -0.9) - facing;
        facing += damp(0, Math.atan2(Math.sin(back), Math.cos(back)), 6, dt);
        bird.root.position.copy(home);
        bird.root.rotation.set(0, facing, 0);
        // (a rouse of her feathers now and then)
        const rouse = Math.max(0, Math.sin(t * 0.7) - 0.94) / 0.06;
        const crouch = clamp((FIST.whistle - 0.14) / 0.16, 0, 1);
        wing(bird, rouse * 0.22 + crouch * 0.1, 0.3);
        bird.body.position.y += 0.005 * Math.sin(t * 3.1) - 0.029 * Math.sin(crouch * Math.PI);
        bird.body.rotation.x += 0.19 * crouch + 0.14 * rouse;
        bird.tail.rotation.y = 0.086 * Math.sin(t * 1.73);
        bird.head.rotation.set(-bird.body.rotation.x, damp(bird.head.rotation.y,
          0.42 * Math.round(Math.sin(t * 0.9) * 1.4), 18, dt), 0.17 * Math.sin(t * 2.1) * rouse);
        if (offer) {
          const peck = clamp((FIST.feed - 0.44) / 0.074, 0, 1) * clamp((0.68 - FIST.feed) / 0.09, 0, 1);
          bird.body.position.y = lerp(bird.body.position.y, 0.16, peck);
          bird.body.rotation.x = lerp(bird.body.rotation.x, -0.49, peck);
          bird.head.rotation.x = 0.21 * offer + 0.29 * peck - bird.body.rotation.x;
          bird.head.rotation.y *= 1 - offer;
        }
        return;
      }
      place(k, at);
      if (live) {
        if (!crossing && before < 1.42 && elapsed >= 1.42) sound?.('cry', at);
        const brakeAt = duration - (crossing ? 0.27 : 0.64);
        if (before < brakeAt && elapsed >= brakeAt) sound?.('land', at);
      }
      place(Math.min(1, k + 0.012), ahead);
      bird.root.position.copy(at);
      const dx = ahead.x - at.x, dz = ahead.z - at.z;
      if (Math.hypot(dx, dz) > 1e-4) {
        const change = Math.atan2(dx, dz) - facing;
        facing += damp(0, Math.atan2(Math.sin(change), Math.cos(change)), 9, dt);
      }
      const open = clamp(Math.min(k, 1 - k) / (crossing ? 0.17 : 0.03), 0, 1);
      // (she beats as she climbs, and holds her wings out as she comes round and down)
      const works = 0.12 + 0.88 * clamp(Math.max(0.49 - k, k - 0.89) / 0.06, 0, 1);
      const brake = clamp((k - 0.9) * 12, 0, 1);
      const stroke = t * 15 + 0.23 * Math.sin(t * 15);
      wing(bird, open, 0.1 + 0.69 * works * Math.sin(stroke), works * Math.cos(stroke), brake);
      bird.tail.rotation.y = -open * 0.22;
      bird.body.position.y += 0.019 * open * works * Math.cos(stroke);
      bird.body.rotation.x += clamp((at.y - ahead.y) * 0.54, -0.28, 0.25) * open;
      bird.root.rotation.set(0, facing, -0.35 * open * (1 - Math.abs(2 * k - 1)));
      bird.head.rotation.set(-bird.body.rotation.x, damp(bird.head.rotation.y, 0, 10, dt), 0);
    },
  };
}

/** where the ravens come down to peck, and where on the walls each goes */
const PECKS: readonly WardSpot[] = [[-3.4, -4.2], [5.4, -4.4], [-14, -6.2], [7.4, 9.2], [-1.5, 4.5], [16.4, -11.6], [3.2, 13.4]];
/** he's hopped away from within this far of him, and flown from within this; how far over or under one he's nowhere near
 *  it, and how clear of him the merlon it goes to is (m) */
const SHY = { hops: 3.6, flies: 2.1, level: 2.4, clear: 7 };
/** a canary's: the ravens told he's a kilometre off, as they were (`Company.heroPosition`) */
export const RAVENS_CANARY = { blind: false };
/** how long a flight takes and how long one stays up on the wall (s) */
const WALLED = 9;
const pecking = (x: number, z: number) => fromWalls(x, z) > 1.8 && !isBuilt(x, z, 0.4) &&
  clearOfTeam(x, z) && stands(x, z, 0.22, false);

/** A raven of the ward's. */
function raven(parent: Node, bird: Bird, seed: number, perches: readonly Vec3[], taken: Vec3[],
  sound: Sound): (dt: number, t: number, hero: Hero) => void {
  const rng = mulberry(seed);
  bird.root.name = 'raven';
  parent.add(bird.root);
  const [firstX, firstZ] = PECKS[seed % PECKS.length];
  const at = V(firstX, groundAt(firstX, firstZ), firstZ);
  taken.push(at);
  const clear = (x: number, z: number): boolean =>
    taken.every(other => other === at || (other.x - x) ** 2 + (other.z - z) ** 2 > 0.62 ** 2);
  const from = at.clone(), to = at.clone();
  const goal = at.clone(), jumpedFrom = at.clone();
  let duration = 2, rise = 4, peck = 0;
  let facing = rng() * TAU, flown = 1, waits = 2 + rng() * 6, hop = 1, up = false;
  /** a merlon near it, one of the nearest few he isn't by */
  const wallSpot = (hero: Hero): Vec3 => {
    const off = ({ x, z }: Vec3): number => Math.hypot(x - at.x, z - at.z);
    const near = perches
      .filter((each) => clear(each.x, each.z) && Math.hypot(each.x - hero.x, each.z - hero.z) > SHY.clear)
      .sort((a, b) => off(a) - off(b));
    return near[Math.floor(rng() * Math.min(9, near.length))].clone();
  };
  const flyTo = (place: Vec3): void => {
    from.copy(at);
    to.copy(place);
    const distance = Math.hypot(to.x - from.x, to.z - from.z);
    duration = 1.05 + distance / 9.2;
    rise = 4.1 + distance * 0.065;
    peck = 0;
    flown = 0;
    hop = 1;
    facing = Math.atan2(to.x - from.x, to.z - from.z);
  };
  return (dt, t, hero) => {
    if (flown < 1) {
      flown = Math.min(1, flown + dt / duration);
      const ease = flown * flown * (3 - 2 * flown);
      at.lerpVectors(from, to, ease);
      at.y += Math.sin(Math.PI * flown) * rise;
      wing(bird, clamp(Math.min(flown, 1 - flown) / 0.08, 0, 1), 0.15 + 0.6 * Math.sin(t * 17 + seed),
        Math.cos(t * 17 + seed), clamp((flown - 0.84) * 7, 0, 1));
      bird.tail.rotation.y = 0.075 * Math.sin(t * 3 + seed) * Math.sin(Math.PI * flown);
      bird.body.rotation.x += (to.y > from.y ? -0.31 : 0.23) * Math.sin(Math.PI * flown);
      bird.head.rotation.set(-bird.body.rotation.x * 0.75, damp(bird.head.rotation.y, 0, 14, dt), 0);
      goal.copy(at);
    } else {
      const met = Math.abs(hero.y - at.y) < SHY.level && !RAVENS_CANARY.blind;
      const near = met ? Math.hypot(hero.x - at.x, hero.z - at.z) : Infinity;
      waits -= dt;
      // (from the ground, or along the wall as he comes by on its walk)
      if (near < SHY.flies) {
        sound('raven', at);
        up = true;
        waits = WALLED + rng() * 6;
        flyTo(wallSpot(hero));
      } else if (up && waits < 0) {
        const spot = PECKS[Math.floor(rng() * PECKS.length)];
        waits = 1;
        const x = spot[0] + rng() - 0.5, z = spot[1] + rng() - 0.5;
        if (Math.hypot(hero.x - x, hero.z - z) > 5 && pecking(x, z) && clear(x, z)) {
          up = false;
          waits = 14 + rng() * 14;
          flyTo(V(x, groundAt(x, z), z));
        }
      } else if (!up && hop >= 1 && (near < SHY.hops || rng() < dt * 0.45)) {
        // (a hop: away from him, or on to the next crumb)
        const way = near < SHY.hops ? Math.atan2(at.x - hero.x, at.z - hero.z) : facing + (rng() - 0.5) * 2.2;
        const far = 0.22 + rng() * 0.12;
        facing = way;
        jumpedFrom.copy(at);
        goal.set(at.x + Math.sin(way) * far, at.y, at.z + Math.cos(way) * far);
        if (clear(goal.x, goal.z) && pecking(goal.x, goal.z)) hop = 0;
        else facing += Math.PI;
      }
      if (hop < 1) {
        hop = Math.min(1, hop + dt / 0.24);
        at.lerpVectors(jumpedFrom, goal, hop * hop * (3 - 2 * hop));
        if (!up) at.y += Math.sin(Math.PI * hop) * 0.09;
      }
      const jump = Math.sin(hop * Math.PI);
      wing(bird, 0.24 * jump, 0.46);
      const pecks = !up && hop >= 1 && Math.sin(t * 0.8 + seed * 2) > 0.1;
      peck = damp(peck, pecks ? Math.max(0, Math.sin(t * 5.5 + seed)) : 0, 19, dt);
      bird.body.rotation.x = -0.45 + peck * 0.935 + jump * 0.14;
      bird.body.position.y -= 0.027 * peck;
      bird.tail.rotation.x += 0.18 * peck;
      bird.tail.rotation.y = Math.sin(seed + t * 1.9) * 0.092;
      const watch = pecks ? 0 : 0.6 * Math.round(Math.sin(t * 1.3 + seed) * 1.3);
      bird.head.rotation.set(0.4 + peck * 0.5, damp(bird.head.rotation.y, watch, 16, dt), 0);
    }

    bird.root.position.copy(at);
    const turn = Math.atan2(Math.sin(facing - bird.root.rotation.y), Math.cos(facing - bird.root.rotation.y));
    bird.root.rotation.y += turn * Math.min(1, dt * 12);
  };
}

/** Needle and the ward's four ravens. */
export function* buildBirds(parent: Node, perches: readonly Vec3[]): Generator<void, Birds> {
  let listener: Hero | undefined, last = -Infinity;
  const sound: Sound = (cue, at) => {
    if (listener && !G.paused && G.mode === 'menu' && G.arena?.room === 'castle' && parent.visible)
      hearBird(cue, at, listener);
  };
  const falcon = needle(parent, yield* birdSteps(PEREGRINE), sound);
  const taken: Vec3[] = [];
  const ravens: ReturnType<typeof raven>[] = [];
  for (const seed of [1, 2, 4, 5]) {
    yield;
    ravens.push(raven(parent, yield* birdSteps(RAVEN), seed, perches, taken, sound));
  }
  return {
    needle: falcon.at,
    update(dt, t, hero) {
      listener = continuous(last, t, dt) ? hero : undefined;
      last = t;
      falcon.update(t, dt);
      for (const each of ravens) each(dt, t, hero);
    },
  };
}
