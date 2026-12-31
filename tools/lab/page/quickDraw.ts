// Nockshot's quick arrows (tools/lab `quickdraw`; from the owner: "I think we need to shorten the draw, to allow quick
// arrows"). A Hollow Husk is held 9 m before the ranger, and his left click is played as the player plays it for 8 s
// each way: tapped (pressed and let go every other frame, so each shot is loosed at its least draw and the next queued
// behind it) and drawn to full (held until the bow is drawn full, let go for a frame, held again). Every shot the game
// looses is caught as it's loosed (`Player.fire`: its draw), and every hit as it lands on the foe. His own critical
// hits are put to nothing, and the arrows aimed low on the body, clear of the head (always a critical hit), so a hit is
// the shot's own damage. The targets are the owner's choice: the first tapped arrow loosed within 0.26 s of the press,
// a full draw within 0.82 s, a quick arrow at least 0.45 of a full one and tapping at least 0.75 of full draws'
// damage a second; and every shot loosed must strike (or it measured nothing).
import { Vec3 } from './sceneApi.ts';
import type { Fixture, Frame, Lab, Report } from './lab';
import type { ViewMode } from '../../../src/core/renderer';
import type { Enemy } from '../../../src/entities/enemy';
import type { SkillDef } from '../../../src/types';
import { G } from '../../../src/state';
import { bindKnown, skillNamed } from './cast';

/** Input settings for Nockshot’s quick arrows. */
export interface QuickDrawOptions {
  weapon?: string;
  film?: boolean;
  clip?: boolean;
  showcase?: boolean;
  /** the views played (over the shoulder by default) */
  views: ViewMode[];
  /** list each shot (its frame and draw) and each hit (its frame and damage) */
  trace?: boolean;
  /** plant the faults the checks must catch: the least draw back to half the draw and the damage the pull's square */
  canary: boolean;
}

/** how far before him the foe stands (m) */
const AHEAD = 9;
/** where he stands (x, z) and the way he faces (rad): off the dais, clear of props */
const SPOT: [number, number] = [-11, -12];
const FACING = Math.PI / 2;
/** how high on the foe the arrows are aimed, of its height: the centre of the torso, clear of the head and the gap
 * between the legs */
const AIM_SHARE = 0.52;
/** how long each way is played, and how long its last arrows are followed after (s: the button let go, the shot
 *  drawn or queued then is loosed at its least draw, and its arrow lands after) */
const PLAYED = 8;
/** One complete shot and recovery per finish. */
const FINISHES = ['common', 'epic', 'legendary'] as const;
const SHOT_SECONDS = 2.8;
const RELEASE_AT = [0.28, 0.95, 1.22];
const AFTER = 2;
/** frames the aim is held on the foe before the first press: the close views' crosshair turned onto it (pressed at
 *  once, the first tapped arrow left before it was on the foe and missed) */
const SETTLE = 30;
/** frames the foe has to rise */
const RISE_FRAMES = 120;
/** a foe's life: past every arrow */
const LIVING = 1e6;
/** the owner's choice of quick arrows (#1004): the first tapped arrow loosed within this of the press, a full draw
 *  within this (s), a quick arrow at least this share of a full one, and tapping this share of full draws' damage a
 *  second */
const TARGET = { firstTap: 0.26, fullDraw: 0.82, arrowShare: 0.45, rateShare: 0.75 };
/** the canary's plants, each in a pass of its own (together, the later least draw drew the quick arrow far enough
 *  that the square's share passed): the least draw as it was before, and the damage the pull's square */
const LATE: Plant = { minDraw: 0.5 };
const SQUARE: Plant = { drawCurve: 2 };

/** A fault planted on Nockshot's def. */
type Plant = Pick<SkillDef, 'minDraw' | 'drawCurve'>;

const frameTime = (): number => window.__labClock.frame / 1000;

/** How a way is played: tapped, or drawn to full each shot. */
type Way = 'tapped' | 'full';

/** A shot the game loosed: its frame from the way's first press, and how far it was drawn. */
interface Loosed {
  frame: number;
  power: number;
}

/** What a way measured. */
interface Played {
  shots: Loosed[];
  /** the damage of each arrow that struck the foe */
  hits: number[];
  /** the frame of each hit, from the way's first press */
  hitFrames: number[];
  fire: number;
}

/** A Hollow Husk risen at `spot`, standing as the training dummy does, every hit on it caught. */
async function standFoe(lab: Lab, spot: Vec3, hit: (amount: number, fire: boolean) => void): Promise<Enemy> {
  const foe = lab.spawnFoe('husk', spot);
  Object.assign(foe, { def: { ...foe.def, ai: 'idle', evade: undefined } });
  const takeDamage = foe.takeDamage.bind(foe);
  foe.takeDamage = (amount, info) => {
    hit(amount, info?.type === 'fire');
    return takeDamage(amount, info);
  };
  await lab.until(() => foe.spawning <= 0, RISE_FRAMES, 'the husk never rose');
  return foe;
}

/** The foe kept on its spot and living, and his own critical hits put to nothing. */
function keep(foe: Enemy, spot: Vec3): void {
  foe.pos.set(spot.x, foe.pos.y, spot.z);
  foe.life = LIVING;
  foe.cd = 99;
  G.player.stats.crit = 0;
}

/** Where the arrows are aimed: low on the foe's body. */
function aimOn(foe: Enemy): Vec3 {
  return foe.pos.clone().setY(foe.obj.position.y + foe.height * AIM_SHARE);
}

/** The frame's input: the left button held or not, aimed at `point` (the close views' crosshair on it too). */
function input(held: boolean, point: Vec3, view: ViewMode): Frame {
  const aimed: Frame = view === 'top' ? { aim: point } : { aim: point, sight: point };
  return held ? { ...aimed, m0: true } : aimed;
}

/** Whether the button is held on this frame of a way: tapped every other frame, or held but for the frame after the
 *  bow came to full draw. */
function heldOn(way: Way, frame: number, letGo: { at: number }): boolean {
  if (way === 'tapped') return frame % 2 === 0;
  if (G.player.drawnFull) letGo.at = frame;
  return letGo.at !== frame;
}

/** One way played for `PLAYED` s at the foe, then its last arrows followed down (with the canary's plants). */
async function playWay(lab: Lab, view: ViewMode, way: Way, plant: Plant | null,
  options: QuickDrawOptions): Promise<Played> {
  const fixture: Fixture = { at: SPOT, facing: FACING, view, nocked: true };
  if (options.weapon) {
    fixture.gear = 'twoHanded';
    fixture.weapon = options.weapon;
  }
  await lab.setup(fixture);
  if (options.weapon && G.player.gear.weapon !== options.weapon) throw new Error('Wrong Ranger weapon');
  bindKnown('nockShot');
  const skill = skillNamed('nockShot');
  if (options.weapon === 'Crossbow' || options.weapon === 'Ember Bow') {
    const expected = options.weapon === 'Crossbow' ? 'crossbowBolt' : 'emberArrow';
    if (skill.def.icon.art !== expected) throw new Error('Wrong Nockshot art for ' + options.weapon);
  }
  // (planted on the hero as this set-up built him: the next builds him afresh)
  const undo = plant ? plantFault(plant) : null;
  try {
    return await shoot(lab, view, way, skill.def, options.film && way === 'full', options.clip, options.showcase);
  } finally {
    undo?.();
  }
}

/** The way played with the hero as set up, Nockshot bound. */
async function shoot(lab: Lab, view: ViewMode, way: Way, def: SkillDef, film = false, clip = false, showcase
  = false): Promise<Played> {
  const played: Played = { shots: [], hits: [], hitFrames: [], fire: 0 };
  const hero = G.player;
  const ahead = new Vec3(Math.sin(FACING), 0, Math.cos(FACING));
  const spot = hero.pos.clone().setY(0).addScaledVector(ahead, AHEAD);
  let frame = 0;
  const foe = await standFoe(lab, spot, (amount, fire) => {
    if (fire) {
      played.fire += amount;
      return;
    }
    played.hits.push(amount);
    played.hitFrames.push(frame);
  });
  const fire = hero.fire.bind(hero);
  hero.fire = (known, target, power = 1) => {
    if (known.def.impl === def.impl) played.shots.push({ frame, power });
    fire(known, target, power);
  };
  const letGo = { at: -1 };
  const playedFrames = clip ? 0 : Math.round(PLAYED / frameTime());
  const afterFrames = clip ? 0 : Math.round(AFTER / frameTime());
  const each = (): void => keep(foe, spot);
  await lab.step(SETTLE, () => input(false, aimOn(foe), view), each);
  for (frame = 0; frame < playedFrames; frame++) {
    const held = heldOn(way, frame, letGo);
    await lab.step(1, () => input(held, aimOn(foe), view), each);
  }
  for (; frame < playedFrames + afterFrames; frame++) await lab.step(1, () => input(false, aimOn(foe), view), each);
  if (film || clip) {
    // A separate shot, held long enough to see the ready cue. Keep it out of the timing and hit samples.
    const sample = { ...played, shots: played.shots.slice(), hits: played.hits.slice(),
      hitFrames: played.hitFrames.slice() };
    const send = (window as Window & {
      __labShotFrame?: (view: string, index: number, jpeg: string) => Promise<void>;
    }).__labShotFrame;
    if (!send) throw new Error('Missing shot film writer');
    const camera = view === 'first' ? 'eyes' : view === 'top' ? 'rightHigh' : 'third';
    // Frame the raised side view around the torso and the space in front of it.
    const framing = clip && view === 'top'
      ? { at: lab.joints.chest.getWorldPosition(new Vec3()).addScaledVector(ahead, 0.15), distance: 2.75 }
      : { fullFrame: true };
    const step = frameTime();
    let index = 0, finish = -1;
    const duration = showcase ? FINISHES.length * SHOT_SECONDS : 3;
    for (let f = 0; f * step < duration - 1e-6; f++) {
      const t = f * step;
      const segment = Math.floor((t + 1e-6) / SHOT_SECONDS);
      if (showcase && segment !== finish) {
        finish = segment;
        hero.gear = { ...hero.gear, rarity: { ...hero.gear.rarity, weapon: FINISHES[segment] } };
        hero.model.setGear?.(hero.gear);
      }
      const local = showcase ? t - segment * SHOT_SECONDS : t;
      const release = showcase ? RELEASE_AT[segment] : 1.45;
      const controls = input(local >= 0.2 && local < release, aimOn(foe), view);
      // Strafe during recovery and settle before the next press.
      if (showcase && local > release + 0.3 && local < release + 0.84)
        controls.keys = [segment % 2 ? 'd' : 'a'];
      await lab.step(1, () => controls, each);
      if (t + 1e-6 < index / 30) continue;
      const [{ canvas }] = lab.drawn([camera], framing);
      await send(view, index, canvas.toDataURL('image/jpeg', 0.94).split(',')[1]);
      // Check the far side of each hand where the fingertips could show through the wood.
      if (clip && !showcase && hero.gear.weapon === 'Crossbow' && [0, 30, 45, 65, 89].includes(index)) {
        const stock = hero.model.root.getObjectByName('crossbow');
        for (const [part, direction, name] of [['bowGrip', 'right', 'frontGrip'], ['crossbowRear', 'left',
          'rearGrip']] as const) {
          const at = stock?.getObjectByName(part)?.getWorldPosition(new Vec3());
          if (!at) throw new Error('Missing crossbow grip ' + part);
          const [shot] = lab.drawn([direction], { at, distance: 0.57 });
          await send(view + '-' + name, index, shot.canvas.toDataURL('image/jpeg', 0.96).split(',')[1]);
        }
      }
      index++;
    }
    return clip ? played : sample;
  }
  return played;
}

/** The mean of `values` (0 with none). */
const mean = (values: number[]): number => (values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : 0);

/** A way's figures: its first shot's time from the press, its arrows' mean damage, its damage a second (s, hp) and
 *  its shots' mean draw, each but the first of the press's time read off the shots as they kept coming, all but the
 *  last: the button let go, that one is loosed at its least draw whatever the way. */
interface Figures {
  first: number;
  arrow: number;
  rate: number;
  power: number;
}

/** A way's figures from what it played. */
function figuresOf(played: Played): Figures {
  const { shots, hits } = played;
  const first = shots.length ? shots[0].frame * frameTime() : Infinity;
  const arrow = mean(hits.slice(0, -1));
  return { first, arrow, rate: steadyRate(played), power: mean(shots.slice(0, -1).map((shot) => shot.power)) };
}

/** The damage a second as the shots kept coming: every arrow's but the last over the time from the first loose to
 *  the last (each arrow strikes in the order it left; 0 with fewer than two shots, or a miss among them). */
function steadyRate(played: Played): number {
  const { shots, hits } = played;
  if (shots.length < 2 || hits.length !== shots.length) return 0;
  const seconds = (shots[shots.length - 1].frame - shots[0].frame) * frameTime();
  return hits.slice(0, -1).reduce((sum, hit) => sum + hit, 0) / seconds;
}

/** A way's line. */
function lineOf(view: ViewMode, way: Way, played: Played, figures: Figures): string {
  const drawn = figures.power.toFixed(2);
  return `${view}, ${way}: ${played.shots.length} shots loosed (drawn ${drawn} on average but the last), `
    + `the first ${figures.first.toFixed(2)} s after the press; ${played.hits.length} struck, `
    + `${figures.arrow.toFixed(0)} an arrow, ${figures.rate.toFixed(0)} a second`;
}

/** A way's shots and hits, a line each, for `--trace`. */
function traceOf(played: Played): string[] {
  const shots = played.shots.map((shot) => `    shot at frame ${shot.frame}, drawn ${shot.power.toFixed(2)}`);
  const hits = played.hits.map((hit, i) => `    hit at frame ${played.hitFrames[i]}: ${hit.toFixed(0)}`);
  return [...shots, ...hits];
}

/** A view's two ways judged against the owner's targets. */
function judge(view: ViewMode, tapped: Figures, full: Figures, plays: Record<Way, Played>): string[] {
  const problems: string[] = [];
  for (const way of ['tapped', 'full'] as const) {
    const { shots, hits } = plays[way];
    if (shots.length < 3) problems.push(`${view}, ${way}: only ${shots.length} shots loosed (measured nothing)`);
    if (hits.length < shots.length) problems.push(`${view}, ${way}: ${shots.length - hits.length} shots missed`);
  }
  if (tapped.first > TARGET.firstTap) {
    problems.push(`${view}: the first tapped arrow left ${tapped.first.toFixed(2)} s after the press `
      + `(the target ${TARGET.firstTap})`);
  }
  if (full.first > TARGET.fullDraw) {
    problems.push(`${view}: a full draw took ${full.first.toFixed(2)} s (the target ${TARGET.fullDraw})`);
  }
  const arrowShare = full.arrow ? tapped.arrow / full.arrow : 0;
  if (arrowShare < TARGET.arrowShare) {
    const share = arrowShare.toFixed(2);
    problems.push(`${view}: a quick arrow deals ${share} of a full one (the target ${TARGET.arrowShare})`);
  }
  const rateShare = full.rate ? tapped.rate / full.rate : 0;
  if (rateShare < TARGET.rateShare) {
    problems.push(`${view}: tapping deals ${rateShare.toFixed(2)} of full draws' damage a second `
      + `(the target ${TARGET.rateShare})`);
  }
  return problems;
}

/** Every def of the hero's Nockshot (a def may be copied per key), for the canary's plants. */
function nockDefs(): SkillDef[] {
  return [...G.player.known.values()].map((known) => known.def).filter((def) => def.impl === 'nockShot');
}

/** A canary's plant on every def of Nockshot, until the undo it returns. */
function plantFault(plant: Plant): () => void {
  const kept = nockDefs().map((def) => ({ def, minDraw: def.minDraw, drawCurve: def.drawCurve }));
  for (const { def } of kept) Object.assign(def, plant);
  return () => {
    for (const { def, minDraw, drawCurve } of kept) Object.assign(def, { minDraw, drawCurve });
  };
}

/** Every view played both ways (with `plant`, if any), its lines and problems. */
async function playViews(lab: Lab, options: QuickDrawOptions, plant: Plant | null): Promise<Report> {
  const lines: string[] = [];
  const problems: string[] = [];
  for (const view of options.views) {
    if (options.clip) {
      const { shots, hits } = await playWay(lab, view, 'full', plant, options);
      lines.push(`${view} clip: ${hits.length} hits from ${shots.length} shots`);
      const expected = options.showcase ? FINISHES.length : 1;
      if (shots.length !== expected || shots.some(s => s.power < 0.99) || hits.length !== expected)
        problems.push(`${view}: expected ${expected} full-power hits during the clip`);
      continue;
    }
    const tappedPlay = await playWay(lab, view, 'tapped', plant, options);
    const plays = { tapped: tappedPlay, full: await playWay(lab, view, 'full', plant, options) };
    const tapped = figuresOf(plays.tapped);
    const full = figuresOf(plays.full);
    lines.push(lineOf(view, 'tapped', plays.tapped, tapped));
    if (options.trace) lines.push(...traceOf(plays.tapped));
    lines.push(lineOf(view, 'full', plays.full, full));
    if (options.trace) lines.push(...traceOf(plays.full));
    const judged = judge(view, tapped, full, plays);
    if (options.weapon === 'Crossbow') {
      // Damage rolls vary independently even on identical shots. Compare the actual release powers.
      if ([...plays.tapped.shots, ...plays.full.shots].some((s) => s.power !== 1)) {
        judged.push(`${view}: a bolt left below full power`);
      }
      const gap = plays.tapped.shots[1]?.frame - plays.tapped.shots[0]?.frame;
      if (!(gap * frameTime() >= 1.48 && gap * frameTime() <= 1.6)) judged.push(`${view}: wrong reload time`);
    }
    if (options.weapon === 'Ember Bow') {
      lines.push(`${view}: fire damage tapped ${plays.tapped.fire.toFixed(0)}, held ${plays.full.fire.toFixed(0)}`);
      if (plays.tapped.fire || !plays.full.fire) judged.push(`${view}: only full draws should burn`);
    }
    lines.push(...judged.map((problem) => `  ! ${problem}`));
    problems.push(...judged);
  }
  return { text: lines.join('\n'), problems };
}

/** `lab quickdraw`: Nockshot tapped and drawn to full at a foe in each view, against the owner's targets. */
export async function quickDraw(lab: Lab, options: QuickDrawOptions): Promise<Report> {
  if (G.player.cls.id !== 'ranger') throw new Error('lab: quickdraw needs --class ranger');
  if (!options.canary) return playViews(lab, options, null);
  const late = await playViews(lab, options, LATE);
  const square = await playViews(lab, options, SQUARE);
  const lateCaught = late.problems.some((problem) => problem.includes('first tapped arrow'));
  const squareCaught = square.problems.some((problem) => problem.includes('a quick arrow deals'));
  const said = (caught: boolean): string => (caught ? 'caught' : 'missed');
  const lines = [
    'the least draw back to half:', late.text, 'the damage the pull\'s square:', square.text,
    `canary: the least draw back to half ${said(lateCaught)}, the damage the pull's square ${said(squareCaught)}`,
  ];
  const missed = [
    ...(lateCaught ? [] : ['the canary\'s least draw of half went unseen']),
    ...(squareCaught ? [] : ['the canary\'s damage as the pull\'s square went unseen']),
  ];
  return { text: lines.join('\n'), problems: missed };
}
