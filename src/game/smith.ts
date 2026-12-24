// The village's smith at his forge (built in world/places/forge.ts, his round world/smithLife.ts, himself
// entities/models/smith.ts): built behind the lobby, set to work once he is, and what his work throws off and sounds
// like. He's scenery: no shop, no quest, nothing of him sent to a partner. He works only while a hero's near enough to
// make him out.
import { Node, Vec3 } from '../engine/api/index.ts';
import { HEARTH, SWORD_RACK } from '../data/forge';
import { inTheFog } from '../core/sight';
import { forgeSounds } from '../core/sounds/forge';
import { readyFace } from '../core/textures';
import { heroDetail } from '../entities/models/armor';
import { readyHead } from '../entities/models/head';
import { HeroAsOne } from '../entities/models/heroAsOne';
import { SMITH_HEAD, smithSteps, type Smith } from '../entities/models/smith';
import { builtInSlices } from '../entities/models/steps';
import { burst, col, particles } from '../fx/particles';
import { G } from '../state';
import type { Model, Obstacle } from '../types';
import { clamp, rand } from '../util';
import { type Forge, forge } from '../world/places/forge';
import { type SmithEvents, SmithLife } from '../world/smithLife';
import { buildBlade, buildHammer, buildHilt, buildShovel, heatColour } from '../world/smithTools';
import { buildLater, wantedSoon } from './behind';
import { queuePickup, type PickupRun } from './swordPickup';

/** he's moved only where he can be made out (m from the hero), and heard this near (all of it, and nothing) */
const SEEN = 46, HEARD = { all: 4, none: 21 };

/** What his work throws off and sounds like, at places of the forge's frame. */
function smithEvents({ root, fire }: Forge, near: () => number): SmithEvents {
  const world = new Vec3(), way = new Vec3(), out = col(0xffffff, 1);
  let steaming = 0, grinding = 0;
  const to = (at: Vec3): Vec3 => root.localToWorld(world.copy(at));
  const seen = (at: Vec3): boolean => near() > 0 || !inTheFog(at.x, at.z);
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
      steaming += share * 0.75;
      if (!seen(p)) return;
      for (; steaming >= 1; steaming--) {
        particles.smoke.spawn({
          x: p.x + rand(-0.14, 0.14), y: p.y + 0.05, z: p.z + rand(-0.14, 0.14), vx: rand(-0.12, 0.2), vy: rand(0.7, 1.5), vz: rand(-0.12, 0.12),
          life: rand(0.9, 1.9), size: rand(0.16, 0.26), sizeEnd: rand(0.7, 1.1), color: col(0xc9ccd0), alpha: 0.2 * Math.min(1, share + 0.3), drag: 0.8,
        });
      }
    },
    grind(at, dt, press) {
      forgeSounds.grind(near());
      const p = to(at);
      grinding += dt * press * 85;
      if (!seen(p)) return;
      // (off the stone's edge the way it turns: up over its top, out to the yard)
      way.set(0, 0.66, 0.75).applyQuaternion(root.quaternion);
      for (; grinding >= 1; grinding--) {
        const speed = rand(2.2, 4.4);
        particles.glow.spawn({
          x: p.x, y: p.y, z: p.z, vx: way.x * speed + rand(-0.45, 0.45), vy: way.y * speed + rand(-0.3, 0.5), vz: way.z * speed + rand(-0.45, 0.45),
          life: rand(0.18, 0.5), size: rand(0.012, 0.022), sizeEnd: 0.003, color: col(0xffd890, 4.5), colorEnd: col(0xff5a14, 0.7), gravity: 7, drag: 1.5,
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
export const smithNow: { life: SmithLife | null } = { life: null };

/** Him set to work in `at`. */
function employ(at: Forge, smith: Smith): void {
  const { root, mats, parts, obstacles } = at;
  const things = { hammer: buildHammer(mats), blade: buildBlade(mats), hilt: buildHilt(mats), shovel: buildShovel(mats), parts };
  for (const tool of [things.hammer, things.blade, things.hilt, things.shovel]) root.add(tool.node);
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
  // (drawn as a hero is: his pieces joined, fewer triangles the further off he is)
  new HeroAsOne(smith.root, { root: smith.root } as Model);
  let near = 0, waited = 0;
  const life = smithNow.life = new SmithLife(smith, ground, things, smithEvents(at, () => near));
  const hero = new Vec3(), guest = new Vec3();
  const body: Obstacle = { x: life.stands.x, z: life.stands.z, r: 0.34, h: 1.8, moves: true };
  obstacles.push(body);
  let pickup: PickupRun | null = null, begun = false;
  queuePickup(at, smith, life, ground, (built) => { pickup = built; });
  at.step = (time) => {
    if (!G.player || !(time > 0)) return;
    // (away at a run, the village stands still: whatever was under way is over by the time he's back)
    if (G.mode !== 'menu') {
      if (begun) { life.restart(life.hung % SWORD_RACK.slots); pickup?.reset(); begun = false; }
      return;
    }
    begun = true;
    const shown = !G.arena.room && !G.arena.hallShown, dt = Math.min(time, 0.05);
    pickup?.step(dt, shown);
    // (the hero as the village lies about them both, in Odo's shop too)
    const { x, z } = life.stands, seen = (shown || !!pickup?.within) && (pickup?.sees(x, z) ?? true);
    if (pickup) pickup.hero(hero); else hero.copy(G.player.pos);
    const apart = Math.hypot(hero.x - x, hero.z - z);
    smith.root.visible = seen;
    // (his time goes by all the same: Odo's on his way to him)
    if (apart > SEEN || !seen) near = 0;
    else {
      near = clamp((HEARD.none - apart) / (HEARD.none - HEARD.all), 0, 1) ** 2;
      ground.worldToLocal(guest.copy(G.player.pos));
      // (a hero in his way is waited for, and then gone past: he never stands for ever, nor Odo for him)
      waited = apart < 1 ? waited + dt : Math.max(0, waited - dt * 2);
      life.blocked = apart < 1 && waited < WAITS_FOR ? guest : null;
      life.guest = apart < 4.5 ? guest.setY(1.55 + life.floor()) : null;
    }
    life.step(dt, near > 0 || (seen && apart <= SEEN));
    const now = life.stands;
    body.x = now.x;
    body.z = shown && seen && waited < WAITS_FOR ? now.z : 99;
  };
}

/** A frame of the forge: its smith at his work, and the swords' fetching (each frame, in a house or out). */
export function stepForge(dt: number): void { forge.built?.step?.(dt); }

/** how long he waits for a hero in his way to step aside (s) */
const WAITS_FOR = 2.5;
/** how long the boot waits for the workers to make his head and face (ms), before he's left to be built behind the lobby */
const WAITED = 2500;
let hired = false;
let made: Promise<unknown> | null = null;
/** His own head and face asked of the workers, once. */
export function askSmith(): Promise<unknown> {
  return made ??= Promise.all([readyHead(SMITH_HEAD, heroDetail()), readyFace('smith')]);
}

/** Him built and set to work under the loading screen, `pause` between his slices, so he's there when the forge is first
 *  seen (from Kenneth: "Make sure he is always there"). Queued behind the lobby after the hall's heroes, he came 39 s
 *  after it opened. */
export async function smithAhead(pause: () => Promise<void>): Promise<void> {
  const at = forge.built;
  if (hired || !at) return;
  const came = await Promise.race([askSmith().then(() => true), new Promise<boolean>((done) => { setTimeout(() => done(false), WAITED); })]);
  if (!came || hired) return;
  hired = true;
  employ(at, await builtInSlices(smithSteps(), pause));
}

/** Where his head came too late for the boot: he's built first behind the lobby. */
export function queueSmith(): void {
  const at = forge.built;
  if (hired || !at) return;
  hired = true;
  void askSmith().then(() => {
    buildLater('smith', smithSteps(), (smith) => employ(at, smith));
    wantedSoon('smith');
  });
}
