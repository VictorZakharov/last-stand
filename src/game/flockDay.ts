// A flock's day, worked out ahead: where each of its sheep or cows grazes, steps on, looks up, lies down and gets up
// again, for some ten minutes that end as they began. It's made from the flock's own seed alone and read by the
// party's one clock (`villageClock`), so every game shows each of them in the same place doing the same thing with
// nothing sent over the link, and one who joins late finds them there. From Kenneth: "ensure everything in synced for
// all people in party"; and of their movement: "I expect great animations". Each keeps its own time: one wanders off
// and the rest drift after it, one looks up and those by it look too, a few lie down to chew while the others graze on.
import { chance, soft } from '../world/beasts/lively';
import { inTwo } from '../world/beasts/manner';

/** What one of them is at: cropping where it stands, or a step or two on with its head down; walking, turning about,
 *  looking up at something, standing to chew, lying down to. */
export type Doing = 'chew' | 'creep' | 'graze' | 'lie' | 'look' | 'turn' | 'walk';
export interface Spell {
  does: Doing; from: number; to: number;
  x: number; z: number; facing: number;
  /** of a walk: its line, where it's gone to along it, how long it is, how fast, and how long it takes to come to that */
  line?: readonly (readonly [x: number, z: number, along: number, facing: number])[]; long?: number; speed?: number; eases?: number;
  /** of a turn: how far round; of a look: where to, from straight ahead */
  by?: number;
}
export interface FlockDay { kind: 'cow' | 'sheep'; lasts: number; each: readonly (readonly Spell[])[] }

/** How each kind goes: its walk and its grazing step (m/s), how long it takes to get going, how far apart they keep (m),
 *  how fast it turns (rad/s), how long it takes to lie down and get up, and to lower or lift its head (s). */
const WAYS = {
  sheep: { walk: 0.72, creep: 0.2, eases: 2.0, apart: 1.3, turns: 0.95, lies: 3, head: 0.85, step: [0.35, 1.0], graze: [5, 15] },
  cow: { walk: 0.84, creep: 0.17, eases: 3.0, apart: 2.45, turns: 0.48, lies: 5.4, head: 1.5, step: [0.5, 1.3], graze: [9, 22] },
} as const;
/** How far each kind's body goes ahead of where it stands and behind, and how broad it is (m). */
const BODY = { sheep: [0.45, 0.49, 0.37], cow: [0.95, 0.75, 0.6] } as const;
export const LASTS = 600;
const TAU = Math.PI * 2, wrapped = (a: number): number => a - TAU * Math.round(a / TAU);

/** How far along a walk `long` it is `u` s into it, and how fast it's going: eased off and eased to a stand. */
function gone(u: number, long: number, speed: number, eases: number): [along: number, speed: number] {
  const v = Math.min(speed, long / eases), all = long / v + eases, into = (w: number): number => { const p = Math.min(1, Math.max(0, w / eases)); return v * eases * (p ** 3 - p ** 4 / 2); };
  if (u <= 0) return [0, 0];
  if (u >= all) return [long, 0];
  if (u < eases) return [into(u), v * soft(u / eases)];
  if (u > all - eases) return [long - into(all - u), v * soft((all - u) / eases)];
  return [v * eases / 2 + v * (u - eases), v];
}
const takes = (long: number, speed: number, eases: number): number => long / Math.min(speed, long / eases) + eases;

/** A line from one place and way of facing round to another. */
function lineTo(x: number, z: number, facing: number, tx: number, tz: number): { line: [number, number, number, number][]; long: number; bends: number } {
  const far = Math.hypot(tx - x, tz - z), end = Math.atan2(tx - x, tz - z), reach = far * 0.42;
  const ax = x + Math.sin(facing) * reach, az = z + Math.cos(facing) * reach, bx = tx - Math.sin(end) * reach, bz = tz - Math.cos(end) * reach;
  const line: [number, number, number, number][] = [[x, z, 0, facing]];
  let long = 0, bends = 0;
  for (let k = 1; k <= 24; k++) {
    const t = k / 24, u = 1 - t, px = u ** 3 * x + 3 * u * u * t * ax + 3 * u * t * t * bx + t ** 3 * tx, pz = u ** 3 * z + 3 * u * u * t * az + 3 * u * t * t * bz + t ** 3 * tz;
    const [qx, qz, , was] = line[k - 1], step = Math.hypot(px - qx, pz - qz);
    const dx = u * u * (ax - x) + 2 * u * t * (bx - ax) + t * t * (tx - bx), dz = u * u * (az - z) + 2 * u * t * (bz - az) + t * t * (tz - bz), way = was + wrapped(Math.atan2(dx, dz) - was);
    long += step;
    bends = Math.max(bends, Math.abs(way - was) / Math.max(step, 1e-3));
    line.push([px, pz, long, way]);
  }
  return { line, long, bends };
}
/** Where on a line it is, `along` it. */
function onLine(line: NonNullable<Spell['line']>, along: number): [x: number, z: number, facing: number] {
  let k = 1;
  while (k < line.length - 1 && line[k][2] < along) k++;
  const a = line[k - 1], b = line[k], f = Math.min(1, Math.max(0, (along - a[2]) / Math.max(1e-6, b[2] - a[2])));
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[3] + (b[3] - a[3]) * f];
}
/** Where one is at `t` of a spell. */
function stands(s: Spell, t: number): [x: number, z: number, facing: number, speed: number] {
  if (s.line) {
    const [along, speed] = gone(t - s.from, s.long!, s.speed!, s.eases!), [x, z, facing] = onLine(s.line, along);
    return [x, z, facing, speed];
  }
  return [s.x, s.z, s.facing + (s.by && s.does === 'turn' ? s.by * soft((t - s.from) / (s.to - s.from)) : 0), 0];
}
const spellAt = (spells: readonly Spell[], t: number): number => {
  let low = 0, high = spells.length - 1;
  while (low < high) { const mid = (low + high + 1) >> 1; if (spells[mid].from <= t) low = mid; else high = mid - 1; }
  return low;
};

export interface Grazer { x: number; z: number; facing: number }
/** The day of a flock of `kind` that stands so, on the ground `open` says is its own: of a few, the first that brings each
 *  of them back to where it began with none walking into another, or the one they touch least in. */
export function* flockDaySteps(kind: 'cow' | 'sheep', flock: readonly Grazer[], open: (x: number, z: number) => boolean, seed: number): Generator<void, FlockDay, undefined> {
  let best: FlockDay | null = null, least = Infinity;
  for (let k = 0; k < 9 && least > 0; k++) {
    const day = yield* dayOf(kind, flock, open, seed + k * 101), touch = (comesRound(day) ? 0 : LASTS) + (yield* touching(day));
    if (touch < least) { best = day; least = touch; }
  }
  return best!;
}
/** The same at once (a test's). */
export function flockDay(...of: Parameters<typeof flockDaySteps>): FlockDay {
  const steps = flockDaySteps(...of);
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}
/** Whether every one of them ends its day where it began it. */
export const comesRound = ({ each }: FlockDay): boolean => each.every((spells) => {
  const [x, z, facing] = stands(spells[spells.length - 1], LASTS), a = spells[0];
  return Math.hypot(x - a.x, z - a.z) < 0.05 && Math.abs(wrapped(facing - a.facing)) < 0.05;
});

/** How many seconds of a day any two of them are in each other, each as long and as broad as its body. */
export function* touching(day: FlockDay): Generator<void, number, undefined> {
  const [ahead, behind, broad] = BODY[day.kind], all = ahead + behind;
  let seconds = 0;
  for (let t = 0; t < LASTS; t++) {
    const at = day.each.map((spells) => stands(spells[spellAt(spells, t)], t));
    for (let i = 1; i < at.length; i++) for (let j = 0; j < i; j++) {
      const [ax, az, af] = at[i], [bx, bz, bf] = at[j];
      if (Math.hypot(ax - bx, az - bz) > all + broad) continue;
      let near = Infinity;
      for (let u = 0; u < 7; u++) for (let w = 0; w < 7; w++) {
        const p = u / 6 * all - behind, q = w / 6 * all - behind;
        near = Math.min(near, Math.hypot(ax + Math.sin(af) * p - bx - Math.sin(bf) * q, az + Math.cos(af) * p - bz - Math.cos(bf) * q));
      }
      if (near < broad) seconds++;
    }
    if (t % 100 === 99) yield;
  }
  return seconds;
}

function* dayOf(kind: 'cow' | 'sheep', flock: readonly Grazer[], open: (x: number, z: number) => boolean, seed: number): Generator<void, FlockDay, undefined> {
  const ways = WAYS[kind];
  let drawn = 0;
  const rng = (): number => chance(++drawn, seed), within = ([a, b]: readonly [number, number]): number => a + (b - a) * rng();
  // (and two that were put down on one spot, stood apart)
  const home = flock.map((g) => {
    // (one put down by a wall or a tree, out from it to where it can stand)
    for (let k = 0; k < 260; k++) { const r = k * 0.03, a = k * 2.4, x = g.x + Math.sin(a) * r, z = g.z + Math.cos(a) * r; if (open(x, z)) return { ...g, x, z }; }
    return { ...g };
  });
  for (let pass = 0; pass < 60; pass++) for (let i = 0; i < home.length; i++) for (let j = 0; j < i; j++) {
    const a = home[i], b = home[j], dx = a.x - b.x, dz = a.z - b.z, off = Math.hypot(dx, dz) || 0.01, short = ways.apart * 1.25 - off;
    if (short <= 0) continue;
    for (const [one, way] of [[a, 1], [b, -1]] as const) { const nx = one.x + way * dx / off * short * 0.55, nz = one.z + way * dz / off * short * 0.55; if (open(nx, nz)) { one.x = nx; one.z = nz; } }
  }
  const cx = home.reduce((s, g) => s + g.x, 0) / home.length, cz = home.reduce((s, g) => s + g.z, 0) / home.length;
  const each: Spell[][] = home.map(() => []), now = home.map((g) => ({ ...g, t: 0, moved: 0, rests: false }));
  // (what the flock does: it grazes, drifts somewhere else, grazes there, rests, drifts back)
  const plans: { from: number; mode: 'graze' | 'home' | 'rest'; x: number; z: number }[] = [];
  const near = (): [number, number] => {
    for (let k = 0; k < 40; k++) { const a = rng() * TAU, r = 1.5 + rng() * 5, x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r; if (open(x, z)) return [x, z]; }
    return [cx, cz];
  };
  const [px, pz] = near(), [qx, qz] = near(), rest = 175 + rng() * 60;
  plans.push({ from: 0, mode: 'graze', x: cx, z: cz }, { from: 60 + rng() * 50, mode: 'graze', x: px, z: pz }, { from: rest, mode: 'rest', x: px, z: pz },
    { from: rest + 115 + rng() * 40, mode: 'graze', x: qx, z: qz }, { from: LASTS - 140, mode: 'home', x: cx, z: cz });
  const starts: { t: number; x: number; z: number; by: number }[] = [];
  for (let t = 18 + rng() * 25; t < LASTS - 150; t += 48 + rng() * 55) { const a = rng() * TAU; starts.push({ t, x: cx + Math.sin(a) * 30, z: cz + Math.cos(a) * 30, by: Math.floor(rng() * home.length) }); }

  const placeAt = (j: number, t: number): [number, number] => {
    const spells = each[j];
    if (!spells.length || t >= now[j].t) return [now[j].x, now[j].z];
    const [x, z] = stands(spells[spellAt(spells, t)], t);
    return [x, z];
  };
  const put = (i: number, does: Doing, lasts: number, more: Partial<Spell> = {}): void => {
    const one = now[i], to = Math.min(LASTS, one.t + lasts), s: Spell = { does, from: one.t, to, x: one.x, z: one.z, facing: one.facing, ...more };
    each[i].push(s);
    if (s.line) { const [x, z, , facing] = s.line[s.line.length - 1]; Object.assign(one, { x, z, facing }); } else if (does === 'turn') one.facing += s.by!;
    one.t = to;
  };
  /** Off toward (x, z), no further than `most`: the best of a few ways there that's open, and nobody's in. */
  const goes = (i: number, does: 'creep' | 'walk', x: number, z: number, most: number, close = 1): boolean => {
    const apart = ways.apart * close;
    const one = now[i], speed = ways[does], eases = does === 'creep' ? ways.eases * 0.7 : ways.eases, far = Math.hypot(x - one.x, z - one.z), toward = far > 0.3 ? Math.atan2(x - one.x, z - one.z) : one.facing;
    let best: ReturnType<typeof lineTo> | null = null, least = Infinity;
    for (let k = 0; k < 22; k++) {
      const exact = k === 0 && far <= most, way = toward + (k ? (rng() - 0.5) * Math.min(5, 0.5 + k * 0.3) : 0), on = exact ? far : Math.min(most, Math.max(0.3, far)) * (0.55 + rng() * 0.45);
      const tx = exact ? x : one.x + Math.sin(way) * on, tz = exact ? z : one.z + Math.cos(way) * on;
      const line = lineTo(one.x, one.z, one.facing, tx, tz);
      if (line.bends * Math.min(speed, line.long / eases) > ways.turns * 1.15 || line.long > on * 1.9) continue;
      const score = Math.hypot(tx - x, tz - z) + 0.25 * Math.abs(wrapped(way - one.facing)), lasts = takes(line.long, speed, eases);
      if (score >= least || one.t + lasts > LASTS - (does === 'creep' ? 1 : 0)) continue;
      let clear = true;
      for (let u = 0; clear && u <= lasts + 1e-6; u += lasts / Math.ceil(lasts / 0.5)) {
        const [ax, az] = onLine(line.line, gone(u, line.long, speed, eases)[0]);
        clear = open(ax, az) && now.every((_, j) => { if (j === i) return true; const [bx, bz] = placeAt(j, one.t + u); return Math.hypot(ax - bx, az - bz) > apart; });
      }
      // (nor where one of them is to come by after)
      for (let j = 0; clear && j < now.length; j++) for (let t = one.t + lasts; clear && j !== i && t < now[j].t; t += 0.7) { const [bx, bz] = placeAt(j, t); clear = Math.hypot(tx - bx, tz - bz) > apart; }
      if (clear) { best = line; least = score; }
    }
    if (!best) return false;
    put(i, does, takes(best.long, speed, eases), { line: best.line, long: best.long, speed, eases });
    return true;
  };
  const turns = (i: number, to: number): void => { const by = wrapped(to - now[i].facing); if (Math.abs(by) > 0.25) put(i, 'turn', Math.max(1, Math.abs(by) / ways.turns * 1.5), { by }); };
  /** Head down for `lasts`, unless something makes it look up first. */
  const grazes = (i: number, lasts: number, until = LASTS): void => {
    const one = now[i], start = starts.find(({ t, by }) => { const at = t + (by === i ? 0 : 0.35 + 1.5 * chance(i * 7 + Math.floor(t), seed + 1)); return at > one.t + ways.head && at < one.t + lasts; });
    if (start && chance(i + Math.floor(start.t) * 3, seed + 2) < 0.78) {
      put(i, 'graze', Math.max(ways.head + 0.1, start.t + (start.by === i ? 0 : 0.35 + 1.5 * chance(i * 7 + Math.floor(start.t), seed + 1)) - one.t));
      const at = Math.max(-1.15, Math.min(1.15, wrapped(Math.atan2(start.x - one.x, start.z - one.z) - one.facing)));
      put(i, 'look', 2.4 + rng() * 3.2, { by: at });
      return;
    }
    put(i, 'graze', Math.max(ways.head + 0.1, Math.min(lasts, Math.max(0.5, until - one.t))));
  };
  for (let guard = 0; guard < home.length * 400; guard++) {
    if (guard % 12 === 11) yield;
    const i = now.reduce((a, one, k) => (one.t < now[a].t ? k : a), 0), one = now[i];
    if (one.t >= LASTS) break;
    const at = plans.reduce((a, p, k) => (p.from <= one.t ? k : a), 0), plan = plans[at], ends = plans[at + 1]?.from ?? LASTS;
    const a = i * 2.4 + seed + at, r = ways.apart * (0.9 + 0.62 * Math.sqrt(i) * (1 + 0.25 * Math.sin(seed + i))), gx = plan.x + Math.sin(a) * r, gz = plan.z + Math.cos(a) * r;
    if (plan.mode === 'home') {
      // (back to where it began, and faced as it was)
      const g = home[i], off = Math.hypot(one.x - g.x, one.z - g.z);
      if (off < 0.02 && Math.abs(wrapped(one.facing - g.facing)) < 0.02) { put(i, 'graze', LASTS - one.t); continue; }
      if (off < 0.02) { turns(i, g.facing); if (Math.abs(wrapped(one.facing - g.facing)) > 0.02) put(i, 'turn', 1.2, { by: wrapped(g.facing - one.facing) }); continue; }
      if (one.t > LASTS - 9) { put(i, 'graze', LASTS - one.t); continue; }
      if (one.moved !== at) { one.moved = at; grazes(i, 1.5 + rng() * 9); continue; }
      const late = (one.t - plan.from) / (LASTS - plan.from), close = late > 0.7 ? 0.55 : late > 0.4 ? 0.85 : 1;
      if (goes(i, 'walk', g.x, g.z, 20, close) && Math.hypot(one.x - g.x, one.z - g.z) < 1.5) continue;
      const to = Math.atan2(g.x - one.x, g.z - one.z);
      if (Math.abs(wrapped(to - one.facing)) > 0.5) turns(i, to);
      else if (rng() < 0.35 || !goes(i, 'walk', plan.x + (rng() - 0.5) * 9, plan.z + (rng() - 0.5) * 9, 4, close)) grazes(i, 1.5 + rng() * 2);
      continue;
    }
    if (one.moved !== at) {
      // (each in its own time: one sets off and the others follow)
      one.moved = at;
      one.rests = plan.mode === 'rest' && rng() < (kind === 'cow' ? 0.8 : 0.7);
      if (at) { grazes(i, 1 + rng() * (kind === 'cow' ? 16 : 9)); continue; }
    }
    if (plan.mode === 'rest' && one.rests) {
      one.rests = false;
      if (ends - one.t > 40) { put(i, 'chew', 1.5 + rng() * 4); put(i, 'lie', ends - one.t - 12 + rng() * 26); put(i, 'chew', 2.6 + rng() * 3); continue; }
    }
    const off = Math.hypot(one.x - gx, one.z - gz), last = each[i][each[i].length - 1]?.does;
    if (off > 3.2 && last !== 'walk' && goes(i, 'walk', gx, gz, 7)) continue;
    if (last === 'graze') {
      const k = rng(), to = off > 1.2 ? Math.atan2(gx - one.x, gz - one.z) : one.facing + (rng() - 0.5) * 1.6;
      if (k < 0.74) {
        const on = within(ways.step), way = one.facing + Math.max(-0.9, Math.min(0.9, wrapped(to - one.facing)));
        if (goes(i, 'creep', one.x + Math.sin(way) * on, one.z + Math.cos(way) * on, on)) continue;
        turns(i, Math.atan2(plan.x - one.x, plan.z - one.z) + (rng() - 0.5));
        continue;
      }
      if (k < 0.84) { put(i, 'chew', 3 + rng() * 6); continue; }
      if (k < 0.92) { put(i, 'look', 2 + rng() * 3, { by: (rng() - 0.5) * 2 }); continue; }
      if (goes(i, 'walk', gx + (rng() - 0.5) * 3, gz + (rng() - 0.5) * 3, 4)) continue;
    }
    grazes(i, within(ways.graze), ends + 8);
  }
  return { kind, lasts: LASTS, each };
}

/** One of a flock as it is now: where, how it goes, and how far into each thing it does (0..1; `look` rad). */
export interface Shown { x: number; z: number; facing: number; speed: number; turn: number; feed: number; look: number; lie: number; chew: number; hark: number; shake: number; does: Doing }
/** How the `k`th of a flock is at `t` of the party's clock. */
export function grazing({ kind, lasts, each }: FlockDay, k: number, clock: number): Shown {
  const ways = WAYS[kind], spells = each[k], t = ((clock % lasts) + lasts) % lasts, n = spellAt(spells, t), s = spells[n], was = spells[(n + spells.length - 1) % spells.length], u = t - s.from;
  const [x, z, facing, speed] = stands(s, t), [, , ahead] = stands(s, Math.min(s.to, t + 0.05)), [, , behind] = stands(s, Math.max(s.from, t - 0.05));
  const over = (tell: (d: Spell) => number, takes: number): number => { const a = tell(was), b = tell(s); return a + (b - a) * soft(u / takes); };
  const lies = s.does === 'lie' ? inTwo(Math.min(1, u / ways.lies, (s.to - t) / (ways.lies * 0.85))) : 0;
  return {
    x, z, facing, speed, does: s.does, turn: (ahead - behind) / 0.1,
    feed: over(({ does }) => (does === 'graze' || does === 'creep' ? 1 : 0), ways.head), look: over(({ does, by }) => (does === 'look' ? by! : 0), 0.55),
    chew: s.does === 'lie' ? soft((u - ways.lies - 2) / 1.5) * soft((s.to - t - ways.lies) / 1.5) : over(({ does }) => (does === 'chew' ? 1 : 0), 0.7), hark: over(({ does }) => (does === 'look' ? 1 : 0), 0.35),
    lie: lies, shake: was.does === 'lie' && u < 1.7 ? soft((u - 0.35) / 0.25) * soft((1.6 - u) / 0.5) : 0,
  };
}
