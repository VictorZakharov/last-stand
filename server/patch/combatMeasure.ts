// Test the timing and draws at the boundary between an attack and its picture.
// Load through the native fight's swaps so no browser or graphics device is needed.
import '../../src/headless/page';
import { G } from '../../src/state';
import { input } from '../../src/core/input';
import { BrainKeys, PAGE_KEYS } from '../../src/entities/heroKeys';
import { DANGERS, forgetDanger, groundHurts } from '../../src/combat/dangers';
import { Enemy } from '../../src/entities/enemy';
import { stoneAt } from '../../src/entities/deepstone';
import { branchAt, BRANCHES, seedFlung } from '../../src/entities/rootmother';
import { enemyById, fx } from '../../src/entities/enemyAI';
import { SKULL_KINDS, SKULLS_THROWN, skullThrown } from '../../src/entities/twinSkulls';
import { readyBeltSkulls } from '../../src/entities/models/beltSkull';
import type { Player } from '../../src/entities/player';
import { particles } from '../../src/fx/particles';
import { PerspectiveCamera, Vec3, World } from '../../src/engine/api/index.ts';
import { mulberry } from '../../src/util';
import {
  clearEffects, crackDecal, crystalBurst, driftGlow, effectCount, fireLine, glyphMarker, glowTelegraph, iceSpikes,
  laneMark, lightning, soundRing, telegraph, updateEffects,
} from '../../src/fx/effects';

export function movementTrace() {
  const brain = new BrainKeys();
  const movement = () => [PAGE_KEYS.stick.x, PAGE_KEYS.stick.y];
  brain.walk(0.2, -0.7);
  const down = [...input.down], { x, y } = input.stick;
  try {
    input.down.clear();
    Object.assign(input.stick, { x: -0.3, y: 0.1 });
    const analog = movement();
    input.down.add('arrowup').add('w').add('d');
    const diagonal = movement();
    input.down.add('s').add('arrowleft');
    return [analog, diagonal, movement(), [brain.stick.x, brain.stick.y]];
  } finally {
    input.down.clear();
    for (const key of down) input.down.add(key);
    Object.assign(input.stick, { x, y });
  }
}

export function combatTrace() {
  G.scene = new World();
  G.camera = new PerspectiveCamera(50, 16 / 9, 0.1, 1);
  const random = Math.random, roll = mulberry(73);
  const events: number[][] = [];
  let step = 0, rolls = 0;
  Math.random = () => { rolls++; return roll(); };
  try {
    const at = new Vec3(2, 1, 3);
    const warning = telegraph(at, 2, 1);
    const lane = laneMark(3, 1, 0.2, 7, 1, 0.8);
    glowTelegraph(at, 1, 0.6, 0xff0000);
    glyphMarker(at);
    crackDecal(at);
    iceSpikes(at, 2, 9);
    iceSpikes(at, 2, [{ x: 0, z: 1, scale: 1 }]);
    lightning(at, new Vec3(5, 3, 2), { branches: 3, segments: 7 });
    fireLine(0, 0, 4, 1, 2, 2);
    crystalBurst(at);
    const pictures = G.scene.children.length;
    const scheduled = effectCount();
    for (let i = 0; i < 200; i++) {
      if (i === 4) { warning.cancel(); lane.cancel(); }
      updateEffects(1 / 20);
    }
    const cosmeticRolls = rolls;
    // Start both clocks from the same state for the combat callbacks.
    Math.random = mulberry(73);
    soundRing(at, { delay: 0.1, reach: 4, onStep: (from, to) => events.push([step, from, to]) });
    driftGlow(t => { events.push([step, t]); return t < 0.25; }, 1, 2);
    crystalBurst(at, { count: 4, life: 0.5, onShatter: p => events.push([step, p.x, p.y, p.z]) });
    for (step = 1; step <= 200; step++) {
      updateEffects(step % 2 ? 1 / 20 : 1 / 60);
    }
    return { pictures, scheduled, events, cosmeticRolls, live: effectCount() };
  } finally {
    Math.random = random;
    clearEffects();
  }
}

/** The same flight, blast, poison ticks and cancellation with and without a picture. */
export async function throwTrace() {
  if (!import.meta.env?.FIGHT_SERVER) await readyBeltSkulls();
  const { time, scene, players, arena } = G, random = Math.random;
  const { glow, smoke } = particles, emit = glow.spawn, puff = smoke.spawn;
  const hits: [number, string, number][] = [];
  let rolls = 0, step = 0;
  const next = mulberry(38);
  G.scene = new World();
  G.players = [{
    pos: new Vec3(), radius: 0.4, driven: true, active: true, stats: { resist: 0 }, snaredShare: 0,
    stun(t: number) { hits.push([step, 'stun', t]); },
    takeDamage(amount: number, type: string) { hits.push([step, type, amount]); return null; },
  } as unknown as Player];
  Math.random = () => { rolls++; return next(); };
  try {
    // The reference shares the worker's throwing particle canary. Only allow its page side to emit.
    if (!import.meta.env?.FIGHT_SERVER) glow.spawn = smoke.spawn = () => {};
    const launch = () => {
      for (const kind of SKULL_KINDS) skullThrown(77, SKULL_KINDS.indexOf(kind), 5, 2, 4, 0, 0, 0.37, 12);
    };
    G.time = 0;
    launch();
    const pictures = G.scene.children.length;
    for (step = 1; step <= 300; step++) {
      const dt = step % 2 ? 0.04 : 0.06;
      G.time += dt;
      updateEffects(dt);
    }
    const warnings = DANGERS.map(({ from, until, reach }) => [from, until, reach]);
    const left = effectCount();
    launch();
    updateEffects(0.1);
    clearEffects();
    launch();
    updateEffects(0.4);
    clearEffects();
    updateEffects(5);
    const skulls = { hits: hits.splice(0), warnings, pictures, left, kept: SKULLS_THROWN.length, live: effectCount() };
    // A stone, a branch stopped in a prop and one that can burst and keep hurting.
    G.arena = { obstacles: [{ x: 2, z: 0, r: 0.45, h: 10 }] } as typeof G.arena;
    for (const dir of [1, -1]) branchAt(78, 4 * dir, 2, 0, 0, 0, 0.5, 10, 1, 2, 1.8);
    stoneAt(79, 3, 2, 0, 0, 0, 0.27, 20);
    seedFlung(4, 4, 0, 0, 0.8);
    const scheduled = effectCount();
    for (step = 1; step <= 80; step++) {
      const dt = step % 2 ? 0.04 : 0.06;
      G.time += dt;
      updateEffects(dt);
    }
    return { skulls, hits, rolls, scheduled, live: effectCount(), landed: BRANCHES.map(b => b.landed?.inProp) };
  } finally {
    clearEffects();
    forgetDanger();
    SKULLS_THROWN.length = 0;
    BRANCHES.length = 0;
    Object.assign(G, { time, scene, players, arena });
    glow.spawn = emit;
    smoke.spawn = puff;
    Math.random = random;
  }
}

/** Play the real warning and interruption paths. Only the page owns a ring. */
export function slamTrace() {
  const was = G.time, count = G.enemies.length;
  const make = (id: number): Enemy => Object.assign(Object.create(Enemy.prototype), {
    id, alive: true, spawning: 0, dazed: 0, def: {},
  });
  const a = make(1), b = make(2);
  G.enemies.push(a, b);
  try {
    // Enough expired rings to expose a list that grows for the attacker's whole life.
    for (let i = 0; i < 30; i++) {
      G.time++;
      fx('tele', a.id, 0, 0, 2, 0.5, 0xff3020);
      updateEffects(1);
    }
    G.time++;
    for (const foe of [a, b, a]) fx('tele', foe.id, 0, 0, 2, 1, 0xff3020);
    groundHurts(0, 0, 0, 0, 2, 3);
    const hooks = a.onDazed.length + a.onDeath.length;
    const rings = DANGERS.filter(d => d.ring).length;
    const owners = () => DANGERS.map(d => d.slam ?? 'ground');
    const before = owners();
    a.daze(2);
    updateEffects(0.1);
    const remaining = effectCount();
    const after = owners();
    b.breakOff();
    updateEffects(0.1);
    // A replay can restart at the same timestamp with the same ids.
    const cached = enemyById(a.id) === a;
    a.removed = true;
    const next = make(a.id);
    G.enemies[count] = next;
    const replaced = cached && enemyById(a.id) === next;
    // A new fight can also have the same timestamp and count but a previously unseen shooter.
    b.removed = true;
    const fresh = make(3);
    G.enemies[count + 1] = fresh;
    const discovered = enemyById(fresh.id) === fresh;
    return { hooks, rings, before, after, remaining, last: owners(), end: effectCount(), replaced, discovered };
  } finally {
    G.time = was;
    for (const foe of G.enemies.splice(count)) foe.removed = true;
    forgetDanger();
    clearEffects();
  }
}
