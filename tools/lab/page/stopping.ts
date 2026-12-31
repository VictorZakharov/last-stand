// An arrow's and a bolt's stopping power (tools/lab `stopping`, src/combat/stopping.ts): a foe stood before the ranger
// and shot for real at its chest, its left and right shoulder and its left and right leg, at full draw and short of it.
// Read off the foe as the shot lands: whether it fell, was stopped, limps or is slowed, and on which side. Then it is
// let walk at the hero, and its pace is held against its own speed and its body's dip against a limp's.
import { Raycaster, Vec3 } from './sceneApi.ts';
import type { HullHit } from '../../../src/entities/models/hulls';
import { castSolid } from '../../../src/fx/stuckArrows';
import type { Fixture, Lab, Pictured, Report, Tile } from './lab';
import type { Enemy } from '../../../src/entities/enemy';
import type { EnemyId } from '../../../src/data/enemies';
import { G } from '../../../src/state';
import { SHOT_POWER } from '../../../src/combat/stopping';
import { bindKnown, pressing, skillNamed } from './cast';
import { takeUp } from './crossbowNight';
import { boxRound, tileOf } from './hallGlow';
import { heroBack, standGone, standOf, turnFoe } from './headshots';
import { drawFrame } from './light';
import { drawAt, letGo } from './shots';

/** What `lab stopping` is asked. */
export interface StoppingOptions {
  fixture: Fixture;
  /** picture each foe through its reaction */
  pictures: boolean;
  /** film the shots of `FILMED` instead, close up on the foe */
  film: boolean;
  /** the shots' power taken away for one shot, which must be found doing nothing */
  canary: boolean;
}

type Part = 'chest' | 'left shoulder' | 'right shoulder' | 'left leg' | 'right leg';
type Effect = 'falls' | 'stops' | 'limps left' | 'limps right' | 'shoulder' | 'slows' | 'nothing';

interface Case {
  weapon: 'Hunting Bow' | 'Crossbow';
  kind: EnemyId;
  skill: string;
  part: Part;
  /** drawn to full, or let go as soon as it looses */
  full: boolean;
  want: Effect;
  /** met as a column, as a crowd's far foes and every foe on a server are */
  column?: boolean;
}

/** the same shots at a foe whose body isn't there to be met */
const COLUMNS: Case[] = ([
  ['chest', 'stops'], ['left leg', 'limps left'], ['right leg', 'limps right'],
] as [Part, Effect][]).map(([part, want]) => (
  { weapon: 'Hunting Bow', kind: 'husk', skill: 'nockShot', part, full: true, want, column: true }));

/** by foe size and shot: the small fall, the middling stop or slow, the big only slow; a short draw does nothing */
const CASES: Case[] = [
  { weapon: 'Hunting Bow', kind: 'husk', skill: 'nockShot', part: 'chest', full: true, want: 'stops' },
  { weapon: 'Hunting Bow', kind: 'husk', skill: 'nockShot', part: 'chest', full: false, want: 'nothing' },
  { weapon: 'Hunting Bow', kind: 'husk', skill: 'piercingShot', part: 'chest', full: true, want: 'falls' },
  { weapon: 'Hunting Bow', kind: 'brute', skill: 'piercingShot', part: 'chest', full: true, want: 'slows' },
  { weapon: 'Hunting Bow', kind: 'brute', skill: 'nockShot', part: 'left leg', full: true, want: 'limps left' },
  { weapon: 'Hunting Bow', kind: 'brute', skill: 'nockShot', part: 'right leg', full: true, want: 'limps right' },
  { weapon: 'Hunting Bow', kind: 'brute', skill: 'nockShot', part: 'left leg', full: false, want: 'nothing' },
  { weapon: 'Hunting Bow', kind: 'brute', skill: 'nockShot', part: 'left shoulder', full: true, want: 'shoulder' },
  { weapon: 'Hunting Bow', kind: 'husk', skill: 'nockShot', part: 'left leg', full: true, want: 'limps left' },
  { weapon: 'Hunting Bow', kind: 'husk', skill: 'nockShot', part: 'right shoulder', full: true, want: 'shoulder' },
  { weapon: 'Crossbow', kind: 'husk', skill: 'nockShot', part: 'chest', full: true, want: 'falls' },
  { weapon: 'Crossbow', kind: 'husk', skill: 'nockShot', part: 'left leg', full: true, want: 'limps left' },
  { weapon: 'Crossbow', kind: 'husk', skill: 'rattlebox', part: 'chest', full: true, want: 'nothing' },
  ...COLUMNS,
];

const SPOT: [number, number] = [12, 12];
const AHEAD = 7;
const LIVING = 1e6;
const RISE_FRAMES = 300;
const FLIGHT_FRAMES = 90;
const DONE_FRAMES = 300;
/** the walk read: after the hit has settled, for so long (frames) */
const SETTLES = 40;
const WALKS = 80;
/** a limping or slowed foe's pace is at most this share of its own */
const SLOWED_TO = 0.8;
/** the frames after the hit pictured, and the box round the foe (its height's times) */
const PICTURED = [2, 8, 16, 28, 44, 60];
const BOX = 1.7;
/** Full Auto is held so long (frames) */
const HELD = 60;

/** What the shot left the foe in. */
interface Read {
  struck: number;
  /** how near to where it was aimed anything he loosed came (m) */
  nearest: number;
  /** the joint it met, and the part that was told as (`Struck`) */
  met: string;
  effect: Effect;
  side: number;
}

const middle = (a: { getWorldPosition(to: Vec3): Vec3 }, b: { getWorldPosition(to: Vec3): Vec3 }): Vec3 =>
  a.getWorldPosition(new Vec3()).lerp(b.getWorldPosition(new Vec3()), 0.5);

/** Where `part` of `foe` is now. */
function pointOn(foe: Enemy, part: Part): Vec3 {
  const joints = foe.model.joints;
  if (!joints) throw new Error(`lab: stopping: the ${foe.type} has no joints`);
  foe.obj.updateMatrixWorld(true);
  // (the shoulder itself, as a player aims at it: halfway down a husk's bare arm bone the arrow went by it)
  if (part === 'left shoulder') return joints.shoulderL.getWorldPosition(new Vec3());
  if (part === 'right shoulder') return joints.shoulderR.getWorldPosition(new Vec3());
  if (part === 'left leg') return middle(joints.thighL, joints.kneeL);
  if (part === 'right leg') return middle(joints.thighR, joints.kneeR);
  return joints.chest.getWorldPosition(new Vec3());
}

/** A foe risen before him, thinking nothing until `wake` gives it its own mind back. */
async function stand(lab: Lab, kind: EnemyId): Promise<{ foe: Enemy; wake: () => void }> {
  const hero = G.player;
  const ahead = new Vec3(Math.sin(hero.facing), 0, Math.cos(hero.facing));
  const foe = lab.spawnFoe(kind, hero.pos.clone().addScaledVector(ahead, AHEAD).setY(0));
  const own = foe.def;
  Object.assign(foe, { def: { ...own, ai: 'idle', evade: undefined } });
  await lab.until(() => foe.spawning <= 0, RISE_FRAMES, `the ${kind} never rose`);
  foe.life = LIVING;
  await turnFoe(lab, foe, 0);
  return { foe, wake: () => Object.assign(foe, { def: { ...own, evade: undefined, throws: undefined } }) };
}

/** The strongest thing the foe is under now. */
function effectOn(foe: Enemy): Effect {
  if (foe.felled) return 'falls';
  if (foe.limp > 0) return foe.limpSide > 0 ? 'limps left' : 'limps right';
  if (foe.winded > 0 && foe.dazed > 0) return 'shoulder';
  if (foe.dazed > 0) return 'stops';
  return foe.winded > 0 ? 'slows' : 'nothing';
}

/** What the shot striking `foe` now met: the joint its line on meets first, and the part the game told it as. */
function metOn(foe: Enemy): string {
  const shot = G.projectiles.find((one) => one.by === G.player && one.pos.distanceTo(foe.pos) < 4);
  if (!shot) return 'no shot';
  const way = shot.vel.clone().normalize();
  const hit = castSolid(foe.obj, new Raycaster(shot.pos.clone().addScaledVector(way, -2), way, 0, 5));
  const chain: string[] = [];
  const joints = Object.entries(foe.model.joints ?? {});
  let node = (hit as Partial<HullHit> | null)?.joint ?? hit?.object ?? null;
  for (; node && node !== foe.obj; node = node.parent) {
    chain.push(joints.find(([, joint]) => joint === node)?.[0] ?? `(${node.name || node.type})`);
  }
  return `${chain.join('<') || 'no body'}, told ${shot.met.part ?? '-'} ${shot.met.side ?? '-'}`;
}

/** How near the way from `a` to `b` comes to `to` (m). */
function nearestOn(a: Vec3, b: Vec3, to: Vec3): number {
  const way = b.clone().sub(a);
  const along = Math.min(1, Math.max(0, to.clone().sub(a).dot(way) / Math.max(1e-9, way.lengthSq())));
  return a.clone().addScaledVector(way, along).distanceTo(to);
}

/** One case's shot, and what the foe is under on the frame it is struck. */
async function shoot(lab: Lab, one: Case, foe: Enemy): Promise<Read> {
  const hero = G.player;
  hero.cooldowns.clear();
  hero.energy = hero.stats.maxEnergy;
  hero.stats.crit = 0;
  const read: Read = { struck: 0, nearest: Infinity, met: 'nothing', effect: 'nothing', side: 0 };
  const takeDamage = foe.takeDamage.bind(foe);
  foe.takeDamage = (amount, info) => {
    read.struck++;
    read.met = metOn(foe);
    foe.life = LIVING;
    return takeDamage(amount, info);
  };
  const key = skillNamed(one.skill).key;
  const point = pointOn(foe, one.part);
  const follow = (): void => { point.copy(pointOn(foe, one.part)); };
  lab.beforeFrame.push(follow);
  const held = () => pressing(key, point, true);
  try {
    if (one.skill === 'rattlebox') {
      await lab.step(HELD, held);
      if (read.struck) read.effect = effectOn(foe);
      return read;
    }
    if (one.full) await drawAt(lab, point, key);
    // (short of it: held until a shot would go at all, let go there)
    else {
      await lab.step(16, () => letGo(point));
      await lab.until(() => {
        const cast = hero.casting;
        return !!cast?.drawT && cast.t - (cast.nockT ?? 0) >= cast.drawT * 0.55;
      }, DONE_FRAMES, 'the shot was never half drawn', held);
    }
    for (let frame = 0; frame < FLIGHT_FRAMES && !read.struck; frame++) {
      const from = G.projectiles.map((shot) => shot.pos.clone());
      await lab.step(1, () => letGo(point));
      G.projectiles.forEach((shot, i) => {
        if (from[i]) read.nearest = Math.min(read.nearest, nearestOn(from[i], shot.pos, point));
      });
    }
  } finally {
    lab.beforeFrame.splice(lab.beforeFrame.indexOf(follow), 1);
  }
  read.effect = effectOn(foe);
  return read;
}

/** The foe's pace as it walks at him (m/s), and how far its body goes down and up (m). */
async function walk(lab: Lab, foe: Enemy): Promise<{ pace: number; dips: number }> {
  let last = foe.pos.clone();
  let way = 0;
  let low = Infinity;
  let high = -Infinity;
  await lab.step(WALKS, undefined, () => {
    way += Math.hypot(foe.pos.x - last.x, foe.pos.z - last.z);
    last = foe.pos.clone();
    low = Math.min(low, foe.obj.position.y);
    high = Math.max(high, foe.obj.position.y);
  });
  return { pace: way / (WALKS / 60), dips: high - low };
}

/** The foe drawn through its reaction, a tile a moment. */
async function reaction(lab: Lab, one: Case, foe: Enemy): Promise<Pictured> {
  const tiles: Tile[] = [];
  let at = 0;
  for (const frame of PICTURED) {
    await lab.step(frame - at);
    at = frame;
    const box = boxRound(foe.pos.clone().setY(foe.obj.position.y + foe.height / 2), foe.height * BOX);
    tiles.push(tileOf(`${(frame / 60).toFixed(2)} s`, drawFrame(lab, box)));
  }
  return { label: `${one.weapon}, ${one.skill}, ${one.kind}'s ${one.part}`, tiles, notes: [] };
}

type Send = (name: string, index: number, jpeg: string) => Promise<void>;

/** the shots filmed: what each is called, and its case */
const FILMED: { name: string; one: Case }[] = [
  { name: 'leg', one: CASES[8] },
  { name: 'shoulder', one: CASES[9] },
  { name: 'fall', one: CASES[10] },
];
/** a film's length from the hit (frames of the game, every other one kept), and how near its camera stands (m) */
const FILM_FRAMES = 210;
const FILM_NEAR = 4.2;

/** The foe filmed close up from its hit on, as it comes at him. */
async function filmed(lab: Lab, name: string, foe: Enemy): Promise<number> {
  const send = (window as Window & { __labStoppingFrame?: Send }).__labStoppingFrame;
  if (!send) throw new Error('lab: stopping: no film writer');
  const hud = document.getElementById('hud');
  hud?.style.setProperty('display', 'none', 'important');
  let index = 0;
  for (let frame = 0; frame < FILM_FRAMES; frame += 2) {
    const at = foe.pos.clone().setY(foe.obj.position.y + foe.height / 2);
    const [{ canvas }] = lab.drawn(['leftHigh'], { at, distance: FILM_NEAR });
    await send(name, index++, canvas.toDataURL('image/jpeg', 0.92).split(',')[1]);
    await lab.step(2);
  }
  hud?.style.removeProperty('display');
  return index;
}

/** `lab stopping`: every case's shot, the limp's walk against the foe's own, and the canary. */
export async function stopping(lab: Lab, options: StoppingOptions): Promise<Report> {
  await lab.setup({ at: SPOT, ...options.fixture, view: 'first' });
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  const spot = standOf();
  let weapon = '';
  const take = async (base: Case['weapon']): Promise<void> => {
    if (weapon === base) return;
    weapon = base;
    takeUp(base, 'common');
    await lab.step(30);
    const skills = base === 'Crossbow' ? ['nockShot', 'rattlebox'] : ['nockShot', 'piercingShot'];
    for (const skill of skills) bindKnown(skill);
  };
  if (options.film) {
    for (const { name, one } of FILMED) {
      await take(one.weapon);
      heroBack(spot);
      const { foe, wake } = await stand(lab, one.kind);
      const read = await shoot(lab, one, foe);
      wake();
      lines.push(`${name}: ${read.effect}, ${await filmed(lab, name, foe)} frames`);
      if (read.effect !== one.want) problems.push(`${name}: ${read.effect} on film, not ${one.want}`);
      await lab.until(() => !G.player.casting, DONE_FRAMES, 'the shot was never over');
      standGone(foe);
    }
    return { text: lines.join('\n'), problems, moments };
  }
  for (const one of CASES) {
    await take(one.weapon);
    heroBack(spot);
    const { foe, wake } = await stand(lab, one.kind);
    if (one.column) Object.defineProperty(foe, 'hasRig', { get: () => false, configurable: true });
    const read = await shoot(lab, one, foe);
    if (one.column) Reflect.deleteProperty(foe, 'hasRig');
    const named = `${one.weapon}, ${one.skill} ${one.full ? 'full' : 'half'}, ${one.kind}'s ${one.part}`
      + (one.column ? ', a column' : '');
    let line = `${named}: ${read.effect} (met ${read.met})`;
    if (!read.struck) {
      problems.push(`${named}: never struck it, passing ${(read.nearest * 100).toFixed(0)} cm from its aim`);
    }
    // (a big foe's shoulder slows it and doesn't stop it)
    const wanted = one.want === 'shoulder' && one.kind === 'brute' ? 'slows' : one.want;
    if (read.effect !== wanted) problems.push(`${named}: ${read.effect}, not ${wanted}`);
    if (options.pictures && one.want !== 'nothing') {
      wake();
      moments.push(await reaction(lab, one, foe));
    } else if (read.effect.startsWith('limps')) {
      wake();
      await lab.step(SETTLES);
      const hurt = await walk(lab, foe);
      // (against its own speed as made: walked unhurt for so long, a brute was at him and stood before the end)
      const share = hurt.pace / foe.speed;
      line += `, walks at ${hurt.pace.toFixed(2)} m/s, ${share.toFixed(2)} of its own pace, `
        + `its body dipping ${(hurt.dips * 100).toFixed(1)} cm`;
      if (share > SLOWED_TO || share < 0.2) {
        problems.push(`${named}: its limp's pace is ${share.toFixed(2)} of its own`);
      }
      if (hurt.dips < 0.02 || hurt.dips > 0.2) {
        problems.push(`${named}: its limp dips ${(hurt.dips * 100).toFixed(1)} cm`);
      }
    }
    lines.push(line);
    await lab.until(() => !G.player.casting, DONE_FRAMES, 'the shot was never over');
    standGone(foe);
  }
  if (options.canary) {
    const power = SHOT_POWER.arrow;
    SHOT_POWER.arrow = 0;
    try {
      await take('Hunting Bow');
      heroBack(spot);
      const { foe } = await stand(lab, 'husk');
      const read = await shoot(lab, CASES[0], foe);
      const caught = read.effect !== CASES[0].want;
      lines.push(`canary, an arrow of no power: ${caught ? 'caught' : 'missed'}`);
      if (!caught) problems.push('the canary went unseen: an arrow of no power stopped its foe');
      standGone(foe);
    } finally {
      SHOT_POWER.arrow = power;
    }
  }
  return { text: lines.join('\n'), problems, moments };
}
