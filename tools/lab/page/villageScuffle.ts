// `lab villagelife --only scuffle`: the two roosters' scuffle, run on the game's own animals frame by frame. It must
// come about, stay clear of everything that stands, end with both on the ground and going about again; a hero who
// comes up to it breaks it up, and so does a partner. Pictured at its turns.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { animalsNow, scuffleNow, updateAnimals } from '../../../src/game/villageAnimals';
import { STANDS } from '../../../src/world/beasts/scuffle';
import { resolveWorld } from '../../../src/world/collision';
import { G } from '../../../src/state';
import { tileOf } from './hallGlow';
import { countedFrame } from './villageHallCull';

const FRAME = 1 / 60;
/** how long one may take to come about, to go on, and to be broken up (s) */
const WITHIN = { comes: 60, lasts: 14, breaks: 1.2 };
/** the most either may come into a thing (m), how near the two may come (m),
 * how far each must be off after a break (m) */
const INTO = 0.02;
const NEAREST = 0.3;
const MADE_OFF = 1.6;
/** when it's pictured (s into the fight) */
const MOMENTS: [string, number][] = [
  ['face each other', 1.9], ['leap', 3.18], ['leap again', 4.24], ['one gives way', 6.9], ['the other crows', 9.0],
];

/** The animals' next frame, nothing drawn. */
function goOn(): void {
  G.time += FRAME;
  updateAnimals(FRAME);
}

/** `until` it's so, or `most` seconds: how long that took (s), or null. */
function waited(until: () => boolean, most: number, each?: () => void): number | null {
  for (let t = 0; t < most; t += FRAME) {
    if (until()) return t;
    goOn();
    each?.();
  }
  return null;
}

/** The hero stood well off the yard's middle, in sight of it. */
function heroAside(): void {
  const { x, z } = scuffleNow()!.pair[0].animal;
  G.player.place(new Vec3(x - 7.5, 0, z + 3), 0);
}

/** A fight begun: how long it took to come about (s), or null. */
function begun(): number | null {
  const scuffle = scuffleNow()!;
  scuffle.soon();
  return waited(() => scuffle.stage === 'fight', WITHIN.comes);
}

/** The two of them seen from beside, as `label`. */
function pictured(lab: Lab, label: string): Pictured {
  const { pair: [a, b] } = scuffleNow()!;
  const middle = new Vec3((a.x + b.x) / 2, 0.38, (a.z + b.z) / 2);
  const across = Math.atan2(a.x - b.x, a.z - b.z) + Math.PI / 2;
  const off = Math.max(2.1, Math.hypot(a.x - b.x, a.z - b.z) * 1.5);
  G.camera.position.set(middle.x + Math.sin(across) * off, 0.85, middle.z + Math.cos(across) * off);
  G.camera.lookAt(middle);
  G.camera.updateMatrixWorld(true);
  return { label: `scuffle ${label}`, tiles: [tileOf(label, countedFrame(lab).canvas)], notes: [] };
}

/** A fight broken up by someone at its edge, put there by `comes`: what went wrong, or null. */
function brokenUp(who: string, comes: (at: Vec3) => void): string | null {
  heroAside();
  if (begun() === null) return `no scuffle came about for ${who} to break up`;
  const scuffle = scuffleNow()!;
  waited(() => scuffle.t > 1.5, 3);
  const at = new Vec3(scuffle.at.x + 1.2, 0, scuffle.at.z);
  comes(at);
  if (waited(() => scuffle.stage === 'apart', WITHIN.breaks) === null) return `${who} beside them doesn't break it up`;
  waited(() => false, 2.5);
  const near = Math.min(...scuffle.pair.map((a) => Math.hypot(a.x - at.x, a.z - at.z)));
  return near < MADE_OFF ? `one stays ${near.toFixed(1)} m from ${who} who broke it up` : null;
}

/** The whole of it. `canary`, a post stands where they fight, which the reading must find them in. */
export async function scuffleSeen(
  lab: Lab, problems: string[], lines: string[], canary: boolean,
): Promise<Pictured[]> {
  const scuffle = scuffleNow();
  if (!scuffle) {
    problems.push('villagelife: there are no two roosters to scuffle');
    return [];
  }
  const say = (what: string): void => { problems.push(`villagelife: the roosters' scuffle: ${what}`); };
  heroAside();
  await lab.step(4);
  const came = begun();
  if (came === null) {
    say('never came about');
    return [];
  }
  const post = { x: scuffle.at.x, z: scuffle.at.z, r: 0.4, h: 1 };
  if (canary) G.arena.obstacles.push(post);
  const moments: Pictured[] = [];
  const read = { into: 0, nearest: Infinity, high: 0, strays: 0, others: Infinity };
  const left = [...MOMENTS];
  const { fought } = scuffle;
  const rest = animalsNow().filter((a) => !scuffle.pair.includes(a));
  const [a, b] = scuffle.pair;
  const took = waited(() => scuffle.fought > fought, WITHIN.lasts, () => {
    for (const one of scuffle.pair) {
      const at = { x: one.x, z: one.z };
      resolveWorld(at, one.habits.body);
      read.into = Math.max(read.into, Math.hypot(at.x - one.x, at.z - one.z));
      read.high = Math.max(read.high, one.beast.root.position.y);
      if (scuffle.holds(one)) read.strays = Math.max(read.strays, Math.hypot(one.x - scuffle.at.x,
        one.z - scuffle.at.z));
    }
    read.nearest = Math.min(read.nearest, Math.hypot(a.x - b.x, a.z - b.z));
    if (scuffle.t > 2) {
      for (const one of rest) read.others = Math.min(read.others, Math.hypot(one.x - scuffle.at.x,
        one.z - scuffle.at.z));
    }
    if (left.length && scuffle.stage === 'fight' && scuffle.t >= left[0][1]) moments.push(pictured(lab,
      left.shift()![0]));
  });
  if (canary) G.arena.obstacles.splice(G.arena.obstacles.indexOf(post), 1);
  const m = (metres: number): string => `${metres.toFixed(2)} m`;
  lines.push(`scuffle: came about in ${came.toFixed(1)} s, `
    + `over in ${took?.toFixed(1) ?? 'never'} s; the two ${m(read.nearest)} `
    + `apart at the nearest, ${m(read.high)} off the ground, ${m(read.strays)} `
      + `from its middle, ${m(read.into)} into anything; `
    + `the nearest other animal ${m(read.others)} off`);
  if (took === null) say('never ended');
  if (read.into > INTO) say(`took one ${m(read.into)} into something`);
  if (read.nearest < NEAREST) say(`brought them ${m(read.nearest)} apart, into each other`);
  if (read.strays > STANDS + 0.35) say(`took one ${m(read.strays)} from its middle`);
  if (scuffle.pair.some((one) => one.beast.root.position.y > 0)) say('left one off the ground');
  const went = scuffle.pair.map((one) => [one.x, one.z]);
  waited(() => false, 25);
  if (scuffle.pair.every((one, k) => Math.hypot(one.x - went[k][0],
    one.z - went[k][1]) < 0.5)) say('left both standing after');
  const byHero = brokenUp('the hero', (at) => G.player.place(at, 0));
  const partner = { pos: new Vec3() };
  const byPartner = brokenUp('a partner', (at) => {
    partner.pos.copy(at);
    G.players.push(partner as unknown as typeof G.player);
  });
  if (G.players.includes(partner as unknown as typeof G.player)) G.players.pop();
  for (const wrong of [byHero, byPartner]) if (wrong) say(wrong);
  lines.push(`scuffle: ${byHero ?? 'the hero breaks it up'}; ${byPartner ?? 'a partner breaks it up'}`);
  return moments;
}
