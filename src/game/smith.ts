// The village's smith at his forge (built in world/places/forge.ts, his round world/smithLife.ts, himself
// entities/models/smith.ts): built behind the lobby, set to work once he is, and what his work throws off and sounds
// like. He's scenery: no shop, no quest. All the party has him at the same work at the same moment (forgeRound.ts). He's
// drawn only while a hero's near enough to make him out.
import { Node, Vec3 } from '../engine/api/index.ts';
import { forgeLevel } from '../audio/forgeHearing';
import { FORGE, GRINDSTONE, HEARTH, SWORD_RACK } from '../data/forge';
import { inTheFog } from '../core/sight';
import { forgeSounds } from '../core/sounds/forge';
import { heroDetail } from '../entities/models/armor';
import { HeroAsOne } from '../entities/models/heroAsOne';
import type { Smith } from '../entities/models/smith';
import { builtInSlices } from '../entities/models/steps';
import { burst, col, particles } from '../fx/particles';
import { STEP } from '../net/sharedRound';
import { G } from '../state';
import type { Model, Obstacle } from '../types';
import { clamp, rand } from '../util';
import { onTheMove } from '../world/behindWalls';
import { type Forge, forge } from '../world/places/forge';
import { MARKS, type SmithEvents, SmithLife } from '../world/smithLife';
import { buildBlade, buildHammer, buildHilt, buildShovel, heatColour } from '../world/smithTools';
import { offStreetView, streetActor } from '../world/streetActors';
import { buildLater, wantedSoon } from './behind';
import { type About, beginForge, forgeReady, forgeRound, forgeWorks, type ForgeStands, heroesAbout, InTheWay, nearestTo, stepForgeRound } from './forgeRound';
import { queuePickup, type PickupRun } from './swordPickup';

/** he's moved only where he can be made out (m from the hero), and heard this near */
const SEEN = 46, HEARD = 21;

/** What his work throws off and sounds like, at places of the forge's frame. */
function smithEvents({ root, fire }: Forge, near: () => number, nearby: () => boolean): SmithEvents {
  const world = new Vec3(), way = new Vec3(), out = col(0xffffff, 1);
  let steaming = 0, grinding = 0;
  const to = (at: Vec3): Vec3 => root.localToWorld(world.copy(at));
  const seen = (at: Vec3): boolean => !forgeRound.unseen && (nearby() || !inTheFog(at.x, at.z));
  return {
    blow(at, heat) {
      const p = to(at);
      forgeSounds.blow(near(), heat);
      if (!seen(p)) return;
      // (scale and sparks flung flat off the face every way, more the hotter it is; and the blow's own flash)
      heatColour(clamp(heat + 0.25, 0.45, 1), out);
      for (let k = 0, n = Math.round(7 + heat * 20); k < n; k++) {
        const a = rand(0, Math.PI * 2), speed = rand(1.2, 4.6), life = rand(0.22, 0.62);
        particles.glow.spawn({
          x: p.x + Math.sin(a) * 0.03, y: p.y + 0.012, z: p.z + Math.cos(a) * 0.03,
          vx: Math.sin(a) * speed, vy: rand(0.5, 2.7), vz: Math.cos(a) * speed, life, size: rand(0.016, 0.034), sizeEnd: 0.004,
          color: col(0xffc874, 5), colorEnd: col(0xff3a08, 0.8), gravity: 8.5, drag: 1.2,
        });
      }
      particles.glow.spawn({ x: p.x, y: p.y + 0.02, z: p.z, vx: 0, vy: 0, vz: 0, life: 0.09, size: 0.2 + 0.2 * heat, sizeEnd: 0.05, color: out.clone().multiplyScalar(0.5), colorEnd: col(0xff5a10, 0.1), alpha: 0.8 });
    },
    quench(at) {
      forgeSounds.quench(near());
      const p = to(at);
      if (seen(p)) burst(p, { count: 12, color: 0xdfe8ee, colorEnd: 0x90a0aa, intensity: 0.7, speed: 1.1, up: 2.2, life: 0.4, size: 0.05, sizeEnd: 0.01, gravity: 9, spread: 0.2 });
    },
    steam(at, share) {
      const p = to(at);
      if (!seen(p)) { steaming = 0; return; }
      steaming += share * 0.75;
      for (; steaming >= 1; steaming--) {
        particles.smoke.spawn({
          x: p.x + rand(-0.14, 0.14), y: p.y + 0.05, z: p.z + rand(-0.14, 0.14), vx: rand(-0.12, 0.2), vy: rand(0.7, 1.5), vz: rand(-0.12, 0.12),
          life: rand(0.9, 1.9), size: rand(0.16, 0.26), sizeEnd: rand(0.7, 1.1), color: col(0xc9ccd0), alpha: 0.2 * Math.min(1, share + 0.3), drag: 0.8,
        });
      }
    },
    grind(at, dt, press, spin) {
      forgeSounds.grind(near());
      const p = to(at);
      if (!seen(p)) { grinding = 0; return; }
      // Tangent at the blade = angular velocity about X crossed with the radius.
      // Shed a little speed and fan along the axle, always clear of the stone.
      const y = at.y - GRINDSTONE.axle, z = at.z - GRINDSTONE.z;
      grinding += dt * press * Math.abs(spin) * 11;
      for (; grinding >= 1; grinding--) {
        const rate = spin * rand(0.62, 1.08), outwards = rand(0.1, 0.65);
        way.set(rand(-0.48, 0.48), -rate * z + outwards * y, rate * y + outwards * z).applyQuaternion(root.quaternion);
        particles.glow.spawn({
          x: p.x, y: p.y, z: p.z, vx: way.x, vy: way.y, vz: way.z,
          life: rand(0.15, 0.27), size: rand(0.028, 0.048), sizeEnd: 0.008, color: col(0xffdf92, 7), colorEnd: col(0xff6118, 1.4), gravity: 7, drag: 1.5,
        });
      }
    },
    breathe(share) { fire.fan(share); },
    puff() {
      forgeSounds.breath(near());
      const p = to(way.set(HEARTH.fire.x, HEARTH.fire.y + 0.1, HEARTH.fire.z));
      if (seen(p)) burst(p, { count: 7, color: 0xffb860, colorEnd: 0xff3000, intensity: 3.4, speed: 0.5, up: 2.2, life: 0.6, size: 0.03, sizeEnd: 0.006, gravity: -0.4, drag: 1, spread: 0.35 });
    },
    scoop() { forgeSounds.coal(near(), false); },
    stoke(at) {
      fire.fan(1.6);
      forgeSounds.coal(near(), true);
      const p = to(at);
      if (seen(p)) burst(p, { count: 26, color: 0xffb860, colorEnd: 0xff3000, intensity: 3.6, speed: 0.9, up: 2.6, life: 0.7, size: 0.034, sizeEnd: 0.006, gravity: -0.3, drag: 1.1, spread: 0.4 });
    },
    hang() { forgeSounds.set(near()); },
    set() { forgeSounds.set(near()); },
  };
}

/** The smith at work now, once he's built (a harness's). */
export const smithNow: { life: SmithLife | null; /** his round begun again with so many swords hung */ afresh: ((hung: number) => void) | null } = { life: null, afresh: null };

/** Him set to work in `at`. */
function employ(at: Forge, smith: Smith): void {
  const { root, mats, parts, obstacles } = at;
  const things = { hammer: buildHammer(mats), blade: buildBlade(mats), hilt: buildHilt(mats), shovel: buildShovel(mats), parts };
  for (const tool of [things.hammer, things.blade, things.hilt, things.shovel]) {
    root.add(tool.node);
    // His hands carry each tool away from the spot where the village first saw it.
    onTheMove(tool.node);
  }
  smith.root.name = 'smith';
  smith.root.traverse((part) => { part.userData.noMerge = true; });
  // (his own ground, lying where the forge does: moved with him into Odo's shop as he carries the swords in there)
  const ground = new Node();
  ground.name = 'smith ground';
  ground.userData.noMerge = true;
  ground.position.copy(root.position);
  ground.quaternion.copy(root.quaternion);
  root.parent!.add(ground);
  ground.add(smith.root);
  streetActor('smith', smith.root);
  // (drawn as a hero is: his pieces joined, fewer triangles the further off he is)
  new HeroAsOne(smith.root, { root: smith.root } as Model);
  let poseTime = 0, roundTime = 0;
  let nearby = false, own: About | undefined;
  // A door can soften the hammer without changing which sparks the player sees.
  const near = (): number => {
    if (!own || forgeRound.unseen || G.arena.hallShown || (G.arena.room && !pickup?.within)) return 0;
    const { x, z } = life.stands;
    return pickup && !pickup.sees(x, z) ? 0 : forgeLevel(x - own.x, z - own.z, HEARD);
  };
  const life = smithNow.life = new SmithLife(smith, ground, things, smithEvents(at, near, () => nearby));
  const guest = new Vec3();
  const body: Obstacle = { x: life.stands.x, z: life.stands.z, r: 0.34, h: 1.8, moves: true };
  obstacles.push(body);
  let pickup: PickupRun | null = null, begun = false, laps = false;
  const inWay = new InTheWay();
  const inForge = (x: number, z: number, out: Vec3): Vec3 => {
    const { x: ox, z: oz, facing } = FORGE, c = Math.cos(facing), s = Math.sin(facing);
    return out.set((x - ox) * c - (z - oz) * s, 0, (x - ox) * s + (z - oz) * c);
  };
  const stands = (): ForgeStands => ({ at: [life.at.x, life.at.z, life.at.yaw], hung: life.hung, made: life.made, ...pickup?.stands() ?? { pickup: { trips: 0, shop: null, hay: null }, rack: [] } });
  const clears = (): void => { life.blocked = null; inWay.was = []; pickup?.clears(); };
  life.begins = () => { laps = true; };
  forgeWorks({
    tick(last, time) {
      pickup?.tick(STEP, time, last);
      life.tick(STEP);
      // (a sword begun on with nothing of the last load under way: all there is to tell of it is told afresh)
      if (!laps) return;
      laps = false;
      if (pickup && !pickup.idle) return;
      clears();
      forgeRound.laps(stands());
    },
    hears(what, how) {
      if (what === 'smith blocked') { inWay.was = how; life.blocked = how.length ? inForge(how[0], how[1], new Vec3()) : null; } else pickup?.hears(what, how);
    },
    put({ at: [x, z, yaw], hung, made, pickup: left, rack }) {
      life.restart(hung, made, { x, z, yaw });
      laps = false;
      clears();
      pickup?.put(left, rack);
    },
  });
  const afresh = (hung: number): void => beginForge({ ...stands(), at: [MARKS.fire.x, MARKS.fire.z, MARKS.fire.yaw], hung, made: 0, pickup: { trips: 0, shop: null, hay: null }, rack: [] });
  afresh(life.hung);
  smithNow.afresh = afresh;
  queuePickup(at, smith, life, ground, (built) => { pickup = built; forgeReady(); });
  at.step = (time) => {
    if (!G.player || !(time > 0)) return;
    // (away at a run, the village stands still: whatever was under way is over by the time he's back)
    if (G.mode !== 'menu') { begun = false; return; }
    if (!begun) { if (started) afresh(life.hung % SWORD_RACK.slots); begun = started = true; }
    const shown = !G.arena.room && !G.arena.hallShown, dt = Math.min(time, 0.05), heroes = heroesAbout();
    own = heroes.find((he) => he.here);
    // Only the leader decides when a hero has actually stepped aside.
    const met = life.inWay(heroes);
    if (forgeRound.leads) {
      const by = inWay.tells(met);
      if (by) forgeRound.befalls('smith blocked', ...by);
    }
    pickup?.rules(dt, shown, heroes, !!met);
    const { gone, unseen } = stepForgeRound(dt);
    pickup?.draw(dt, gone, unseen);
    // (the hero as the village lies about them both, in Odo's shop too)
    const { x, z } = life.stands, seen = (shown || !!pickup?.within) && (pickup?.sees(x, z) ?? true);
    const apart = own ? Math.hypot(own.x - x, own.z - z) : Infinity;
    smith.root.visible = seen;
    // (his time goes by all the same: Odo's on his way to him)
    nearby = seen && apart < HEARD;
    const by = nearestTo(heroes, x, z, 4.5);
    life.guest = by && inForge(by.x, by.z, guest).setY(1.55 + life.floor());
    // The forge still advances every tick. Only the distant smith's repeated
    // rig and apron solves can wait, never either side of a shared carry.
    const draw = !unseen && seen && apart <= SEEN;
    const far = draw && shown && apart > 9 && (!pickup || pickup.idle)
      && (G.camera.position.x - x) ** 2 + (G.camera.position.z - z) ** 2 > 81;
    const interval = !far ? 0 : offStreetView(smith.root) ? 1 / 12 : apart > 17 ? 1 / 24 : 0;
    poseTime += dt;
    roundTime += gone;
    if (dt === 0 || poseTime >= interval) {
      life.draw(poseTime, roundTime, draw);
      poseTime = roundTime = 0;
    }
    body.x = x;
    body.z = shown && seen ? z : 99;
  };
}
/** the village has been up once */
let started = false;

/** A frame of the forge: its smith at his work, and the swords' fetching (each frame, in a house or out). */
export function stepForge(dt: number): void { forge.built?.step?.(dt); }

/** how long the boot waits for the workers to make his head and face (ms), before he's left to be built behind the lobby */
const WAITED = 2500;
let hired = false;
let made: Promise<typeof import('../entities/models/smith')> | null = null;
/** What builds him fetched (he's no part of the first download: his head's sculpted as the castle's folk's are), and his
 *  own head and face asked of a worker, once. */
export function askSmith(): Promise<typeof import('../entities/models/smith')> {
  return made ??= Promise.all([import('../entities/models/smith'), import('../world/castle/portrait')])
    .then(async ([him, { portrait }]) => { await portrait(him.SMITH_HEAD, heroDetail()); return him; });
}

/** Him built and set to work under the loading screen, `pause` between his slices, so he's there when the forge is first
 *  seen (from Kenneth: "Make sure he is always there"). Queued behind the lobby after the hall's heroes, he came 39 s
 *  after it opened. */
export async function smithAhead(pause: () => Promise<void>): Promise<void> {
  const at = forge.built;
  if (hired || !at) return;
  const came = await Promise.race([askSmith(), new Promise<null>((done) => { setTimeout(() => done(null), WAITED); })]);
  if (!came || hired) return;
  hired = true;
  employ(at, await builtInSlices(came.smithSteps(), pause));
}

/** Where his head came too late for the boot: he's built first behind the lobby. */
export function queueSmith(): void {
  const at = forge.built;
  if (hired || !at) return;
  hired = true;
  void askSmith().then(({ smithSteps }) => {
    buildLater('smith', smithSteps(), (smith) => employ(at, smith));
    wantedSoon('smith');
  });
}
