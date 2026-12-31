// A party's partners played in `lab perf` (`--partners k`, #975): k copies of the other classes' heroes as a co-op
// game holds its partners (`Player` not local, moved by what its own game reports), walking round the hero in a
// ring as a party fights round its middle, every frame. Each copy is posed, draped and drawn in full on every
// player's game; the 12 FPS report was a party of four, which no solo measure showed. Each copy's update is timed by
// the browser's clock (`lab coop` times a copy the same way, `coopCost.ts`).
import { G } from '../../../src/state';
import { Player } from '../../../src/entities/player';
import { CLASS_IDS } from '../../../src/data/classes';
import { loadProfile } from '../../../src/loot/profile';
import { Vec3 } from '../../../src/engine/api/index.ts';
import type { Clip, Lab, Pictured } from './lab';

/** the box round the hero a film frame is (css px): the ring of partners round him, 4 m out, from above */
const FILM_BOX = { width: 1000, height: 760 };

/** how far round the hero the first ring of partners walks (m), how far out each next ring is (m), how far apart
 *  two copies walk on a ring at the least (m), and at what pace (m/s): a room of 64 fits in four rings */
const RING = { reach: 4, apart: 4, spacing: 1.6, pace: 3 };

/** The game's time the partners stand still at (`null`: they walk): each where the ring had him then, facing his
 *  way, so the same crowd is pictured several ways (`perfPartnersPictures.ts`). */
export const PARTNERS_HELD: { at: number | null } = { at: null };

/** The ring copy `index` of `count` walks on: its radius, its place on it and how many share it. */
function ringOf(index: number, count: number): { reach: number; slot: number; slots: number } {
  let reach = RING.reach;
  let first = 0;
  for (;;) {
    const room = Math.floor((Math.PI * 2 * reach) / RING.spacing);
    const slots = Math.min(room, count - first);
    if (index < first + slots) return { reach, slot: index - first, slots };
    first += slots;
    reach += RING.apart;
  }
}

/** The partners standing, what their updates took and how to take them away. */
export interface Partners {
  /** the copies' update time (ms) over the frames since `reset`, a frame's mean, each copy's and all of theirs */
  readonly spent: () => { each: number; all: number; own: number; frames: number; posed: number };
  /** the update times counted afresh (a phase's start) */
  readonly reset: () => void;
  /** the copies gone and the update put back */
  readonly remove: () => void;
}

/** where a copy walks at time `t` (s): its place, its way (m/s) and its facing, on the ring round the hero */
function onRing(
  hero: Player,
  index: number,
  count: number,
  t: number
): { x: number; z: number; vx: number; vz: number } {
  const ring = ringOf(index, count);
  const start = (ring.slot / ring.slots) * Math.PI * 2;
  const turn = start + (t * RING.pace) / ring.reach;
  const x = hero.pos.x + Math.cos(turn) * ring.reach;
  const z = hero.pos.z + Math.sin(turn) * ring.reach;
  const vx = -Math.sin(turn) * RING.pace;
  const vz = Math.cos(turn) * RING.pace;
  return { x, z, vx, vz };
}

/** `counted` called each time `copy`'s model is posed. */
function countPoses(copy: Player, counted: () => void): void {
  const model = copy.model;
  const animate = model.animate.bind(model);
  model.animate = (...args: Parameters<typeof model.animate>) => {
    counted();
    return animate(...args);
  };
}

/** The classes of `count` partners: all `only`, else the other classes first, then round them all again. */
function partnerClasses(hero: Player, count: number, only?: string): string[] {
  if (only !== undefined && !CLASS_IDS.includes(only)) {
    throw new Error(`perf --partners-class: one of ${CLASS_IDS.join(', ')}`);
  }
  const round = only ? [only] : [...CLASS_IDS.filter((id) => id !== hero.cls.id), hero.cls.id];
  return Array.from({ length: count }, (_, index) => round[index % round.length]);
}

/** The box round the hero, inside the window. */
function boxRoundHero(): Clip {
  const hero = G.player;
  const middle = new Vec3(hero.pos.x, hero.pos.y + 1, hero.pos.z).project(G.camera);
  const x = (middle.x + 1) / 2 * window.innerWidth - FILM_BOX.width / 2;
  const y = (1 - middle.y) / 2 * window.innerHeight - FILM_BOX.height / 2;
  const left = Math.min(Math.max(0, x), window.innerWidth - FILM_BOX.width);
  const top = Math.min(Math.max(0, y), window.innerHeight - FILM_BOX.height);
  return { x: left, y: top, ...FILM_BOX };
}

/** `frames` frames in a row of the partners walking round the hero, a picture each (`--partners-film`), each frame the
 *  lab's 60th of a second: the film plays at 60 a second as a 60 Hz screen shows them, the paced poses' worst. */
export async function filmPartners(lab: Lab, frames: number): Promise<Pictured[]> {
  const moments: Pictured[] = [];
  for (let frame = 0; frame < frames; frame++) {
    await lab.step(1);
    moments.push(await lab.screenNow(`partners-${frame + 1}`, [], boxRoundHero()));
  }
  return moments;
}

/** `count` partners (1 to 63) added to the game's players, walking round its hero: of the other classes first, or
 *  all of class `only`. `unseen`: each copy kept, moved and stepped but neither posed nor drawn (as a partner away
 *  in a run is), the floor a cheaper way of drawing them is measured against. */
export function addPartners(count: number, only?: string, unseen = false): Partners {
  const hero = G.player;
  const classes = partnerClasses(hero, count, only);
  const copies = classes.map((id) => new Player(id, loadProfile(id).equipped, false));
  for (const copy of copies) {
    G.players.push(copy);
    copy.reset();
    if (unseen) copy.obj.visible = false;
  }
  const now = window.__labClock.realNow;
  const timed = { all: 0, own: 0, frames: 0, lastTime: -1, poses: 0 };
  // (each copy's poses counted: a copy paced by what's seen of him is posed in some frames alone, `posePace.ts`)
  for (const copy of copies) countPoses(copy, () => timed.poses++);
  const original = Player.prototype.update;
  Player.prototype.update = function partnerUpdate(this: Player, ...args: Parameters<Player['update']>): void {
    const index = copies.indexOf(this);
    if (index < 0) {
      const began = now();
      try {
        return original.apply(this, args);
      } finally {
        if (this === hero) timed.own += now() - began;
      }
    }
    const held = PARTNERS_HELD.at;
    const place = onRing(hero, index, copies.length, held ?? G.time);
    const facing = Math.atan2(place.vx, place.vz);
    if (held !== null) {
      place.vx = 0;
      place.vz = 0;
    }
    Object.assign(this.remote, { ...place, f: facing, ax: place.vx, az: place.vz });
    if (G.time !== timed.lastTime) {
      timed.lastTime = G.time;
      timed.frames++;
    }
    const start = now();
    try {
      if (unseen) args[1] = false;
      original.apply(this, args);
    } finally {
      timed.all += now() - start;
    }
  };
  const spent = () => {
    const frames = Math.max(1, timed.frames);
    const each = timed.all / frames / copies.length;
    const posed = timed.poses / frames / copies.length;
    return { each, all: timed.all / frames, own: timed.own / frames, frames: timed.frames, posed };
  };
  const reset = () => {
    timed.all = 0;
    timed.own = 0;
    timed.frames = 0;
    timed.poses = 0;
  };
  const remove = () => {
    Player.prototype.update = original;
    for (const copy of copies) {
      for (const foe of G.enemies) if (foe.target === copy) foe.target = null;
      G.players.splice(G.players.indexOf(copy), 1);
      copy.dispose();
    }
  };
  return { spent, reset, remove };
}
