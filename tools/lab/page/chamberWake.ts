// `lab chamberwake`: the Stone Chamber asleep till his first way down, woken by its cutscene, and the stone's tricks
// after (round 21; the game's game/chamberWake.ts, world/trials/chamberWake.ts, world/trials/stone.ts). Each state is
// put on this hero's quest and read as drawn:
// - asleep (the door open, the chamber not yet woken): the shards lying on the altar, the stone resting low, the
//   Wardens and the towers under the water, the fall and the seam unlit, no beam, the roof's cleft shut;
// - the beam's sync: the cutscene's clock stepped a frame at a time over the song's hit (its onset measured at
//   34.011 s: `npm run music -- onsets src/audio/music/chamber-awakening.mp3 --near 34`), its first frame drawn
//   within one frame of it;
// - the cutscene: every shot held at its middle by its own clock (`holdChamberWake`), pictured, its shot the one the
//   shot list says, none longer than 5 s, the hero posed but for his walk out; then the four still shots under
//   reduced motion; then for real: walked to the tunnel's mouth, which must begin it and hold him, Space skipping it
//   with the chamber left awake;
// - alive: the shards in their orbit, the beam on, the Wardens and towers up, the fall and the seam lit; each trick
//   asked for and played.
// - round 22: a rising tower's steps smooth on a song clock stepped as the browser's (`sceneMotion.ts`), every
//   shard off its heap together just after the beam and all round him in the dance's helix;
// - round 23: his head's turn off his chest every frame, capped and calm, and turned toward what each shot looks at
//   (`sceneHead.ts`); his hands close up at each pose (`sceneHands.ts`).
// - round 24: how fast the shards spin and how far, through each trick and the waking's dance (`shardSpin.ts`).
// Its canaries (`--canary asleep|beam|smooth|look|dance|head`): the chamber read as asleep drawn awake, the beam
// moved off the hit by a quarter second, the clock read raw off the song, his head left alone, the shards woken one by
// one with no dance, his head turned as round 22's: each must be caught.
import { holdToSkip, pressSkipsNothing, skipSaid } from './sceneSkip';
import type { Lab, Pictured, Report } from './lab';
import { intoChamber } from './intoChamber';
import { Vec3, type Mesh, type Node, type UnlitMaterial } from './sceneApi.ts';
import { SCENE_STOW } from '../../../src/entities/floatPose';
import { STONE } from '../../../src/data/houses/trials';
import { G } from '../../../src/state';
import { chamberAwake, trialsOf, wakeChamber } from '../../../src/game/trialsQuest';
import {
  ANSWER, BEAM, CHAMBER_WAKING, chamberWakeShown, chamberWakingNow, feedChamberWake, holdChamberWake, OLD_SHARDS, SHOTS,
  shotEnd, STILL_SHOTS,
} from '../../../src/game/chamberWake';
import { SCENE_CLOCK } from '../../../src/game/sceneClock';
import { SCENE_LOOK } from '../../../src/entities/scenePose';
import {
  chunkedSong, JUDDER_MOST, smoothnessOf, smoothSaid, type Smoothness,
} from './sceneMotion';
import { headTurns, lookRead, lookSaid, turnsSaid, turnsToward, turnsWrong } from './sceneHead';
import { handsClose, type HandMoment } from './sceneHands';
import { CHAMBER_WAKE } from '../../../src/world/trials/chamberWake';
import {
  askTrick, DANCE_SPIN, PEDESTAL, SHARD_SPIN, SHARDS, STONE_TURN, STONE_TURN_OLD, trickNow, type Trick,
} from '../../../src/world/trials/stone';
import { homeRead, homeSaid, homeWrong } from './shardsHome';
import { danceSpin, spinSaid, spinWrong, tricksSpin, type SpinRead } from './shardSpin';
import { turnSaid, turnsWrong as aroundWrong } from './stoneTurns';
import { DROP, TUNNEL } from '../../../src/world/trials/shape';
import { freeCamOn, placeFreeCam, setFreeCam } from '../../../src/dev/freeCam';
import { stand } from './houses';
import { toVillage } from './village';
import {
  heroSubject, shotFrame, shotFrameSaid, shotFramesCanary, shotFrameWrong, type ShotSubject, type ShotToRead,
} from './shotFrames';
import { builtRoom } from './roomFrame';

/** the least share of the frame the star in the roof must change in its shot (it's some 3 m across, 55 m up) */
const STAR_SEEN = 0.001;

/** What a shot must show (`ShotDef.sees`): the hero, the star in the roof (round 28: the crack the beam comes down
 *  through, `light crack`), or nothing in particular. */
function subjectOf(sees: string | undefined): ShotSubject | null {
  if (sees === 'hero') return heroSubject();
  const star = CHAMBER_WAKE.parts?.crack;
  if (sees !== 'star') return null;
  if (!star) throw new Error('the star shot found no light crack in the chamber');
  return { name: 'the star', node: star, least: STAR_SEEN };
}

/** Which canary `lab chamberwake` plays, if one. */
export type ChamberWakeCanary =
  'asleep' | 'beam' | 'smooth' | 'look' | 'dance' | 'head' | 'frame' | 'stow' | 'home' | 'spin' | 'turns';
/** What `lab chamberwake` is asked. */
export interface ChamberWakeOptions { rim?: boolean; canary: ChamberWakeCanary | null }

/** the song's hit (s): its onset as `npm run music -- onsets` measures it, which the beam must strike on */
const SONG_HIT = 34.011;
/** a frame at 60 a second (s): the beam's first frame must be within one of the hit */
const FRAME = 1 / 60;
/** frames to let a state settle, each held shot stepped before it's read, given to the cutscene to begin */
const SETTLE = 30, SHOT_SETTLE = 60, BEGIN = 150;
/** the longest a shot may be (s: the manager's "none over about 5 s") */
const LONGEST_SHOT = 5;
/** the beam counted on once its opacity passes this share of its full */
const BEAM_ON = 0.001;
/** how high over the floor a shard lying on the altar may stand (m: the altar's top and a shard's height), and how high
 *  one in its orbit stands at the least */
const LYING_UNDER = PEDESTAL.high + 0.6, ORBIT_OVER = PEDESTAL.high + 0.8;
/** how the canary moves the beam (s) */
const BEAM_SHIFT = 0.25;
/** when the smoothness is read from (s on the song: the towers rising out of the water) */
const SMOOTH_FROM = 9;
/** the dance's moments: every shard off its heap (s, at least this far from it, m), and all round him (s, within m) */
const BURST = { at: 35.3, off: 1 }, ROUND_HIM = { at: 41.5, within: 3.2 };

/** the floor's answer read (s past the song's last swell) and how far out its ripple must have run by then (m), how
 *  bright at least (round 23) */
const ANSWERED = { after: 0.7, out: 5, bright: 0.2 } as const;

/** The floor answering the song's last swell: its ripple read out on the floor and lit, the high shot pictured. */
async function answerSeen(lab: Lab, lines: string[], problems: string[]): Promise<Pictured> {
  holdChamberWake(ANSWER + ANSWERED.after);
  await lab.step(2);
  const ripple = meshes('floor ripple')[0];
  const out = ripple?.scale.x ?? 0, bright = (ripple?.material as { opacity?: number } | undefined)?.opacity ?? 0;
  lines.push(`the floor's answer ${ANSWERED.after} s past the swell (${ANSWER} s): its ripple ${out.toFixed(1)} m out, `
    + `at ${bright.toFixed(2)}`);
  if (!ripple) problems.push('the floor has no ripple');
  else if (out < ANSWERED.out || bright < ANSWERED.bright) problems.push('the floor never answered the swell');
  return lab.screen('chamberwake-answer', [`${(ANSWER + ANSWERED.after).toFixed(2)} s: the floor answering the swell`]);
}

/** A still view: the eye and what it looks at, in the chamber's frame. */
type Point = readonly [number, number, number];
interface View { name: string; eye: Point; at: Point }
const VIEWS = [
  { name: 'island', eye: [8, 5, 12], at: [0, 1, -2] },
  { name: 'stairs', eye: [-6.72, 3.22, 22.75], at: [-8.8, 3.0, 20.8] },
  { name: 'stone', eye: [1.8, 2.18, 3.4], at: [0, 3.08, -2] },
  { name: 'cascade', eye: [-25, 6, -13], at: [-41, 7, -25] },
  { name: 'far wall', eye: [0, 8, 12], at: [0, -6, -40] },
] as const satisfies readonly View[];

/** The room's meshes by the start of their names. */
function meshes(name: string): Mesh[] {
  const found: Mesh[] = [];
  G.arena.shownGroup().traverse((o: Node) => {
    if ((o as Mesh).isMesh && o.name.startsWith(name)) found.push(o as Mesh);
  });
  return found;
}

/** The highest point of `mesh` as drawn (its box's top in the world, m). */
function topOf(mesh: Mesh): number {
  mesh.geometry.computeBoundingBox();
  const box = mesh.geometry.boundingBox!;
  return box.max.clone().applyMatrix4(mesh.matrixWorld).y;
}

/** What the chamber shows now, as drawn. */
interface Shown {
  shardsLying: number; shardsUp: number; beam: number; statuesTop: number; towersTop: number; fall: number;
  seam: number; crack: number;
}
function shownNow(): Shown {
  const shards = Array.from({ length: SHARDS }, (_v, k) => meshes(`shard ${k}`)[0]);
  if (shards.some((s) => !s)) throw new Error('lab: chamberwake: the stone has no shards by name');
  const heights = shards.map((s) => s.getWorldPosition(new Vec3()).y);
  const shaft = meshes('shaft')[0];
  const parts = CHAMBER_WAKE.parts;
  if (!shaft || !parts) throw new Error('lab: chamberwake: the chamber\'s waking parts were never found');
  const top = (kind: string): number => Math.max(...parts.risers.filter((r) => r.kind === kind)
    .map((r) => topOf(r.node as Mesh)));
  const fade = (kind: string): number => Math.max(0, ...parts.faders.filter((f) => f.kind === kind)
    .map((f) => (f.material as UnlitMaterial).opacity));
  return {
    shardsLying: heights.filter((y) => y < LYING_UNDER).length, shardsUp: heights.filter((y) => y > ORBIT_OVER).length,
    beam: (shaft.material as UnlitMaterial).opacity, statuesTop: top('statues'), towersTop: top('towers'),
    fall: fade('fall'), seam: fade('seam'), crack: parts.crack?.scale.x ?? 0,
  };
}
const said = (s: Shown): string =>
  `${s.shardsLying}/${SHARDS} shards lying, ${s.shardsUp} in orbit, beam ` +
  `${s.beam.toFixed(3)}, the Wardens' top ${s.statuesTop.toFixed(1)} m, the towers' ${s.towersTop.toFixed(1)} m ` +
  `(the water ${-DROP} m), fall ${s.fall.toFixed(2)}, seam ${s.seam.toFixed(2)}, the roof's cleft ` +
  `${s.crack.toFixed(2)}`;

/** What of the chamber is awake while it should sleep. */
function awakeIn(s: Shown): string[] {
  const found: string[] = [];
  if (s.shardsLying < SHARDS) found.push(`${SHARDS - s.shardsLying} shard(s) off the altar`);
  if (s.beam > BEAM_ON) found.push('the beam on');
  if (s.statuesTop > -DROP) found.push('the Wardens over the water');
  if (s.towersTop > -DROP) found.push('the towers over the water');
  if (s.fall > 0.001) found.push('the fall running');
  if (s.seam > 0.001) found.push('the seam lit');
  if (s.crack > 0.01) found.push('the roof\'s cleft open');
  return found;
}

/** What of the chamber still sleeps once it's woken. */
function asleepIn(s: Shown): string[] {
  const found: string[] = [];
  if (s.shardsUp < SHARDS) found.push(`${s.shardsUp}/${SHARDS} shards in orbit`);
  if (s.beam < 0.05) found.push('no beam');
  if (s.statuesTop < 0) found.push('the Wardens sunk');
  if (s.towersTop < 0) found.push('the towers sunk');
  if (s.fall < 0.05) found.push('the fall dry');
  if (s.seam < 0.05) found.push('the seam dark');
  if (s.crack < 0.99) found.push('the roof\'s cleft shut');
  return found;
}

/** The chamber pictured from each of `VIEWS` by the free camera, labelled `state`. */
async function pictured(lab: Lab, state: string): Promise<Pictured[]> {
  const shots: Pictured[] = [];
  setFreeCam(true);
  if (!freeCamOn()) throw new Error('lab: chamberwake: the free camera never came on (a dev build has it)');
  try {
    for (const view of VIEWS) {
      const [ex, ey, ez] = view.eye, [ax, ay, az] = view.at;
      const dx = ax - ex, dy = ay - ey, dz = az - ez;
      placeFreeCam(new Vec3(ex, ey, ez), Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz)));
      await lab.step(4);
      shots.push(await lab.screen(`chamberwake-${state}-${view.name.replace(' ', '-')}`,
        [`the chamber ${state}, from the ${view.name}`]));
    }
  } finally {
    setFreeCam(false);
  }
  await lab.step(2);
  return shots;
}

/** The beam's first frame drawn, the clock stepped a frame at a time from a little before the hit (s). */
async function beamFirstAt(lab: Lab): Promise<number | null> {
  for (let t = SONG_HIT - 0.2; t < SONG_HIT + 0.6; t += FRAME / 2) {
    holdChamberWake(t);
    await lab.step(1);
    if (shownNow().beam > BEAM_ON) return t;
  }
  return null;
}

/** The still cut, with less motion asked for: each of its shots held at its middle, read and pictured. */
async function stillCut(lab: Lab, lines: string[], problems: string[]): Promise<Pictured[]> {
  const shots: Pictured[] = [];
  lines.push(`with less motion asked for: shots ${STILL_SHOTS.map((k) => k + 1).join(', ')}, held still`);
  for (const [i, k] of STILL_SHOTS.entries()) {
    const mid = (SHOTS[k].at + shotEnd(k, true)) / 2;
    holdChamberWake(mid);
    await lab.step(i === 0 ? 8 : 4);
    const now = chamberWakeShown();
    if (now?.shot !== k) problems.push(`still, at ${mid.toFixed(1)} s it shows shot ${(now?.shot ?? -2) + 1}`);
    if ((now?.look?.stone.shock ?? 0) > 0) problems.push(`still, at ${mid.toFixed(1)} s the shockwave spreads`);
    shots.push(await lab.screen(`chamberwake-still-${i + 1}`, [`still, ${mid.toFixed(1)} s: ${SHOTS[k].what}`]));
  }
  holdChamberWake(null);
  await lab.step(SETTLE);
  return shots;
}

/** frames a trick asked for is given to come on (one playing ends first) */
const TRICK_COMES = 900;
/** frames into a trick it's read and pictured at */
const TRICK_SEEN = 100;

/** Each trick asked for once the chamber's awake, and seen played. */
async function tricks(lab: Lab, lines: string[], problems: string[]): Promise<Pictured[]> {
  const shots: Pictured[] = [];
  for (const trick of ['spiral', 'greet', 'ring', 'vortex', 'burst', 'orbit'] as const satisfies readonly Trick[]) {
    askTrick(trick);
    await lab.step(1);
    await lab.until(() => trickNow?.trick === trick, TRICK_COMES, `lab: the stone never played its ${trick}`);
    await lab.step(TRICK_SEEN);
    const now = trickNow;
    lines.push(
      `the stone asked for its ${trick}: ${now ? `${now.trick} at ${(now.share * 100).toFixed(0)}%` : 'none'}`
    );
    if (now?.trick !== trick) problems.push(`the stone asked for its ${trick} played ${now?.trick ?? 'nothing'}`);
    shots.push(await lab.screen(`chamberwake-trick-${trick}`, [`the stone's ${trick}`]));
    await lab.step(200);
  }
  return shots;
}

/** How fast the stone's parts went round over a stretch (its shards' orbits, its black hole's whirl), held to the cap
 *  on its turns and to an ease (round 24: `stoneTurns.ts`). */
function aroundCheck(read: SpinRead, lines: string[], problems: string[]): void {
  for (const turn of read.around.reads.values()) lines.push(turnSaid(read.what, turn));
  // (a shard's own spin is held by `spinWrong`: the dance rights each off its heap at up to 3.2 rad a second, its
  // turn from how it lay, no spin round)
  problems.push(...aroundWrong(read.what, read.around, STONE_TURN.most, (what) => what !== 'a shard\'s spin'));
}

/** How fast and how far the shards spin through each trick and through the waking's dance, with motion. */
async function spinCheck(lab: Lab, lines: string[], problems: string[]): Promise<void> {
  await lab.reduceMotion(false);
  try {
    for (const read of await tricksSpin(lab, shardOf)) {
      lines.push(`spin, ${spinSaid(read)}`);
      const wrong = spinWrong(read, 'trick');
      if (wrong) problems.push(wrong);
      aroundCheck(read, lines, problems);
    }
    const dance = await danceSpin(lab, shardOf);
    lines.push(`spin, ${spinSaid(dance)}`);
    const wrong = spinWrong(dance, 'dance');
    if (wrong) problems.push(wrong);
    aroundCheck(dance, lines, problems);
  } finally {
    await lab.reduceMotion(true);
  }
}

/** A rising tower read frame after frame, the cutscene on its own clock fed a song clock stepped as the browser's. */
async function smoothnessNow(lab: Lab): Promise<Smoothness> {
  const tower = CHAMBER_WAKE.parts?.risers.find((r) => r.kind === 'towers')?.node;
  if (!tower) throw new Error('lab: chamberwake: the chamber has no towers rising');
  holdChamberWake(SMOOTH_FROM);
  await lab.step(4);
  feedChamberWake(chunkedSong(SMOOTH_FROM));
  const read = await smoothnessOf(lab, () => tower);
  holdChamberWake(null);
  await lab.step(4);
  return read;
}

/** The shards' places as drawn (the world). */
/** Shard `k` as drawn. */
const shardOf = (k: number): Mesh => meshes(`shard ${k}`)[0]!;
const shardsAt = (): Vec3[] =>
  Array.from({ length: SHARDS }, (_v, k) => meshes(`shard ${k}`)[0]!.getWorldPosition(new Vec3()));

/** How the dance reads at its two moments: how many shards are off their
 * heap just after the beam, how many round him. */
async function danceRead(lab: Lab): Promise<{ off: number; round: number }> {
  holdChamberWake(BURST.at - 2);
  await lab.step(4);
  const heaps = shardsAt();
  holdChamberWake(BURST.at);
  await lab.step(2);
  const off = shardsAt().filter((p, k) => p.distanceTo(heaps[k]) > BURST.off).length;
  holdChamberWake(ROUND_HIM.at);
  await lab.step(30);
  const him = G.player.pos.clone().setY(1.3);
  const round = shardsAt().filter((p) => p.distanceTo(him) < ROUND_HIM.within).length;
  return { off, round };
}
const danceSaid = (d: { off: number; round: number }): string =>
  `${d.off}/${SHARDS} shards off their heap at ${BURST.at} s, ${d.round}/${SHARDS} round him at ${ROUND_HIM.at} s`;

/** the moments his hands are pictured close (round 23): peering out of the tunnel, standing, braced, shifted */
const HAND_MOMENTS: readonly HandMoment[] = [
  { at: 4.0, name: 'peek' }, { at: 20.0, name: 'stand' }, { at: 32.0, name: 'brace' }, { at: 44.8, name: 'shift' },
];

/** his walk out as round 23 asks it: no faster than `fastest` m/s (his pace is 6.4), a pause of at least `pause` s
 *  between steps, at most `far` m out from the mouth and at least `short` m short of the stone */
const WALK_ASKED = { from: 5.5, to: 11, fastest: 2.2, still: 0.05, pause: 0.5, far: 5.5, short: 10 } as const;

/** His walk out read frame by frame (the cutscene's clock held a frame further each frame): his fastest pace, his
 *  longest pause between steps, how far out he went and how far short of the stone he stopped. */
async function walkRead(lab: Lab): Promise<{ fastest: number; pause: number; out: number; short: number }> {
  const step = 1 / 60;
  let fastest = 0, pause = 0, still = 0, moved = false, last: number | null = null, start = 0;
  for (let t = WALK_ASKED.from; t <= WALK_ASKED.to; t += step) {
    holdChamberWake(t);
    await lab.step(1);
    const z = G.player.pos.z;
    if (last === null) start = z;
    else {
      const pace = Math.abs(z - last) / step;
      fastest = Math.max(fastest, pace);
      if (pace > WALK_ASKED.still) {
        if (moved) pause = Math.max(pause, still);
        moved = true;
        still = 0;
      } else if (moved) still += step;
    }
    last = z;
  }
  holdChamberWake(null);
  const stone = Math.hypot(G.player.pos.x - STONE.x, (last ?? 0) - STONE.z);
  return { fastest, pause, out: start - (last ?? start), short: stone };
}

/** His walk out against what round 23 asks of it. */
async function walkCheck(lab: Lab, lines: string[], problems: string[]): Promise<void> {
  const read = await walkRead(lab);
  lines.push(`his walk out: at most ${read.fastest.toFixed(2)} m/s, a pause of ${read.pause.toFixed(2)} s between `
    + `steps, ${read.out.toFixed(1)} m out, stopping ${read.short.toFixed(1)} m short of the stone`);
  if (read.fastest > WALK_ASKED.fastest) problems.push(`his walk out goes ${read.fastest.toFixed(2)} m/s, a stroll`);
  if (read.pause < WALK_ASKED.pause) problems.push(`his walk out pauses ${read.pause.toFixed(2)} s at most`);
  if (read.out > WALK_ASKED.far) problems.push(`his walk out goes ${read.out.toFixed(1)} m`);
  if (read.short < WALK_ASKED.short) problems.push(`his walk out stops ${read.short.toFixed(1)} m from the stone`);
}

/** His head's turn every frame of the cutscene, against his chest (round 23: capped, eased; none while he walks). */
async function headCheck(lab: Lab, lines: string[], problems: string[]): Promise<boolean> {
  const read = await headTurns(lab, holdChamberWake, 0, CHAMBER_WAKING.for);
  holdChamberWake(null);
  await lab.step(4);
  lines.push(`through it: ${turnsSaid(read)}`);
  const wrong = turnsWrong(read);
  problems.push(...wrong);
  return wrong.length > 0;
}

/** the canaries of the cutscene's motion, each played by `motionCanary` */
const MOTION = ['smooth', 'look', 'dance', 'head', 'frame', 'stow', 'home', 'spin', 'turns'] as const;
type MotionCanary = (typeof MOTION)[number];

/** A canary of the round's motion: the clock read raw, his head left alone or turned as round 22's, the shards
 *  woken one by one. */
async function motionCanary(lab: Lab, canary: MotionCanary): Promise<Report> {
  const lines: string[] = [], problems: string[] = [];
  await lab.reduceMotion(false);
  if (canary === 'spin') {
    wakeChamber();
    await lab.step(SETTLE * 3);
    SHARD_SPIN.old = true;
    const reads = await tricksSpin(lab, shardOf).finally(() => { SHARD_SPIN.old = false; });
    const wrong = reads.map((read) => spinWrong(read, 'trick')).filter((said) => said !== null);
    lines.push(...reads.map((read) => `canary: ${spinSaid(read)}`));
    lines.push(`canary: the tricks' spin by the game's clock: ${wrong.length ? 'caught' : 'missed'}`);
    if (!wrong.length) problems.push('canary: shards spun by the game\'s clock read as turning gently');
  } else if (canary === 'turns') {
    wakeChamber();
    await lab.step(SETTLE * 3);
    STONE_TURN_OLD.on = true;
    const reads = await tricksSpin(lab, shardOf).finally(() => { STONE_TURN_OLD.on = false; });
    const wrong: string[] = [];
    for (const read of reads) aroundCheck(read, lines, wrong);
    lines.push(`canary: the stone's turns as before the cap: ${wrong.length ? 'caught' : 'missed'}`);
    if (!wrong.length) problems.push('canary: the stone turning as fast as before the cap read as within it');
  } else if (canary === 'home') {
    DANCE_SPIN.snap = true;
    const read = await homeRead(lab, shardOf).finally(() => { DANCE_SPIN.snap = false; });
    const caught = homeWrong(read).length > 0;
    lines.push(`canary: the shards' spin snapped to their orbits': ${homeSaid(read)}, ${caught ? 'caught' : 'missed'}`);
    if (!caught) problems.push('canary: shards whose spin snapped home read as smooth');
  } else if (canary === 'smooth') {
    SCENE_CLOCK.raw = true;
    const read = await smoothnessNow(lab).finally(() => { SCENE_CLOCK.raw = false; });
    const caught = read.judder > JUDDER_MOST;
    lines.push(`canary: the clock read raw off the song: ${smoothSaid(read)}, ${caught ? 'caught' : 'missed'}`);
    if (!caught) problems.push('canary: a tower rising on the raw song clock read smooth');
  } else if (canary === 'look') {
    SCENE_LOOK.off = true;
    let away = 0;
    try {
      for (const [k, shot] of SHOTS.entries()) {
        holdChamberWake((shot.at + shotEnd(k, false)) / 2);
        await lab.step(20);
        const read = lookRead(chamberWakeShown()?.lookAt ?? null);
        if (G.player.sceneStep === null && (read === null || !turnsToward(read))) away++;
      }
    } finally {
      SCENE_LOOK.off = false;
    }
    lines.push(`canary: his head left alone: ${away} shot(s) looking away, ${away ? 'caught' : 'missed'}`);
    if (!away) problems.push('canary: a head that never turned read as looking at what happens');
  } else if (canary === 'frame') {
    const shots = SHOTS.map((shot, k): ShotToRead => ({
      k, subject: subjectOf(shot.sees), hold: () => holdChamberWake((shot.at + shotEnd(k, false)) / 2),
    }));
    await shotFramesCanary(lab, shots, lines, problems);
  } else if (canary === 'stow') {
    SCENE_STOW.whole = false;
    const seen: string[] = [];
    await headCheck(lab, lines, seen).finally(() => { SCENE_STOW.whole = true; });
    const caught = seen.some((wrong) => wrong.startsWith('what he carries'));
    lines.push(`canary: his gear put away by the pose's weight alone: ${caught ? 'caught' : 'missed'}`);
    if (!caught) problems.push('canary: gear shown as the chamber waking began and ended read as put away');
  } else if (canary === 'head') {
    SCENE_LOOK.wide = true;
    const seen: string[] = [];
    const caught = await headCheck(lab, lines, seen).finally(() => { SCENE_LOOK.wide = false; });
    lines.push(`canary: his head turned as round 22's: ${caught ? `caught (${seen.join(', ')})` : 'missed'}`);
    if (!caught) problems.push('canary: a head turned 69 degrees at once read as calm');
  } else {
    OLD_SHARDS.on = true;
    const read = await danceRead(lab).finally(() => { OLD_SHARDS.on = false; });
    const caught = read.off < SHARDS || read.round < SHARDS;
    lines.push(`canary: the shards one by one, no dance: ${danceSaid(read)}, ${caught ? 'caught' : 'missed'}`);
    if (!caught) problems.push('canary: shards woken one by one read as dancing together');
  }
  holdChamberWake(null);
  await lab.reduceMotion(true);
  return { text: lines.join('\n'), problems, moments: [] };
}

/** `lab chamberwake`: the chamber asleep, the beam on the song's hit, the cutscene's every shot, the chamber awake. */
export async function chamberWake(lab: Lab, options: ChamberWakeOptions): Promise<Report> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  await toVillage(lab);
  if (!builtRoom('trials')) return { text: 'no stone chamber in this tree', problems: ['no trials room built'] };
  await intoChamber(lab, { awake: false });
  await lab.step(SETTLE);
  if (options.rim) {
    await lab.reduceMotion(false);
    const turns = await headTurns(lab, holdChamberWake, 9.5, 14.6);
    lines.push(turnsSaid(turns));
    problems.push(...turnsWrong(turns));
    for (const t of [12.5, 18.7, 19.7, 21.4]) {
      holdChamberWake(t);
      await lab.step(SHOT_SETTLE);
      const gaze = lookRead(chamberWakeShown()?.lookAt ?? null);
      const glyphs = meshes('warden 0 glyph').map(m => (m.material as { opacity: number }).opacity);
      const lit = glyphs.filter(k => k > 0.1).length;
      lines.push(`${t} s, ${lit} of ${glyphs.length} glyphs lit`);
      if (
        glyphs.length !== 5 ||
        (t <= 18.7 && lit) ||
        (t === 19.7 && (!lit || lit === 5)) ||
        (t === 21.4 && lit !== 5)
      ) {
        problems.push(`the inscription lit out of sequence at ${t} s`);
      }
      const crystal = meshes('floor crystals').find((m) => m.name === 'floor crystals');
      const glow = (crystal?.material as { emissiveIntensity?: number })?.emissiveIntensity;
      lines.push(`${t} s, crystal emission ${glow?.toFixed(2)}, ${lookSaid(gaze)}`);
      if (t === 12.5 && (!gaze || !turnsToward(gaze))) problems.push('looking away from the rising tower');
      if (glow === undefined || (t === 18.7 && glow > 0.05) || (t === 21.4 && glow < 0.8)) {
        problems.push(`rim crystals at ${t} s, emission ${glow}`);
      }
      moments.push(await lab.screen(`rim-${t}`, [lines[lines.length - 1]]));
    }
    wakeChamber();
    const hero = G.player;
    const ready = () => hero.model.carried?.some(node => node.visible) ?? false;
    holdChamberWake(CHAMBER_WAKING.for - 0.08);
    await lab.step(6);
    if (ready() || hero.scenePose?.arms !== 1) problems.push('the hero readied equipment during the final shot');
    feedChamberWake(() => CHAMBER_WAKING.for);
    await lab.step(2);
    if (chamberWakingNow() || hero.inScene || hero.seized) problems.push('the camera handoff kept control of the hero');
    const began = G.time;
    let raised = -1;
    for (let frame = 0; frame <= 155; frame++) {
      await lab.step(1);
      if (ready() && raised < 0) raised = G.time - began;
      if (frame === 45 || frame === 150) moments.push(await lab.screen(`return-${hero.cls.id}-${frame}`, []));
    }
    lines.push(`${hero.cls.id} equipment returned ${raised.toFixed(2)} s after the last shot`);
    if (hero.cls.id === 'warrior') moments.push(...(await pictured(lab, 'awake')));
    if (raised < CHAMBER_WAKING.back || raised > 2.5)
      problems.push('equipment failed to return after the camera settled');
    return { text: lines.join('\n'), problems, moments };
  }
  if (MOTION.some((canary) => canary === options.canary)) return motionCanary(lab, options.canary as MotionCanary);
  // --- asleep ---
  const isAwake = CHAMBER_WAKE.isAwake;
  if (options.canary === 'asleep') CHAMBER_WAKE.isAwake = () => true;
  await lab.step(SETTLE);
  const asleep = shownNow();
  CHAMBER_WAKE.isAwake = isAwake;
  lines.push(`asleep: ${said(asleep)}`);
  const woke = awakeIn(asleep);
  if (options.canary === 'asleep') {
    lines.push(
      `canary: the chamber drawn awake while asleep: ${woke.length ? `caught (${woke.join(', ')})` : 'missed'}`
    );
    if (!woke.length) problems.push('canary: an asleep chamber drawn awake went unseen');
    return { text: lines.join('\n'), problems, moments };
  }
  if (woke.length) problems.push(`the chamber asleep: ${woke.join(', ')}`);
  if (chamberAwake()) problems.push('the chamber reads awake before its waking');
  moments.push(...await pictured(lab, 'asleep'));
  // --- the beam on the song's hit ---
  await lab.reduceMotion(false);
  const beamAt = BEAM.at;
  if (options.canary === 'beam') BEAM.at += BEAM_SHIFT;
  const first = await beamFirstAt(lab);
  BEAM.at = beamAt;
  const off = first === null ? Infinity : first - SONG_HIT;
  const firstSaid =
    first === null ? 'never' : `at ${first.toFixed(4)} s, ${(off * 1000).toFixed(1)} ms from the hit`;
  lines.push(
    `the beam's first frame: ${firstSaid} (the song's hit ${SONG_HIT} s, one frame ${(FRAME * 1000).toFixed(1)} ms)`
  );
  if (options.canary === 'beam') {
    const caught = Math.abs(off) > FRAME;
    lines.push(`canary: the beam moved ${BEAM_SHIFT * 1000} ms off the hit: ${caught ? 'caught' : 'missed'}`);
    if (!caught) problems.push('canary: a beam off the song\'s hit went unseen');
    holdChamberWake(null);
    return { text: lines.join('\n'), problems, moments };
  }
  if (Math.abs(off) > FRAME) problems.push(`the beam strikes ${firstSaid}, past a frame`);
  // --- round 22: smooth, and the shards' dance ---
  const smooth = await smoothnessNow(lab);
  lines.push(`a tower rising, the song's clock in 10 ms chunks: ${smoothSaid(smooth)}`);
  if (smooth.mean < 0.002) problems.push('the tower read for its smoothness never moved');
  if (smooth.judder > JUDDER_MOST) problems.push(`the tower rises in judders (${(smooth.judder * 100).toFixed(0)}%)`);
  const dance = await danceRead(lab);
  lines.push(`the shards' dance: ${danceSaid(dance)}`);
  if (dance.off < SHARDS) problems.push(`only ${dance.off}/${SHARDS} shards left their heap together`);
  if (dance.round < SHARDS) problems.push(`only ${dance.round}/${SHARDS} shards circled him`);
  const home = await homeRead(lab, shardOf);
  lines.push(homeSaid(home));
  problems.push(...homeWrong(home));
  await headCheck(lab, lines, problems);
  // --- the shots, each at its middle ---
  lines.push('the shots:');
  SHOTS.forEach((shot, k) => {
    const end = shotEnd(k, false),
      long = end - shot.at;
    lines.push(
      `  ${k + 1}. ${shot.at.toFixed(1)}-${end.toFixed(1)} s (${long.toFixed(1)} s, ${shot.song}): ${shot.what}`
    );
    if (long > LONGEST_SHOT) problems.push(`shot ${k + 1} lasts ${long.toFixed(1)} s`);
  });
  if (SHOTS.length < 12) problems.push(`only ${SHOTS.length} shots`);
  for (const [k, shot] of SHOTS.entries()) {
    const mid = (shot.at + shotEnd(k, false)) / 2;
    holdChamberWake(mid);
    await lab.step(SHOT_SETTLE);
    const now = chamberWakeShown();
    if (!now || now.shot !== k) {
      problems.push(`at ${mid.toFixed(1)} s the cutscene shows shot ${(now?.shot ?? -2) + 1}, not ${k + 1}`);
    }
    const subject = subjectOf(shot.sees);
    const frame = shotFrame(lab, subject);
    lines.push(`  shot ${k + 1}: ${shotFrameSaid(frame, subject)}`);
    problems.push(...shotFrameWrong(k, frame, subject));
    const pose = G.player.scenePose;
    const posed = pose ? `${pose.to} at ${pose.weight.toFixed(2)}` : 'none';
    const walking = G.player.sceneStep !== null;
    if (!walking && (!pose || pose.weight < 0.5)) problems.push(`shot ${k + 1}: the hero holds no pose (${posed})`);
    const look = walking ? null : lookRead(now?.lookAt ?? null);
    if (!walking) {
      lines.push(`  shot ${k + 1}: his head ${lookSaid(look)}`);
      if (look === null || !turnsToward(look)) problems.push(`shot ${k + 1}: his head looks away from what happens`);
    }
    moments.push(await lab.screen(`chamberwake-shot-${String(k + 1).padStart(2, '0')}`,
      [`${mid.toFixed(1)} s: ${shot.what} (${shot.song}); pose ${walking ? 'walking' : posed}`]));
  }
  moments.push(await answerSeen(lab, lines, problems));
  await walkCheck(lab, lines, problems);
  moments.push(...await handsClose(lab, 'chamberwake', HAND_MOMENTS, holdChamberWake, lines, problems));
  const settled = shownNow();
  lines.push(`at the song's end: ${said(settled)}`);
  holdChamberWake(null);
  await lab.step(SETTLE);
  await lab.reduceMotion(true);
  moments.push(...await stillCut(lab, lines, problems));
  if (G.player.scenePose) problems.push('the hero kept his pose after the cutscene');
  // --- for real: walked to the tunnel's mouth (by the game's own walk, as a click sends him), E held skips it ---
  await stand(lab, [0, TUNNEL.mouth + 2.6], Math.PI);
  await lab.step(SETTLE);
  G.player.walkTo = new Vec3(0, 0, TUNNEL.mouth - 3);
  const began = await lab.until(chamberWakingNow, BEGIN, 'walked to the tunnel\'s mouth, the waking never began')
    .then(() => true, () => false);
  const held = G.player.seized, saved = trialsOf().woke === true;
  lines.push(`walked to the mouth: the waking ${began ? 'began' : 'never began'}, the hero ${held ? 'held' : 'free'}, `
    + `the chamber ${saved ? 'saved awake' : 'not saved'}`);
  if (!began) problems.push('walking to the tunnel\'s mouth began no waking');
  if (began && !held) problems.push('the waking began with the hero free');
  if (!saved) problems.push('the waking left the chamber unsaved');
  await lab.step(SETTLE);
  const pressKept = await pressSkipsNothing(lab, chamberWakingNow);
  skipSaid(await holdToSkip(lab, chamberWakingNow), pressKept, lines, problems);
  await lab.step(SETTLE);
  const skipped = !chamberWakingNow(), freed = !G.player.seized;
  lines.push(`after the hold: ${skipped ? 'skipped' : 'not skipped'}, the hero ${freed ? 'free' : 'held'}`);
  if (!skipped || !freed) problems.push('E held never skipped the waking or let him go');
  // --- alive ---
  await lab.step(SETTLE * 3);
  const alive = shownNow();
  lines.push(`alive: ${said(alive)}`);
  const sleeping = asleepIn(alive);
  if (sleeping.length) problems.push(`the woken chamber: ${sleeping.join(', ')}`);
  moments.push(...await pictured(lab, 'awake'));
  moments.push(...await tricks(lab, lines, problems));
  await spinCheck(lab, lines, problems);
  lines.push(`the waking: ${SHOTS.length} shots over ${CHAMBER_WAKING.for} s`);
  return { text: lines.join('\n'), problems, moments };
}
