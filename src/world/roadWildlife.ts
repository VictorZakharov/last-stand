// A few quiet encounters on the same walk in either direction. The animals
// have permanent homes and settle back there between visits.
import { roadX } from '../data/wagon';
import { Mesh, Node } from '../engine/api/index';
import { weather } from '../game/weatherState';
import type { Obstacle } from '../types';
import { birdSteps, RAVEN } from './castle/plumage';
import { circlesOver, extentOf } from './footprint';
import { roeDoe, woodRabbit } from './roadBeasts';

type Spot = { x: number; z: number };
type Floor = (x: number, z: number) => number;
type Threat = { alive: boolean; pos: Spot };
type Step = (dt: number, time: number, near: number, hero?: Spot, team?: Spot, foes?: readonly Threat[]) => boolean | void;
const smooth = (t: number) => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
const still = () => 0;
const turn = 0.29;

/** Across the verge, without crossing the carriageway. Leave time to
 * turn before the first bound, and settle before looking back. */
function retreat(node: Node, z: number, side: number, start: number, run: number, span: number,
  floor: Floor, pose: (t: number, u: number, alert: number, dt: number) => number): Step {
  const home = roadX(z) + side * start;
  const nearHome = (p?: Spot) => p && Math.hypot(p.x - home, p.z - z) < 8;
  function inWay(p?: Spot) {
    if (!p || Math.abs(p.z - z) >= 0.8) return false;
    const ahead = side * (p.x - home);
    return ahead > 0 && Math.hypot(Math.max(0, ahead - run), p.z - z) < 0.8;
  }
  let time = 0, away = false, moving = false, quiet = 0, alert = 0;
  node.position.set(home, 0, z);
  node.rotation.y = side * 0.48;
  return (dt, t, near, hero, team, foes) => {
    // A squall sends them into cover once. Wait for dry weather and
    // a quiet landing, even if a fight continues after the visitor leaves.
    let blocked = false;
    if (foes) for (const foe of foes) {
      if (!foe.alive) continue;
      near = Math.min(near, Math.hypot(foe.pos.x - node.position.x, foe.pos.z - z));
      if (away && nearHome(foe.pos) || inWay(foe.pos)) blocked = true;
    }
    const storm = weather.shelter || weather.rain > 0.08;
    const shy = storm || near < 5.5;
    quiet = storm || blocked || near < 8 || away && (nearHome(hero) || nearHome(team)) ? 0 : quiet + dt;
    alert += ((shy ? 1 : 0) - alert) * (1 - Math.exp(-dt * 6));
    // Check again during the turn, while all feet are still on the
    // ground. Stay alert if someone is standing in the escape route.
    if (!moving || time < turn) {
      const ready = away ? quiet > 8 : shy && !blocked && !inWay(hero) && !inWay(team);
      if (!moving && ready) time = 0;
      moving = ready;
    }
    if (moving) time += dt;
    const u = moving ? Math.min(1, Math.max(0, (time - turn) / span)) : 0;
    const facing = side * (moving ? (away ? -1 : 1) * Math.PI / 2 : (away ? -1 : 1) * 0.48);
    node.rotation.y += (facing - node.rotation.y) * (1 - Math.exp(-dt * (moving ? 15 : 3)));
    const arc = pose(t, u, alert, dt);
    node.position.x = home + side * run * (away ? 1 - arc : arc);
    node.position.y += floor(node.position.x, z);
    if (u === 1) {
      away = !away;
      moving = false;
    }
    return moving || away;
  };
}

export function* woodlandLife(group: Node, obstacles: Obstacle[], lift?: (x: number, z: number) => void,
  wildlife?: Node[]) {
  const wood = new Node();
  wood.name = 'Highwarden wildlife';
  group.add(wood);
  const animals: { node: Node; step: Step; returning: boolean }[] = [];
  let height: Floor = still;
  const floor = (x: number, z: number) => height(x, z);
  function add(node: Node, step: Step) {
    wood.add(node);
    wildlife?.push(node);
    animals.push({ node, step, returning: false });
    step(0, 0, Infinity);
  }
  for (const [z, side] of [[127, -1], [60, 1]]) {
    const { root, body, head, ears, nose, fore, hind } = woodRabbit();
    let huddle = 0;
    add(root, retreat(root, z, side, 2.51, 2.55, 1.29, floor, (t, u, alert, dt) => {
      // Three bounds, hind feet pushing off after the forefeet leave, and
      // forefeet landing first. Pause briefly between the last two.
      const hop = Math.min(2, Math.floor(u * 3)), f = u * 3 - hop;
      const flight = smooth((f - 0.08) / 0.79), lift = Math.sin(flight * Math.PI);
      root.position.y = lift * 0.149;
      const sniff = Math.sin(t * 24 + z) * Math.max(0, Math.sin(t * 2.3 + z)) * (1 - lift);
      nose.position.y = 0.004 + sniff * 0.0018;
      huddle += (weather.rain * (1 - lift) - huddle) * (1 - Math.exp(-dt * 5));
      body.scale.y = 1 + 0.02 * Math.sin(t * 5 + z) - 0.065 * Math.sin(Math.PI * smooth(f / 0.13)) - 0.08 * lift - huddle * 0.12;
      body.rotation.x = -0.22 * Math.sin(flight * 2 * Math.PI);
      hind.rotation.x = 0.71 * Math.sin(Math.PI * smooth((f - 0.26) / 0.58));
      fore.rotation.x = -0.56 * Math.sin(Math.PI * smooth((f - 0.09) / 0.63));
      hind.position.z = -0.045 * lift * Math.cos(flight * Math.PI);
      fore.position.z = 0.029 * lift;
      head.rotation.x = 0.42 * (1 - alert) * (0.58 + 0.42 * Math.sin(t * 4 + z)) - 0.18 * alert;
      head.rotation.y = 0.31 * Math.sin(t * 1.15 + z);
      const fold = Math.max(lift, huddle);
      ears[0].rotation.set(-0.29 - 0.99 * fold, 0, -0.16 - 0.15 * alert);
      ears[1].rotation.set(-0.35 - 0.92 * fold, 0, 0.19 + 0.31 * Math.max(0, Math.sin(t * 2.7)) ** 12);
      return (hop + flight) / 3;
    }));
    yield;
  }
  const doe = roeDoe();
  // Between the cart verge and the thickets. Her feet stay planted,
  // so click-to-walk can route around her as well as direct movement.
  doe.root.position.set(roadX(110) + 3.45, 0, 110);
  doe.root.rotation.y = -1.02;
  const { x, z } = doe.root.position, yaw = doe.root.rotation.y;
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  const body = extentOf(doe.root.children.flatMap(child => child instanceof Mesh ? [child.geometry] : []));
  // Include the sweep of the neck as she lifts her nose from the grass.
  body.max.z = Math.max(body.max.z, doe.neck.position.z + doe.head.position.length());
  for (const part of circlesOver(body, { x, z, yaw }, 'part')) {
    part.aloft = false;
    obstacles.push(part);
  }
  let looking = 0, rain = 0, startle = 0;
  add(doe.root, (dt, t, near, hero, team, foes) => {
    let at = team && Math.hypot(team.x - x, team.z - z) <= near ? team : hero;
    if (foes) for (const foe of foes) {
      if (!foe.alive) continue;
      const distance = Math.hypot(foe.pos.x - x, foe.pos.z - z);
      if (distance < near) { near = distance; at = foe.pos; }
    }
    rain += (weather.rain - rain) * (1 - Math.exp(-dt * 3));
    startle = Math.max(startle * Math.exp(-dt * 4), weather.flash);
    const watch = near < 8 || Math.sin(t * 0.38) > 0.84 || rain > 0.16 || startle > 0.1;
    looking += ((watch ? 1 : 0) - looking) * (1 - Math.exp(-dt * (watch ? 3.8 : 1.55)));
    doe.root.position.y = floor(doe.root.position.x, doe.root.position.z);
    const raised = smooth(looking);
    const flick = Math.max(0, Math.sin(3.3 * t)) ** 16;
    const shake = rain * Math.max(0, Math.cos(t * 0.85)) ** 22 * Math.sin(t * 26);
    doe.neck.rotation.x = 2.54 - (2.56 - 0.47 * rain) * raised - startle * raised * 0.09;
    doe.head.rotation.x = 0.8 - 0.56 * raised - doe.neck.rotation.x + Math.sin(t * 5) * 0.032 + 0.19 * rain;
    doe.head.rotation.z = shake * 0.22;
    doe.tail.rotation.z = flick * 0.59 + 0.12 * Math.sin(t * 1.7);
    doe.jaw.rotation.x = (0.06 + 0.052 * Math.sin(t * 9.5)) * (1 - raised);
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1;
      const twitch = Math.max(0, Math.cos(2.63 * t + i * 4)) ** 22;
      doe.ears[i].rotation.set(-0.27 - rain * 0.72 - twitch * 0.24,
        side * (0.46 + twitch * 0.57) - doe.head.rotation.y * 0.36, -side * (0.91 - 0.38 * raised + 0.5 * rain));
    }
    let glance = Math.sin(t * 1.07) * (0.13 + 0.39 * raised);
    if (at && near < 8) {
      const dx = at.x - x, dz = at.z - z;
      const toward = Math.atan2(dx * cos - dz * sin, Math.max(0.7, dx * sin + dz * cos));
      glance += (Math.max(-0.82, Math.min(0.82, toward)) - glance) * raised;
    }
    doe.head.rotation.y += (glance - doe.head.rotation.y) * (1 - Math.exp(-6 * dt));
  });
  yield;
  for (const [z, side] of [[118, 1], [16, -1]]) {
    // Blue-black flight feathers catch skylight. The two ravens differ
    // slightly in their mantle and throat, even when seen on the ground.
    const bird = yield* birdSteps({ ...RAVEN, back: side > 0 ? 0x202533 : 0x20212b,
      sheen: side > 0 ? 0x465d75 : 0x504d72, breast: 0x232632, crown: 0x10111b,
      beak: 0x292932, feet: 0x29252a, tail: 1.4 });
    bird.root.name = 'Woodland raven';
    let flying = false, wet = 0;
    add(bird.root, retreat(bird.root, z, side, 2.48, 3.18, 1.49, floor, (t, u, alert, dt) => {
      if (!flying && u > 0 && u < 1) lift?.(bird.root.position.x, z);
      flying = u > 0 && u < 1;
      const open = smooth(Math.min(u, 1 - u) / 0.125);
      // Drive the wing from its shoulder. The wrist trails on the upstroke,
      // then the bird fans its tail and reaches forward with the feet.
      const cycle = Math.PI * (u * 8 + 0.32 * Math.sin(Math.PI * u));
      const beat = Math.sin(cycle), lag = Math.cos(cycle);
      const brake = smooth((u - 0.64) / 0.3) * open;
      wet += (weather.rain * (1 - open) - wet) * (1 - Math.exp(-dt * 6));
      const peck = Math.max(0, Math.sin(t * 4 + z)) ** 4 * (1 - alert) * (1 - open);
      bird.root.position.y = 1.75 * Math.sin(Math.PI * u);
      bird.body.rotation.x = -0.45 + 0.36 * open + peck * 0.93 + wet * 0.22 - brake * 0.36;
      bird.body.rotation.z = wet * Math.sin(30 * t) * Math.max(0, Math.cos(t * 1.2 + z)) ** 18 * 0.16;
      bird.body.position.y = 0.17 - 0.025 * open - 0.027 * peck - wet * 0.024;
      bird.head.rotation.set(0.4 * (1 - open) + peck * 0.5, Math.sin(t * 2 + z) * 0.52 * (1 - open), 0);
      bird.head.rotation.x += wet * 0.25 + 0.27 * brake;
      bird.feet.rotation.x = open * 1.39 - brake * 1.82;
      bird.tail.scale.x = 0.78 + open * (0.41 + 0.16 * beat) + brake * 0.32;
      bird.tail.rotation.x = -0.32 * brake + 0.09 * beat * open;
      for (const wing of bird.wings) {
        wing.folded.visible = open < 0.27;
        wing.near.visible = !wing.folded.visible;
        wing.near.rotation.set(lag * 0.14, wing.side * (1.68 - 1.58 * open), wing.side * (0.14 + beat * 0.71));
        wing.far.rotation.set(-0.08 * lag, wing.side * (0.21 + Math.max(0, lag) * 0.44),
          wing.side * (0.3 * beat - lag * 0.53));
      }
      return smooth(u);
    }));
  }
  wood.traverse(node => { node.userData.noBake = node.userData.noMerge = true; });
  return (dt: number, t: number, hero: Spot, team: Spot | undefined, ground: Floor, foes?: readonly Threat[]) => {
    height = ground;
    for (const animal of animals) {
      const { node, step } = animal;
      const { x, z } = node.position;
      const near = Math.min(Math.hypot(hero.x - x, hero.z - z), team ? Math.hypot(team.x - x, team.z - z) : Infinity);
      // Finish a retreat and its return before sleeping. Otherwise a walk
      // out of range can leave a bird hanging in the air until the next visit.
      if (animal.returning || near < 30 || weather.shelter || weather.rain > 0.08) {
        animal.returning = !!step(dt, t, near, hero, team, foes);
      }
    }
  };
}
