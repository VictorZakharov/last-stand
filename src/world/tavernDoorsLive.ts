// The Ember & Oak's upstairs doors as they run, on the page: each leaf (world/tavernDoors.ts) swings between shut and as
// far open as its room has for it, and a body is kept off it where it stands. A leaf never goes through anyone: it has
// this game's own hero step out of its way, nudged on if he's slow about it, and waits for a partner, whose own game
// does the same; nor does he walk through one as it swings. Which stand open is the party's (game/lodgerDoors.ts, which
// asks, is told and tells). From Victor's review, 1 Jan 2027: "should be able to close and open door".
import { type Node, Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import type { Player } from '../entities/player';
import { TAVERN_LOFT } from '../data/houses/tavern';
import { lodgerDoor } from '../core/sounds/lodgerDoor';
import { standsAloft } from './ground';
import type { Build } from './rooms';
import { stands, wayTo } from './walkPath';
import { doorLine, leafLine, LEAF_WIDE, type Door } from './tavernDoors';
import { PARTITION_THICK, TAVERN_LEAF, TAVERN_LEAF_FOOT } from './tavernLoft';

/** how fast a leaf swings at most (rad/s), how soon it's up to that (s), and how it slows as it nears its stop: by this
 *  much of what's left a second, no slower than the least (rad/s) */
const SWING = { most: 2.8, up: 0.22, slows: 4.5, least: 0.35 };
/** how near a leaf comes to a body past its radius, and how far along itself it turns him out as it nudges him off (a
 *  share of how far it moves him: with none he was carried round to the wall behind it) (m) */
const CLEAR = { by: 0.035, out: 0.9 };
/** how long a leaf waits for whoever's in its way before it goes back where it was (s) */
const WAITS = 2.5;
/** how far past a leaf's reach he steps out of its way to (m), the places round him looked at for one: how far off, and
 *  how many ways round; how long he's given to get there before it nudges him (s); and the longest way round a stool or
 *  a table he takes there (m) */
const ASIDE = { past: 0.06, off: [0.4, 0.7, 1, 1.3, 1.6, 2, 2.4], ways: 24, takes: 1.1, round: 2.6 };
/** how far open a leaf is before anyone it held goes through (rad) */
const PASSED = 1.1;
/** how many places of its swing a leaf is read at for whom it will meet */
const SWEPT = 16;
/** how long the room may go unshown between two frames and its doors still be seen to swing (s) */
const AWAY_FROM = 0.5;
/** how far along his way a hero walking of himself opens a shut door on it (m), read at every so many steps */
const OPENS_AT = 1.9, LOOKS = 5;
/** how far off a door is heard (m) */
const HEARD = 9;

/** The doors as the party has them: which stand open, and how this game asks for one to (game/lodgerDoors.ts). */
export const lodgerDoors: { open: boolean[]; asked: number | null; ask(k: number, open: boolean): void; heed(entered: boolean): void } = {
  open: TAVERN_LOFT.rooms.map(() => true),
  /** the door this game last asked for, till it's swung */
  asked: null,
  ask(k, open) { this.open[k] = open; },
  /** every frame he's in, `entered` as he comes in: the party's asked how they stand */
  heed() { /* (nobody to ask, alone) */ },
};

interface Hung {
  door: Door; leaf: Node; foot: Node; z: number; into: 1 | -1;
  /** how far open it stands (rad), how fast it swings, how long it's waited for somebody, and whether it's come to its stop */
  at: number; pace: number; waited: number; still: boolean;
  /** where his hero steps out of its way to, this time it swings */
  aside: Vec3 | null;
  /** whether his walk somewhere waits for it to have swung */
  held: boolean;
}

/** The way of the leaf standing `angle` open, as the sine and cosine its line takes. */
const wayOf = ({ door, into }: Hung, angle: number): [number, number] => [-door.hinge * Math.cos(angle), into * Math.sin(angle)];

/** How deep `p` is in the way of leaf `h` standing `angle` open and swinging `turn` (1 opening), and the way off it. */
function inWay(h: Hung, p: Player, angle: number, turn: number): { deep: number; x: number; z: number } | null {
  const { px, pz } = doorLine(h.door, 0, h.into, PARTITION_THICK), [ux, uz] = wayOf(h, angle);
  const [rx, rz] = [p.pos.x - px, p.pos.z - h.z - pz];
  // (the way the leaf sweeps, across it)
  const [nx, nz] = [h.door.hinge * Math.sin(angle) * turn, h.into * Math.cos(angle) * turn];
  if (rx * nx + rz * nz < 0) return null;
  const along = Math.max(0, Math.min(LEAF_WIDE, rx * ux + rz * uz));
  const deep = p.radius + CLEAR.by - Math.hypot(rx - ux * along, rz - uz * along);
  return deep > 0 ? { deep, x: nx + ux * CLEAR.out, z: nz + uz * CLEAR.out } : null;
}

/** Whether `p` stands on the upper floor of this room. */
const upHere = (p: Player): boolean => !p.away && (p.local ? standsAloft() : !!p.remote.upper);

/** How near (x, z) is to leaf `h` as it stands now (m), and the point of it nearest. */
function offLeaf(h: Hung, x: number, z: number): { off: number; x: number; z: number } {
  const { px, pz } = doorLine(h.door, 0, h.into, PARTITION_THICK), [ux, uz] = wayOf(h, h.at);
  const along = Math.max(0, Math.min(LEAF_WIDE, (x - px) * ux + (z - h.z - pz) * uz));
  const [nx, nz] = [px + ux * along, h.z + pz + uz * along];
  return { off: Math.hypot(x - nx, z - nz), x: nx, z: nz };
}

/** How long the walk from (fx, fz) to (x, z) is for `me`, or Infinity where it goes through leaf `h`, or through anything
 *  that stands there (`solid`: a planned way is clear of it already). */
function walked(h: Hung, me: Player, [fx, fz]: readonly [number, number], [x, z]: readonly [number, number], solid: boolean): number {
  const held = Math.min(me.radius, offLeaf(h, me.pos.x, me.pos.z).off) - 0.02;
  const long = Math.hypot(x - fx, z - fz), steps = Math.ceil(long / 0.1);
  for (let k = 1; k <= steps; k++) {
    const [sx, sz] = [fx + (x - fx) * (k / steps), fz + (z - fz) * (k / steps)];
    if (offLeaf(h, sx, sz).off < held || (solid && !stands(sx, sz, me.radius - 0.05, true))) return Infinity;
  }
  return long;
}

/** This game's hero kept out of leaf `h` while it swings, on the side of it he stands on. */
function keepOut(h: Hung): void {
  const me = G.player;
  if (!me || !upHere(me)) return;
  const near = offLeaf(h, me.pos.x, me.pos.z);
  if (near.off >= me.radius || near.off < 1e-4) return;
  const by = (me.radius - near.off) / near.off;
  me.pos.x += (me.pos.x - near.x) * by;
  me.pos.z += (me.pos.z - near.z) * by;
  G.arena.wall.keepIn(me.pos, me.radius);
}

/** Where `me` steps to from the way of leaf `h`: past all it reaches, on his own side, the nearest he
 *  walks straight to, else the shortest way round what stands by him: the points he goes by. */
function aside(h: Hung, me: Player): [number, number][] | null {
  const { px, pz } = doorLine(h.door, 0, h.into, PARTITION_THICK), { top } = TAVERN_LOFT;
  const here = [me.pos.x, me.pos.z] as const;
  const clear: [number, number][] = [];
  for (const off of ASIDE.off) {
    for (let way = 0; way < ASIDE.ways; way++) {
      const turn = (way / ASIDE.ways) * Math.PI * 2, x = me.pos.x + Math.sin(turn) * off, z = me.pos.z + Math.cos(turn) * off;
      if (Math.hypot(x - px, z - h.z - pz) < LEAF_WIDE + me.radius + ASIDE.past || (z - h.z) * (me.pos.z - h.z) < 0) continue;
      if (!stands(x, z, me.radius, true)) continue;
      if (walked(h, me, here, [x, z], true) < Infinity) return [[x, z]];
      clear.push([x, z]);
    }
  }
  let best: [number, number][] | null = null, least: number = ASIDE.round;
  for (const [x, z] of clear) {
    const way = wayTo(...here, x, z, me.radius, top);
    if (!way.found) continue;
    const long = way.points.reduce((sum, to, k) => sum + walked(h, me, way.points[k - 1] ?? here, to, false), 0);
    if (long < least) [least, best] = [long, way.points];
  }
  return best;
}

/** `me` sent out of the way of leaf `h`, once a swing, unless he's on his way somewhere (`warned` has him wait). */
function stepAside(h: Hung, me: Player): void {
  if (h.aside || me.walkTo || me.vel.lengthSq() >= 0.01) return;
  const to = aside(h, me)?.at(-1);
  if (to) h.aside = me.walkTo = new Vec3(to[0], TAVERN_LOFT.top, to[1]);
}

/** Leaf `h` about to swing to `to`: this game's hero, if it will meet him on its way, steps aside as it starts (left till
 *  it reached him, he was shut in between it and the stool behind him). */
function warned(h: Hung, to: number): void {
  const me = G.player, turn = Math.sign(to - h.at);
  if (!me || !upHere(me)) return;
  let met = false;
  for (let k = 1; k <= SWEPT && !met; k++) met = !!inWay(h, me, h.at + (to - h.at) * (k / SWEPT), turn);
  // (walking out of the room, he lets it swing open to him before he goes on, where it won't shut him in behind it)
  if (me.walkTo && turn > 0 && (me.pos.z - h.z) * h.into > 0) {
    h.held = true;
    me.standAside((met && aside(h, me)) || [[me.pos.x, me.pos.z]]);
  } else if (met) stepAside(h, me);
}

/** This game's hero, held for leaf `h`, let walk on: as it's come to its stop (`done`), or his way through its doorway is
 *  clear before. */
function letOn(h: Hung, done: boolean): void {
  const me = G.player;
  if (!h.held || (!done && walked(h, me, [me.pos.x, me.pos.z], [h.door.x, h.z + h.into * 0.1], true) === Infinity)) return;
  h.held = false;
  me.standAside(null);
}

/** Whether leaf `h` may go on to `angle`: this game's hero nudged off its way there, anyone else waited for. */
function goesTo(h: Hung, angle: number, turn: number): boolean {
  for (const p of G.players) {
    if (!upHere(p)) continue;
    const met = inWay(h, p, angle, turn);
    if (!met) continue;
    if (!p.local) return false;
    stepAside(h, p);
    if ((h.held || (h.aside && p.walkTo === h.aside)) && h.waited < ASIDE.takes) return false;
    const from = { x: p.pos.x, z: p.pos.z };
    p.pos.x += met.x * met.deep;
    p.pos.z += met.z * met.deep;
    G.arena.wall.keepIn(p.pos, p.radius);
    // (against a wall, or a bed: he's where he was, and it waits)
    const pinned = G.arena.obstacles.some((o) => o.aloft !== false && Math.hypot(p.pos.x - o.x, p.pos.z - o.z) < o.r + p.radius - 0.02);
    const still = inWay(h, p, angle, turn);
    if (!pinned && (!still || still.deep < CLEAR.by)) continue;
    p.pos.x = from.x;
    p.pos.z = from.z;
    return false;
  }
  return true;
}

/** The doors hung in room `b`'s partitions made live: a frame of them, and where leaf `k` stands now (the room's frame),
 *  for what's seen through (world/tavernLoftLive.ts). */
export function liveDoors(b: Build, tops: Node): { step(dt: number): void; lineOf(k: number): [number, number, number, number] } {
  const { corridor, rooms } = TAVERN_LOFT;
  const hung = rooms.map(({ side, door: x, hinge, open }, k): Hung => ({
    door: { x, hinge, open, number: k + 1 }, leaf: tops.getObjectByName(`${TAVERN_LEAF} ${k + 1}`)!,
    foot: b.g.getObjectByName(`${TAVERN_LEAF_FOOT} ${k + 1}`)!,
    z: corridor[side], into: side === 'back' ? -1 : 1, at: open, pace: 0, waited: 0, still: true, aside: null, held: false,
  }));
  /** What a body is kept off where leaf `h` has come to its stop, or nothing while it swings. */
  const line = (h: Hung): void => {
    b.wall.swing(leafLine(h.door.number, true), !h.still || h.at === 0, false);
    b.wall.swing(leafLine(h.door.number, false), !h.still || h.at !== 0, true);
  };
  const turned = (h: Hung, angle: number): void => {
    h.at = angle;
    h.leaf.rotation.y = h.foot.rotation.y = h.into * h.door.hinge * angle;
  };
  const heard = (h: Hung, sound: (pan: number, loud: number) => void): void => {
    const off = G.player && standsAloft() ? Math.hypot(G.player.pos.x - h.door.x, G.player.pos.z - h.z) : HEARD;
    if (off < HEARD) sound(0, (1 - off / HEARD) ** 1.5);
  };
  hung.forEach(line);

  /** Leaf `k` swung on toward its stop. */
  const swing = (h: Hung, k: number, dt: number): void => {
    const to = lodgerDoors.open[k] ? h.door.open : 0, left = Math.abs(to - h.at);
    if (!left) {
      if (h.still) return;
      h.still = true;
      h.pace = h.waited = 0;
      h.aside = null;
      letOn(h, true);
      if (lodgerDoors.asked === k) lodgerDoors.asked = null;
      line(h);
      if (to === 0) heard(h, lodgerDoor.shut);
      return;
    }
    if (h.still) {
      h.still = false;
      line(h);
      warned(h, to);
      heard(h, lodgerDoor.swing);
    }
    keepOut(h);
    const turn = Math.sign(to - h.at);
    h.pace = Math.min(h.pace + (SWING.most / SWING.up) * dt, SWING.most, Math.max(SWING.least, left * SWING.slows));
    const next = left <= h.pace * dt ? to : h.at + turn * h.pace * dt;
    if (goesTo(h, next, turn)) {
      h.waited = 0;
      turned(h, next);
      if (h.at > PASSED) letOn(h, false);
      return;
    }
    h.pace = 0;
    h.waited += dt;
    if (h.waited < WAITS || lodgerDoors.asked !== k) return;
    h.waited = 0;
    letOn(h, true);
    lodgerDoors.ask(k, !lodgerDoors.open[k]);
  };

  /** A hero walking of himself (a thing clicked, a place on the map) opens the shut door on his way as he comes to it. */
  const openAhead = (): void => {
    const me = G.player;
    if (!me?.walkTo || !standsAloft()) return;
    let [x, z] = [me.pos.x, me.pos.z];
    for (let look = 1; look <= LOOKS; look++) {
      const next = me.wayAhead((OPENS_AT * look) / LOOKS);
      if (!next) return;
      hung.forEach((h, k) => {
        if (lodgerDoors.open[k] || (z - h.z) * (next[1] - h.z) > 0 || z === next[1]) return;
        const at = x + (next[0] - x) * ((h.z - z) / (next[1] - z));
        if (Math.abs(at - h.door.x) < LEAF_WIDE / 2) lodgerDoors.ask(k, true);
      });
      [x, z] = next;
    }
  };

  let shown = -Infinity;
  return {
    step(dt) {
      // (come in, he finds them as they stand)
      const entered = G.time - shown > AWAY_FROM;
      lodgerDoors.heed(entered);
      if (entered) {
        hung.forEach((h, k) => {
          turned(h, lodgerDoors.open[k] ? h.door.open : 0);
          h.still = true;
          line(h);
        });
      }
      shown = G.time;
      openAhead();
      hung.forEach((h, k) => swing(h, k, dt));
    },
    lineOf(k) {
      const h = hung[k], { px, pz, ex, ez } = doorLine(h.door, h.at, h.into, PARTITION_THICK);
      return [px, h.z + pz, ex, h.z + ez];
    },
  };
}
