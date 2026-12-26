// The castle's birds: Needle, Wren's falcon, on Wren's fist till she's sent up to ring the ward and comes back to it; and
// the ravens, who peck about the ward, hop off from whoever walks near, and take to the walls when he comes too close.
import { DoubleSide, Euler, LitMaterial, Node, Quat, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { PLACES, WARD, type WardSpot } from '../../data/castle';
import { Sculpt, taperTube } from '../../entities/models/shapes';
import { FIST } from './fist';
import { clamp, damp, lerp, mulberry, TAU } from '../../util';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** A bird's body and wings: the joints it's posed by. */
interface Bird { root: Node; body: Node; head: Node; tail: Node; feet: Node; wings: { near: Node; far: Node; side: number }[] }

/** what a bird's coloured in, and how big she is (m from beak to tail, near enough) */
interface Plumage { back: number; breast: number; crown: number; beak: number; feet: number; long: number }

const PEREGRINE: Plumage = { back: 0x4a5564, breast: 0xd9cfbd, crown: 0x2a2f38, beak: 0x3a3a3c, feet: 0xd9a92e, long: 0.44 };
const RAVEN: Plumage = { back: 0x15161c, breast: 0x1a1b22, crown: 0x15161c, beak: 0x0c0c0e, feet: 0x0c0c0e, long: 0.5 };

/** One bird, its feet at its root, looking along +z. */
function buildBird(plumage: Plumage): Bird {
  const material = (color: number, roughness = 0.6): LitMaterial => new LitMaterial({ color, roughness, side: DoubleSide });
  const falcon = plumage === PEREGRINE;
  const sheen = material(falcon ? 0x788496 : 0x28344b, 0.36);
  const ivory = material(falcon ? 0xf1e2c8 : 0x34314c, 0.41);
  const M = { back: material(plumage.back), breast: material(plumage.breast), crown: material(plumage.crown),
    beak: material(plumage.beak, 0.35), feet: material(plumage.feet), eye: material(0x050403, 0.1) };
  const root = new Node(), body = new Node(), head = new Node();
  const tail = new Node(), feet = new Node();
  body.add(tail);
  tail.position.set(0, 0.011, -0.104);
  feet.position.y = 0.107;
  root.add(feet);
  body.position.y = 0.17;
  body.rotation.x = -0.75;
  root.add(body);
  head.position.set(0, 0.03, 0.15);
  body.add(head);
  const sculpt = new Sculpt().shareCorners();
  sculpt.add(shapes.sphere(0.085, 18, 14).scale(0.86, 0.9, 1.75), M.back, body);
  sculpt.add(shapes.sphere(0.08, 18, 14).scale(0.84, 0.88, 1.6), M.breast, body, [0, -0.013, 0.018]);
  for (let i = -3; i <= 3; i++) {
    const feather = shapes.sphere(1, 8, 5).scale(0.013, 0.005, 0.108 - 0.006 * Math.abs(i));
    sculpt.add(feather, i % 2 ? M.crown : M.back, tail, [i * 0.012, 0.003, -0.092], [0.06, -i * 0.051, 0]);
  }
  sculpt.add(shapes.sphere(0.05, 16, 12), M.crown, head, [0, 0.01, 0.01]);
  sculpt.add(shapes.sphere(0.043, 14, 10), M.breast, head, [0, -0.008, 0.016]);
  // A cere, lower mandible and hooked upper bill. A raven's bill is heavier and longer.
  const bill = falcon ? 0.092 : 0.12;
  sculpt.add(shapes.sphere(1, 10, 7).scale(0.018, 0.013, 0.023), falcon ? M.feet : M.crown, head, [0, 0.004, 0.052]);
  sculpt.add(taperTube([V(0, 0.007, 0.052), V(0, 0.009, 0.064), V(0, 0.002, bill - 0.006),
    V(0, falcon ? -0.018 : -0.009, bill)], t => 0.014 * (1 - t ** 2 * 0.94), 10, 8), M.beak, head);
  sculpt.add(shapes.sphere(1, 9, 6).scale(0.013, 0.006, (bill - 0.045) * 0.45), M.crown, head,
    [0, -0.007, (0.038 + bill) / 2], [0.046, 0, 0]);
  // Flecks follow the oval breast. Long hackles catch blue light on a raven's throat.
  for (let k = 0; k < 6; k++) for (let i = -2; i <= 2; i++) {
    const a = (i + (k % 2 - 0.5) * 0.49) * 0.43, t = 0.17 * k;
    const r = Math.sqrt(1 - t * t);
    sculpt.add(shapes.sphere(1, 7, 4).scale(0.008, 0.0028, falcon ? 0.004 : 0.019),
      falcon ? M.back : (i % 2 ? sheen : ivory), body, [0.067 * r * Math.sin(a), -0.013 - 0.071 * r * Math.cos(a),
        0.018 + t * 0.128], [-0.58 * t, 0, a]);
  }
  const wings = [-1, 1].map((side) => {
    const near = new Node(), far = new Node();
    near.position.set(side * 0.055, 0.035, 0.07);
    far.position.set(side * 0.2, 0, 0);
    near.add(far);
    body.add(near);
    sculpt.add(shapes.sphere(0.1, 14, 8).scale(1.15, 0.1, 0.85), M.back, near, [side * 0.1, 0, -0.035]);
    sculpt.add(shapes.sphere(0.1, 14, 8).scale(1.6, 0.07, 0.6), M.back, far, [side * 0.13, 0, -0.045], [0, side * 0.22, 0]);
    sculpt.add(shapes.sphere(0.008, 8, 6), M.eye, head, [side * 0.036, 0.016, 0.036]);
    sculpt.add(shapes.sphere(0.0024, 6, 4), falcon ? ivory : sheen, head, [side * 0.041, 0.019, 0.041]);
    sculpt.add(shapes.sphere(0.0028, 6, 4), M.eye, head, [side * 0.013, 0.009, 0.064]);
    sculpt.add(shapes.sphere(1, 8, 5).scale(0.01, 0.0048, 0.024), sheen, head,
      [side * 0.036, 0.028, 0.025], [0.12, -side * 0.52, 0]);
    sculpt.add(shapes.cylinder(0.009, 0.006, 0.107, 7), M.feet, feet, [side * 0.03, -0.052, 0]);
    sculpt.add(shapes.sphere(1, 8, 5).scale(0.024, 0.046, 0.031), M.breast, feet, [side * 0.031, 0.002, -0.011]);
    if (falcon) sculpt.add(shapes.cylinder(0.011, 0.011, 0.015, 8), M.beak, feet, [side * 0.03, -0.069, 0]);
    for (let i = 0; i < 8; i++) {
      const v = i / 7;
      sculpt.add(shapes.sphere(1, 8, 4).scale(0.017, 0.006, 0.072 - 0.025 * v),
        i % 3 ? M.back : sheen, near, [side * (0.035 + i * 0.022), 0.004, -0.067], [0, -side * 0.22, 0.16]);
      sculpt.add(shapes.sphere(1, 8, 4).scale(0.038, 0.006, 0.019), i % 2 ? sheen : M.crown, near,
        [side * (0.026 + i * 0.023), 0.01, -0.039 + 0.022 * v], [0, side * 0.62, 0]);
    }
    for (const i of [-1, 0, 1]) {
      sculpt.add(shapes.sphere(1, 6, 4).scale(0.004, 0.005, 0.035), M.feet, feet,
        [side * 0.03 + i * 0.009, -0.102, 0.018], [0, i * 0.38, 0]);
    }
    for (let i = 0; i < 6; i++) {
      const length = 0.132 - i * 0.009;
      sculpt.add(shapes.sphere(1, 8, 4).scale(length, 0.004, 0.013), i % 2 ? M.back : M.crown, far,
        [side * (length + 0.04), -0.002, -0.026 - 0.018 * i], [0, side * (0.09 + i * 0.063), 0]);
    }
    if (plumage === PEREGRINE) {
      sculpt.add(shapes.sphere(1, 8, 5).scale(0.011, 0.025, 0.013), M.crown, head,
        [side * 0.033, -0.003, 0.037], [0.15, 0, side * 0.2]);
      sculpt.add(shapes.torus(0.009, 0.002, 4, 10), M.feet, head,
        [side * 0.038, 0.016, 0.038], [0, side * 0.87, 0]);
    }
    return { near, far, side };
  });
  sculpt.build();
  root.scale.setScalar(plumage.long / 0.44);
  return { root, body, head, wings, tail, feet };
}

/** a folded wing: turned back along her, a little in over the tail, and down her flank (rad) */
const FOLDED = { back: 1.68, down: 1.12 };
const ALONG = new Vec3(0, 0, 1), UPWARD = new Vec3(0, 1, 0);
const _turn = new Quat(), _open = new Euler();

/** The wings folded along the body (`open` 0) or spread and beating (1), `beat` their stroke's angle (rad). */
function wing(bird: Bird, open: number, beat: number, lag = 0, brake = 0): void {
  const lift = clamp((open - 0.23) * 1.38, 0, 1);
  bird.feet.rotation.x = lift * (1 - brake) * 1.39;
  bird.tail.scale.x = 0.78 + open * (0.41 + 0.24 * beat + brake * 0.73);
  bird.tail.rotation.x = 0.11 + (0.13 + 0.53 * brake - beat * 0.17) * open;
  bird.tail.scale.z = 0.71 + open * 0.29;
  for (const { near, far, side } of bird.wings) {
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

/** what the birds are told each frame: where he stands */
type Hero = { x: number; z: number };

export interface Birds { update(dt: number, t: number, hero: Hero): void; /** where Needle is */ needle: Vec3 }

/** Needle's day (s): how long she sits, and how long a ring of the ward takes her */
const NEEDLE = { sits: 21, flies: 13, high: 9.5, wide: 12.5 };
/** her block's top (m), where she sits till Wren's there, and how far round from the way Wren faces she looks (rad) */
const BLOCK_TOP = 1.105, LOOKS = -0.35;

/** Needle on the fist, and up over the ward and back to it. */
function needle(parent: Node): { update(t: number, dt: number): void; at: Vec3 } {
  const bird = buildBird(PEREGRINE);
  bird.root.name = 'Needle';
  parent.add(bird.root);
  // (`home`: the fist, wherever Wren has walked with it)
  FIST.held = false;
  FIST.call = 0;
  FIST.away = false;
  const block = V(PLACES.mews[0], BLOCK_TOP, PLACES.mews[1]);
  const home = block.clone();
  const at = home.clone();
  const place = (k: number, out: Vec3): Vec3 => {
    // (up in a widening ring round the ward's middle, and down again; off the fist and back onto it)
    const ring = k * TAU + Math.atan2(home.z, home.x);
    const up = Math.sin(Math.PI * k) ** 0.7;
    const off = Math.min(1, k / 0.16, (1 - k) / 0.16);
    const ease = off * off * (3 - 2 * off);
    const wide = lerp(Math.hypot(home.x, home.z), NEEDLE.wide, up);
    return out.set(lerp(home.x, Math.cos(ring) * wide, ease), home.y + NEEDLE.high * up * ease, lerp(home.z, Math.sin(ring) * wide, ease));
  };
  const ahead = V(0, 0, 0);
  bird.root.position.copy(home);
  let facing = -0.9;
  return {
    at,
    update(t, dt) {
      const day = t % (NEEDLE.sits + NEEDLE.flies);
      const flying = day > NEEDLE.sits;
      home.copy(FIST.held ? FIST.at : block);
      FIST.away = flying && day < NEEDLE.sits + NEEDLE.flies * 0.7;
      FIST.call = flying ? clamp(Math.min((day - NEEDLE.sits - NEEDLE.flies * 0.7) / 1.2, 1), 0, 1) : damp(FIST.call, 0, 3, dt);
      if (!flying) {
        at.copy(home);
        const back = (FIST.held ? FIST.facing + LOOKS : -0.9) - facing;
        facing += damp(0, Math.atan2(Math.sin(back), Math.cos(back)), 6, dt);
        bird.root.position.copy(home);
        bird.root.rotation.set(0, facing, 0);
        // (a rouse of her feathers now and then)
        const rouse = Math.max(0, Math.sin(t * 0.7) - 0.94) / 0.06;
        const crouch = clamp((day - NEEDLE.sits + 0.64) / 0.64, 0, 1);
        wing(bird, rouse * 0.22 + crouch * 0.1, 0.3);
        bird.body.position.y += 0.005 * Math.sin(t * 3.1) - 0.029 * Math.sin(crouch * Math.PI);
        bird.body.rotation.x += 0.19 * crouch + 0.14 * rouse;
        bird.tail.rotation.y = 0.086 * Math.sin(t * 1.73);
        bird.head.rotation.set(-bird.body.rotation.x, damp(bird.head.rotation.y,
          0.42 * Math.round(Math.sin(t * 0.9) * 1.4), 18, dt), 0.17 * Math.sin(t * 2.1) * rouse);
        return;
      }
      const k = (day - NEEDLE.sits) / NEEDLE.flies;
      place(k, at);
      place(Math.min(1, k + 0.012), ahead);
      bird.root.position.copy(at);
      const dx = ahead.x - at.x, dz = ahead.z - at.z;
      if (Math.hypot(dx, dz) > 1e-4) {
        const change = Math.atan2(dx, dz) - facing;
        facing += damp(0, Math.atan2(Math.sin(change), Math.cos(change)), 9, dt);
      }
      const open = clamp(Math.min(k / 0.03, (1 - k) / 0.03), 0, 1);
      // (she beats as she climbs, and holds her wings out as she comes round and down)
      const works = 0.12 + 0.88 * clamp(Math.max(0.49 - k, k - 0.89) / 0.06, 0, 1);
      const brake = clamp((k - 0.9) * 12, 0, 1);
      const stroke = t * 15 + 0.23 * Math.sin(t * 15);
      wing(bird, open, 0.1 + 0.69 * works * Math.sin(stroke), works * Math.cos(stroke), brake);
      bird.tail.rotation.y = -open * 0.22;
      bird.body.position.y += 0.019 * open * works * Math.cos(stroke);
      bird.body.rotation.x += clamp((at.y - ahead.y) * 0.54, -0.28, 0.25) * open;
      bird.root.rotation.set(0, facing, 0.35 * open * (1 - Math.abs(2 * k - 1)));
      bird.head.rotation.set(-bird.body.rotation.x, damp(bird.head.rotation.y, 0, 10, dt), 0);
    },
  };
}

/** where the ravens come down to peck, and where on the walls each goes */
const PECKS: readonly WardSpot[] = [[-2.6, -3.2], [3.6, 0.8], [-8.4, 0.2], [6.2, 8.6], [-3.2, 7.2], [8.4, -7.4]];
/** he's hopped away from within this far of him, and flown from within this (m) */
const SHY = { hops: 3.6, flies: 2.1 };
/** how long a flight takes and how long one stays up on the wall (s) */
const FLIGHT = 1.9, WALLED = 9;

/** A raven of the ward's. */
function raven(parent: Node, seed: number): (dt: number, t: number, hero: Hero) => void {
  const rng = mulberry(seed);
  const bird = buildBird(RAVEN);
  bird.root.name = 'raven';
  parent.add(bird.root);
  const at = V(...lift(PECKS[seed % PECKS.length], 0));
  const from = at.clone(), to = at.clone();
  const goal = at.clone(), jumpedFrom = at.clone();
  let facing = rng() * TAU, flown = 1, waits = 2 + rng() * 6, hop = 1, up = false;
  const wallSpot = (): Vec3 => {
    const along = (rng() - 0.5) * 24;
    const out = WARD.half + 0.5;
    const top = WARD.high + 0.08;
    return rng() < 0.5 ? V(-out, top, along) : V(out, top, along);
  };
  const flyTo = (place: Vec3): void => {
    from.copy(at);
    to.copy(place);
    flown = 0;
    hop = 1;
    facing = Math.atan2(to.x - from.x, to.z - from.z);
  };
  return (dt, t, hero) => {
    if (flown < 1) {
      flown = Math.min(1, flown + dt / FLIGHT);
      const ease = flown * flown * (3 - 2 * flown);
      at.lerpVectors(from, to, ease);
      at.y += Math.sin(Math.PI * flown) * 1.6;
      wing(bird, clamp(Math.min(flown, 1 - flown) / 0.08, 0, 1), 0.15 + 0.6 * Math.sin(t * 17 + seed),
        Math.cos(t * 17 + seed), clamp((flown - 0.84) * 7, 0, 1));
      bird.head.rotation.set(0.1, 0, 0);
      goal.copy(at);
    } else {
      const near = Math.hypot(hero.x - at.x, hero.z - at.z);
      waits -= dt;
      if (!up && near < SHY.flies) {
        up = true;
        waits = WALLED + rng() * 6;
        flyTo(wallSpot());
      } else if (up && waits < 0) {
        const spot = PECKS[Math.floor(rng() * PECKS.length)];
        waits = 1;
        if (Math.hypot(hero.x - spot[0], hero.z - spot[1]) > 5) {
          up = false;
          waits = 14 + rng() * 14;
          flyTo(V(spot[0] + rng() - 0.5, 0, spot[1] + rng() - 0.5));
        }
      } else if (!up && hop >= 1 && (near < SHY.hops || rng() < dt * 0.45)) {
        // (a hop: away from him, or on to the next crumb)
        const way = near < SHY.hops ? Math.atan2(at.x - hero.x, at.z - hero.z) : facing + (rng() - 0.5) * 2.2;
        const far = 0.22 + rng() * 0.12;
        facing = way;
        jumpedFrom.copy(at);
        goal.set(at.x + Math.sin(way) * far, 0, at.z + Math.cos(way) * far);
        hop = 0;
      }
      if (hop < 1) {
        hop = Math.min(1, hop + dt / 0.24);
        at.lerpVectors(jumpedFrom, goal, hop * hop * (3 - 2 * hop));
        at.y = up ? at.y : Math.sin(Math.PI * hop) * 0.09;
      }
      const jump = Math.sin(hop * Math.PI);
      wing(bird, 0.24 * jump, 0.46);
      const pecks = !up && hop >= 1 && Math.sin(t * 0.8 + seed * 2) > 0.1;
      const peck = pecks ? Math.max(0, Math.sin(t * 5.5 + seed)) : 0;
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

/** a spot of the ward's floor, `y` over it */
function lift([x, z]: WardSpot, y: number): [number, number, number] { return [x, y, z]; }

/** Needle and the ward's four ravens. */
export function buildBirds(parent: Node): Birds {
  const falcon = needle(parent);
  const ravens = [1, 2, 4, 5].map((seed) => raven(parent, seed));
  return {
    needle: falcon.at,
    update(dt, t, hero) {
      falcon.update(t, dt);
      for (const each of ravens) each(dt, t, hero);
    },
  };
}
