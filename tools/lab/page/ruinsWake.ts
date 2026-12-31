// `lab ruinswake`: the ruins behind the hall dormant till the Sunken Key turns, and woken by it (round 20; the game's
// game/ruinsWake.ts, world/trials/stairWake.ts, world/places/ruins.ts). Each state is put on this hero's quest and
// read as drawn:
// - dormant (the quest not begun): no rune lit (the glyphs' glow none, none drawn), no light up the stair from the
//   depths (no pooled light near it), the lanterns' glass dark, the door's leaves shut, the gate's stones fallen, the
//   fallen stone at its foot; E held at the stair takes him nowhere and sends him to Hollis;
// - the key in hand (begun, the door shut): still dormant, and the stair's prompt says to unlock it with the key;
// - the cutscene: every shot held at its middle by the cutscene's own clock (`holdWake`), pictured, its shot the one
//   the shot list says, none longer than 5 s, the hero posed through it, played with motion (the lab's pages ask
//   for less, under which it plays its four still shots: each read too); then E held at the stair for real, which
//   must begin it and leave him held, and Space, which must skip it and give him back with the ruins open;
// - alive: every rune lit, the depths' light held, the lanterns lit, the door open, the portal turning;
// - round 22: a flying stone's steps smooth on a song clock stepped as the browser's (`sceneMotion.ts`), and no
//   village music after it while he waits by the ruins, their waiting song instead (round 24), silent through a
//   pause, the village's back once he walks away and the waiting song again as he comes back;
// - round 23: his head's turn off his chest every frame, capped and calm, and turned toward what each shot looks at
//   (`sceneHead.ts`); his hands close up at each pose (`sceneHands.ts`).
// - round 25: the rubble floating aside to hang by the side walls, read frame by frame (`rubbleAside.ts`): never
//   hidden on its way, turning under the stone's cap, smooth, and out of the way, the walls and the floor by its end.
// Its canaries (`--canary dormant|smooth|look|wait|head|vanish`): the ruins read as dormant drawn awake and the
// stair's lock let go; the clock read raw off the song; his head left as his own pose has it; the waiting song off
// (the village's tune by the ruins); his head turned as round 22's, wide and at once; the rubble hidden as its span
// begins, as it was: each must be caught.
import { holdToSkip, pressSkipsNothing, skipSaid } from './sceneSkip';
import { SCENE_SKIP } from '../../../src/game/sceneSkip';
import type { Lab, Pictured, Report } from './lab';
import { Vec3 } from './sceneApi.ts';
import { SCENE_STOW } from '../../../src/entities/floatPose';
import { G } from '../../../src/state';
import { RUINS_WAIT } from '../../../src/data/music';
import { CHAMBER, CRACK, RUINS_KEY, TRIALS_QUEST } from '../../../src/data/sunkenTrials';
import { villageObject } from '../../../src/game/village';
import { lockRoom } from '../../../src/game/rooms';
import { holdHour } from '../../../src/game/clock';
import { trialsLock, type TrialsQuestApi } from '../../../src/game/trialsQuest';
import {
  feedWake, holdWake, ruinsWaiting, RUBBLE_SPAN, RUINS_WAIT_AT, SHOTS, STILL_SHOTS, WAKE, wakeMusic, wakeShown,
  wakingNow,
} from '../../../src/game/ruinsWake';
import { SCENE_CLOCK } from '../../../src/game/sceneClock';
import { SCENE_LOOK } from '../../../src/entities/scenePose';
import {
  chunkedSong, JUDDER_MOST, smoothnessOf, smoothSaid, type Smoothness,
} from './sceneMotion';
import { pooledLights } from '../../../src/fx/lights';
import { freeCamOn, placeFreeCam, setFreeCam } from '../../../src/dev/freeCam';
import { RUINS_WAKE } from '../../../src/world/trials/stairWake';
import { plantVanish, rubbleFlight, rubbleInWay } from './rubbleAside';
import { stand } from './houses';
import { archWhole } from './archWhole';
import { handsClose, type HandMoment } from './sceneHands';
import { keyOnPalm } from './keyOnPalm';
import {
  heroSubject,
  LEAST_SEEN,
  shotFrame,
  shotFrameSaid,
  shotFramesCanary,
  shotFrameWrong,
  type ShotSubject,
  type ShotToRead,
} from './shotFrames';
import { BREAK_SHOT, breakCanary, breakCheck } from './sealBreak';
import { LOCK_SHOT, sealCanary, sealCheck } from './sealLit';
import { headTurns, lookRead, lookSaid, turnsSaid, turnsToward, turnsWrong } from './sceneHead';
import { filmWake } from './ruinsWakeFilm';

/** Which canary `lab ruinswake` plays, if one. */
export type RuinsWakeCanary =
  'dormant' | 'smooth' | 'look' | 'wait' | 'head' | 'frame' | 'stow' | 'vanish' | 'skip' | 'lead' | 'seal' | 'sparks';
/** What `lab ruinswake` is asked. */
export interface RuinsWakeOptions {
  canary: RuinsWakeCanary | null;
  /** the waking filmed at its real pace, begun as a player begins it, and nothing else read */
  film?: boolean;
  /** with `film`: the stones flying home filmed, not the key carried to the lock */
  stones?: boolean;
  /** the arch of the woken gate alone, read and pictured */
  arch?: boolean;
  /** these of the waking's shots alone, counted from 1, each held at its middle, read and pictured */
  shots?: readonly number[] | null;
}

/** when the smoothness is read from (s on the song: the first lost stone lifting and flying home) */
const SMOOTH_FROM = 16.2;
/** how far from the stair's head he's walked to let the waiting song go (m, well out of the yard behind the hall) */
const WALKED_OFF = 40;

/** the moments his hands are pictured close (round 23): the key at his belt, on his palm, lifted off it, and his
 *  hands at rest through the rest of it */
const HAND_MOMENTS: readonly HandMoment[] = [
  { at: 2.0, name: 'belt' }, { at: 3.3, name: 'present' }, { at: 4.8, name: 'lifted' }, { at: 8.0, name: 'stand' },
  { at: 13.6, name: 'shift' }, { at: 29.0, name: 'brace' },
];

/** frames to let a state settle, frames E is held at the stair, frames given the cutscene to begin and to skip */
const SETTLE = 30, HOLD_E = 75, BEGIN = 40;
/** frames each held shot is stepped before it's read and pictured (1.5 s at 60 a second) */
const SHOT_SETTLE = 90;
/** how near the stair's door a pooled light in the depths' colour (`CHAMBER.vein`) counts as theirs (m) and how bright
 *  it must be (candela). By nearness alone the hero's own light at dusk (#1431's, `lightHim`, which follows him)
 *  counted as the depths' wherever he stood by the stair, and the sleeping ruins read lit. */
const DEPTHS_NEAR = 9, LIT = 0.3;
/** the longest a shot may be (s: the manager's "none over about 5 s") */
const LONGEST_SHOT = 5;
/** A still shot: the eye and what it looks at, in the stair's frame. */
type Point = readonly [number, number, number];
interface View { name: string; eye: Point; at: Point }
/** the still shots of the stair, dormant and alive: the camera's eye and what it looks at, from the stair's head */
const VIEWS = [
  { name: 'court', eye: [7.6, 5.6, 3.6], at: [0, -1.2, -2.8] },
  { name: 'door', eye: [0.8, -1.2, -1.5], at: [0, -2.0, -6.0] },
  // (round 26: high over the court, the whole door area and both sides of the stair, where the rubble rests)
  { name: 'above', eye: [0.4, 11, 0.6], at: [0, -1.0, -4.4] },
] as const satisfies readonly View[];

/** the gate's arch from over the sunken door, and close from under its west side, as a player looks up at it */
const ARCH_VIEWS = [
  { name: 'door', eye: [0, 3.2, -7], at: [0, 4.0, 0.5] },
  { name: 'west', eye: [0.4, 1.7, 4.2], at: [-2.2, 4.0, 0.5] },
] as const satisfies readonly View[];

/** the quest's API where the game sets it */
const quest = (): TrialsQuestApi => {
  const api = (G as unknown as { trialsQuest?: TrialsQuestApi }).trialsQuest;
  if (!api?.setRuins) throw new Error('lab: ruinswake: this tree has no ruins states (G.trialsQuest.setRuins)');
  return api;
};

/** Where a node is drawn: its world matrix's place (what the engine draws), never its place alone. */
const drawnAt = (node: { getWorldPosition(into: Vec3): Vec3 }): Vec3 => node.getWorldPosition(new Vec3());
/** A vector as a point of the stair's frame. */
const pointOf = (at: Vec3): Point => [at.x, at.y, at.z];

/** A point of the stair's frame in the world. */
const world = ([x, y, z]: Point): Vec3 => {
  const s = Math.sin(CRACK.facing), c = Math.cos(CRACK.facing);
  return new Vec3(CRACK.x + c * x + s * z, y, CRACK.z - s * x + c * z);
};

/** What the ruins show now, as drawn. */
interface Shown {
  runesLit: number; glow: number; depths: number; lanternsLit: number; doorShut: boolean; portal: number;
  stonesHome: number; rubble: boolean;
}
function shownNow(): Shown {
  const stair = RUINS_WAKE.stair;
  if (!stair) throw new Error('lab: ruinswake: the ruins\' stair was never built');
  const range = stair.runes.mesh.geometry.drawRange.count;
  const runesLit = stair.runes.mesh.visible && stair.glyphs.opacity > 0.001
    ? Math.round(Math.min(range, stair.runes.count * stair.runes.per) / stair.runes.per) : 0;
  const door = world([0, -2, -6]);
  const theirs = (l: { color: { getHex(): number } }): boolean => l.color.getHex() === CHAMBER.vein;
  const depths = pooledLights()
    .filter((l) => theirs(l) && l.intensity > LIT && l.position.distanceTo(door) < DEPTHS_NEAR).length;
  const lanternsLit = stair.glass.filter((glass) => glass.material === glass.userData.lit).length;
  const home = stair.wake.lost.filter((stone) => drawnAt(stone.mesh).distanceTo(world(pointOf(stone.home.at))) < 0.05)
    .length;
  return {
    runesLit, glow: stair.breath.opacity, depths, lanternsLit, doorShut: stair.wake.leaves.some((l) => l.visible),
    portal: stair.wake.portal.mesh.visible ? stair.wake.portal.material.opacity : 0, stonesHome: home,
    rubble: rubbleInWay(stair.rubble, stair.node),
  };
}
const said = (s: Shown, count: number): string => `${s.runesLit}/${count} runes lit, glow ${s.glow.toFixed(2)}, `
  + `${s.depths} depths light(s), ${s.lanternsLit}/2 lanterns lit, door ${s.doorShut ? 'shut' : 'open'}, portal `
  + `${s.portal.toFixed(2)}, ${s.stonesHome} stones home, rubble ${s.rubble ? 'lying' : 'cleared'}`;

/** the key's moments: when (s on the song), what it should be near (the hero's chest, or the door's lock in the
 *  stair's frame), and how near (m) */
const KEY_SEEN = [
  { at: 4.5, near: 'hero', within: 1.2 },
  { at: 11.2, near: 'lock', within: 0.6 },
] as const;
/** the door's lock in the stair's frame (its middle at the jamb's springing, on the leaves' face) */
const LOCK: Point = [0, -3.12 + 0.96, -5.98 - 0.15];

/** Where the key is drawn at its moments, held to where it should be. */
/** The quest card's step as shown (ui/questTracker.ts). */
const questStep = (): string => document.querySelector('#quest .q-count')?.textContent ?? '';

/** What a shot is of, as `lab ruinswake` hides it to read it (none: the place). */
function subjectOf(sees: 'hero' | 'key' | undefined): ShotSubject | null {
  if (sees === 'hero') return heroSubject();
  const key = RUINS_WAKE.stair?.wake.key.node;
  if (sees === 'key' && key) return { name: 'the key', node: key, least: LEAST_SEEN.key };
  return null;
}

async function keySeen(lab: Lab, lines: string[], problems: string[]): Promise<void> {
  const key = RUINS_WAKE.stair?.wake.key.node;
  if (!key) throw new Error('lab: ruinswake: the stair has no key');
  for (const seen of KEY_SEEN) {
    holdWake(seen.at);
    await lab.step(4);
    const at = drawnAt(key);
    const near = seen.near === 'hero' ? G.player.pos.clone().setY(G.player.pos.y + 1.2) : world(LOCK);
    const off = at.distanceTo(near);
    lines.push(
      `the key at ${seen.at} s: ${key.visible ? 'shown' : 'hidden'}, ${off.toFixed(2)} m from the ${seen.near}`
    );
    if (!key.visible || off > seen.within) problems.push(`the key at ${seen.at} s isn't by the ${seen.near}`);
  }
}

/** The stair pictured from each of `views` by the free camera (the game frozen meanwhile), labelled `state`. */
async function pictured(lab: Lab, state: string, views: readonly View[] = VIEWS): Promise<Pictured[]> {
  const shots: Pictured[] = [];
  setFreeCam(true);
  if (!freeCamOn()) throw new Error('lab: ruinswake: the free camera never came on (a dev build has it)');
  try {
    for (const view of views) {
      const eye = world(view.eye), at = world(view.at);
      const dx = at.x - eye.x, dy = at.y - eye.y, dz = at.z - eye.z;
      placeFreeCam(eye, Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz)));
      await lab.step(4);
      shots.push(await lab.screen(`ruinswake-${state}-${view.name}`, [`the ruins ${state}, from the ${view.name}`]));
    }
  } finally {
    setFreeCam(false);
  }
  await lab.step(2);
  return shots;
}

/** The still cut, with less motion asked for: each of its shots held at its middle, read and pictured. */
async function stillCut(lab: Lab, lines: string[], problems: string[]): Promise<Pictured[]> {
  const shots: Pictured[] = [];
  lines.push(`with less motion asked for: shots ${STILL_SHOTS.map((k) => k + 1).join(', ')}, held still`);
  for (const [i, k] of STILL_SHOTS.entries()) {
    const next = STILL_SHOTS[i + 1], end = next === undefined ? WAKE.for : SHOTS[next].at;
    const mid = (SHOTS[k].at + end) / 2;
    holdWake(mid);
    await lab.step(i === 0 ? 8 : 4);
    const now = wakeShown();
    if (now?.shot !== k) problems.push(`still, at ${mid.toFixed(1)} s it shows shot ${(now?.shot ?? -2) + 1}`);
    shots.push(await lab.screen(`ruinswake-still-${i + 1}`, [`still, ${mid.toFixed(1)} s: ${SHOTS[k].what}`]));
  }
  holdWake(null);
  await lab.step(SETTLE);
  return shots;
}

/** The waking begun as a player begins it: the key in hand, E held at the stair's head. */
async function beginForReal(lab: Lab): Promise<void> {
  quest().setRuins('key');
  await atStair(lab);
  await lab.step(SETTLE);
  await lab.step(HOLD_E, () => ({ keys: ['e'] }));
}

/** The hero stood at the stair's head facing its door. */
async function atStair(lab: Lab): Promise<void> {
  const crack = villageObject('crack');
  if (!crack) throw new Error('lab: ruinswake: the village has no stair object');
  await stand(lab, crack.stand, CRACK.facing + Math.PI);
}

/** The first lost stone read flying home, the cutscene on its own clock fed a song clock stepped as the browser's. */
async function smoothnessNow(lab: Lab): Promise<Smoothness> {
  const stone = RUINS_WAKE.stair?.wake.lost[0]?.mesh;
  if (!stone) throw new Error('lab: ruinswake: the stair has no lost stones');
  holdWake(SMOOTH_FROM);
  await lab.step(4);
  feedWake(chunkedSong(SMOOTH_FROM));
  const read = await smoothnessOf(lab, () => stone);
  holdWake(null);
  await lab.step(4);
  return read;
}

/** The rubble floating aside, read frame by frame and pictured at two moments of its ripple; whether a piece was
 *  hidden on its way. */
async function rubbleCheck(lab: Lab, lines: string[], problems: string[], moments: Pictured[]): Promise<boolean> {
  const stair = RUINS_WAKE.stair;
  if (!stair) throw new Error('lab: ruinswake: the ruins\' stair was never built');
  const [from, to] = RUBBLE_SPAN, ripple = [from + (to - from) * 0.3, from + (to - from) * 0.6];
  const read = await rubbleFlight(lab, holdWake, stair.rubble, stair.node, RUBBLE_SPAN, ripple, moments);
  holdWake(null);
  await lab.step(SETTLE);
  lines.push(...read.lines);
  problems.push(...read.faults.map((fault) => `the rubble: ${fault}`));
  return read.hidden;
}

/** A flying stone's steps smooth on the browser's song clock. */
async function smoothCheck(lab: Lab, lines: string[], problems: string[]): Promise<void> {
  const read = await smoothnessNow(lab);
  lines.push(`a stone flying home, the song's clock in ${10} ms chunks: ${smoothSaid(read)}`);
  if (read.mean < 0.002) problems.push('the stone read for its smoothness never moved');
  if (read.judder > JUDDER_MOST) problems.push(`the stone flies in judders (${(read.judder * 100).toFixed(0)}%)`);
}

/** The music asked for now, as a line: a track, none, or the village's (`wakeMusic` asks nothing of its own). */
function askedNow(): string {
  const asked = wakeMusic();
  if (!asked) return 'the village\'s';
  return asked.track ?? 'none';
}

/** The ruins' waiting song after the cutscene while he waits by them (none while paused), the village's once he walks
 *  away, and the waiting song again as he comes back (round 24). True where it played as the cutscene ended. */
async function waitCheck(lab: Lab, lines: string[], problems: string[]): Promise<boolean> {
  const playing = ruinsWaiting() && wakeMusic()?.track === RUINS_WAIT;
  lines.push(`after it, by the stair: ${askedNow()}`);
  if (!playing) problems.push('the ruins\' waiting song never came in as the cutscene ended');
  G.paused = true;
  const paused = askedNow();
  G.paused = false;
  lines.push(`paused there: ${paused}`);
  if (paused !== 'none') problems.push(`music asked for through the pause: ${paused}`);
  const head = world([0, 0, 0]), way = Math.atan2(-head.x, -head.z);
  G.player.pos.x = head.x + Math.sin(way) * WALKED_OFF;
  G.player.pos.z = head.z + Math.cos(way) * WALKED_OFF;
  await lab.step(SETTLE);
  const back = !ruinsWaiting() && wakeMusic() === null;
  lines.push(`walked ${WALKED_OFF} m off: ${askedNow()}`);
  if (!back) problems.push('the waiting song held after he walked away');
  await atStair(lab);
  await lab.step(SETTLE);
  const again = wakeMusic()?.track === RUINS_WAIT;
  lines.push(`back at the stair: ${askedNow()}`);
  if (!again) problems.push('the waiting song never came back with him to the stair');
  return playing;
}

/** His head's turn every frame of the cutscene, against his chest (round 23: capped, eased). */
async function headCheck(lab: Lab, lines: string[], problems: string[]): Promise<boolean> {
  const read = await headTurns(lab, holdWake, 0, WAKE.for);
  holdWake(null);
  await lab.step(4);
  lines.push(`through it: ${turnsSaid(read)}`);
  const wrong = turnsWrong(read);
  problems.push(...wrong);
  return wrong.length > 0;
}

/** A canary of the round's motion: the clock read raw, his head left alone or turned as round 22's, or the hush
 *  let go. */
async function motionCanary(lab: Lab, canary: 'smooth' | 'look' | 'wait' | 'head' | 'frame' | 'stow' | 'vanish',
): Promise<Report> {
  const lines: string[] = [], problems: string[] = [];
  quest().setRuins('key');
  await atStair(lab);
  await lab.reduceMotion(false);
  await lab.step(SETTLE);
  if (canary === 'smooth') {
    SCENE_CLOCK.raw = true;
    const read = await smoothnessNow(lab).finally(() => { SCENE_CLOCK.raw = false; });
    const caught = read.judder > JUDDER_MOST;
    lines.push(`canary: the clock read raw off the song: ${smoothSaid(read)}, ${caught ? 'caught' : 'missed'}`);
    if (!caught) problems.push('canary: a stone flying on the raw song clock read smooth');
  } else if (canary === 'look') {
    SCENE_LOOK.off = true;
    let away = 0;
    try {
      for (const [k, shot] of SHOTS.entries()) {
        holdWake((shot.at + (SHOTS[k + 1]?.at ?? WAKE.for)) / 2);
        await lab.step(20);
        const read = lookRead(wakeShown()?.lookAt ?? null);
        if (read === null || !turnsToward(read)) away++;
      }
    } finally {
      SCENE_LOOK.off = false;
      holdWake(null);
    }
    lines.push(`canary: his head left alone: ${away} shot(s) looking away, ${away ? 'caught' : 'missed'}`);
    if (!away) problems.push('canary: a head that never turned read as looking at what happens');
  } else if (canary === 'frame') {
    const shots = SHOTS.map((shot, k): ShotToRead => ({
      k, subject: subjectOf(shot.sees), hold: () => holdWake((shot.at + (SHOTS[k + 1]?.at ?? WAKE.for)) / 2),
    }));
    await shotFramesCanary(lab, shots, lines, problems).finally(() => holdWake(null));
  } else if (canary === 'vanish') {
    plantVanish(true);
    const seen: string[] = [];
    const hidden = await rubbleCheck(lab, seen, [], []).finally(() => plantVanish(false));
    lines.push(...seen.map((line) => `canary: ${line}`));
    lines.push(`canary: the rubble hidden as it was: ${hidden ? 'caught' : 'missed'}`);
    if (!hidden) problems.push('canary: rubble that vanished read as floating aside');
  } else if (canary === 'stow') {
    SCENE_STOW.whole = false;
    const seen: string[] = [];
    await headCheck(lab, lines, seen).finally(() => { SCENE_STOW.whole = true; });
    const caught = seen.some((wrong) => wrong.startsWith('what he carries'));
    lines.push(`canary: his gear put away by the pose's weight alone: ${caught ? 'caught' : 'missed'}`);
    if (!caught) problems.push('canary: gear shown as the ruins waking began and ended read as put away');
  } else if (canary === 'head') {
    SCENE_LOOK.wide = true;
    const seen: string[] = [];
    const caught = await headCheck(lab, lines, seen).finally(() => { SCENE_LOOK.wide = false; });
    lines.push(`canary: his head turned as round 22's: ${caught ? `caught (${seen.join(', ')})` : 'missed'}`);
    if (!caught) problems.push('canary: a head turned 69 degrees at once read as calm');
  } else {
    holdWake(2);
    await lab.step(4);
    holdWake(null);
    RUINS_WAIT_AT.off = true;
    const seen: string[] = [];
    const missed = await waitCheck(lab, lines, seen).finally(() => { RUINS_WAIT_AT.off = false; });
    lines.push(`canary: the waiting song off: ${missed ? 'missed' : `caught (${seen[0]})`}`);
    if (missed) problems.push('canary: the village\'s tune by the ruins read as their waiting song');
  }
  await lab.reduceMotion(true);
  return { text: lines.join('\n'), problems, moments: [] };
}

/** `lab ruinswake`: the ruins dormant, the key's prompt, the cutscene's every shot, the ruins alive. */
/** The skip's canary: a press skipping at once, as before round 27 (`SCENE_SKIP.onPress`), which the lone press
 *  of Space must catch. */
async function skipCanary(lab: Lab): Promise<Report> {
  const lines: string[] = [], problems: string[] = [];
  SCENE_SKIP.onPress = true;
  try {
    const kept = await pressSkipsNothing(lab, wakingNow);
    lines.push(`canary: a press skipping at once: ${kept ? 'missed' : 'caught'}`);
    if (kept) problems.push('canary: a cutscene a press skips read as skipped by E held alone');
  } finally {
    SCENE_SKIP.onPress = false;
  }
  return { text: lines.join('\n'), problems };
}

/** The ruins woken at once, and their gate's arch alone read and pictured at noon (`--arch`). */
async function archAlone(lab: Lab, api: TrialsQuestApi): Promise<Report> {
  const lines: string[] = [], problems: string[] = [];
  api.setRuins('awake');
  await atStair(lab);
  holdHour(12);
  await lab.step(SETTLE);
  archWhole(lines, problems);
  const moments = await pictured(lab, 'arch', ARCH_VIEWS);
  holdHour(null);
  return { text: lines.join('\n'), problems, moments };
}

/** Shot `k` held at its middle by the cutscene's clock: his head and its frame read, and its picture. */
async function shotRead(lab: Lab, k: number, lines: string[], problems: string[]): Promise<Pictured> {
  const shot = SHOTS[k];
  const mid = (shot.at + (SHOTS[k + 1]?.at ?? WAKE.for)) / 2;
  holdWake(mid);
  // (a shot's particles live by the game's time: stepped a moment, those of the shot before are gone, as in play)
  await lab.step(SHOT_SETTLE);
  const now = wakeShown();
  if (!now || now.shot !== k) {
    problems.push(`at ${mid.toFixed(1)} s the cutscene shows shot ${(now?.shot ?? -2) + 1}, not ${k + 1}`);
  }
  if (!G.player.scenePose) problems.push(`shot ${k + 1}: the hero holds no pose`);
  const look = lookRead(now?.lookAt ?? null);
  lines.push(`  shot ${k + 1}: his head ${lookSaid(look)}`);
  if (look === null || !turnsToward(look)) problems.push(`shot ${k + 1}: his head looks away from what happens`);
  const subject = subjectOf(shot.sees);
  const frame = shotFrame(lab, subject);
  lines.push(`  shot ${k + 1}: ${shotFrameSaid(frame, subject)}`);
  problems.push(...shotFrameWrong(k, frame, subject));
  return lab.screen(`ruinswake-shot-${String(k + 1).padStart(2, '0')}`,
    [`${mid.toFixed(1)} s: ${shot.what} (${shot.song})`]);
}

/** Shot `k` read, close on the lock the seal's light with it (before any later shot: its light is let go once the
 *  seal has broken), and the seal's sparks before the shot it breaks in is held past them. */
async function shotReads(lab: Lab, k: number, lines: string[], problems: string[]): Promise<Pictured[]> {
  const moments = k === BREAK_SHOT ? [await breakCheck(lab, lines, problems)] : [];
  moments.push(await shotRead(lab, k, lines, problems));
  if (k === LOCK_SHOT) moments.push(await sealCheck(lab, lines, problems));
  return moments;
}

/** when he holds the key up, lifted off his palm (s on the song) */
const KEY_HELD_UP = 4.8;

/** The waking held where he holds the key up, he at the stair with it. */
async function keyHeldUp(lab: Lab, api: TrialsQuestApi): Promise<void> {
  api.setRuins('key');
  await atStair(lab);
  await lab.step(SETTLE);
  await lab.reduceMotion(false);
  // (the key flies from where he held it up: a later shot held first flew it from the hand at his side, and the shot
  // that follows it looked down the stair where in play it looks across the ruins)
  holdWake(KEY_HELD_UP);
  await lab.step(SHOT_SETTLE);
}

/** The waking's clock let go of, and motion back as the lab keeps it. */
async function letGo(lab: Lab): Promise<void> {
  holdWake(null);
  await lab.step(SETTLE);
  await lab.reduceMotion(true);
}

/** The seal's canaries, with the key in hand at the stair: its light as it was, close on the lock, or its sparks held
 *  up at the village's ground as it breaks. */
async function sealPlanted(lab: Lab, api: TrialsQuestApi, plant: typeof sealCanary): Promise<Report> {
  const lines: string[] = [], problems: string[] = [];
  await keyHeldUp(lab, api);
  await plant(lab, lines, problems);
  await letGo(lab);
  return { text: lines.join('\n'), problems, moments: [] };
}

/** The shots asked for alone (`--shots`), counted from 1, with the key in hand at the stair. */
async function shotsAlone(lab: Lab, api: TrialsQuestApi, shots: readonly number[]): Promise<Report> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  const none = shots.filter((shot) => !SHOTS[shot - 1]);
  if (none.length) throw new Error(`lab: ruinswake: no shot ${none.join(', ')} (it has ${SHOTS.length})`);
  await keyHeldUp(lab, api);
  for (const shot of shots) moments.push(...await shotReads(lab, shot - 1, lines, problems));
  await letGo(lab);
  return { text: lines.join('\n'), problems, moments };
}

/** Check when the ruins behind the hall become active. */
export async function ruinsWake(lab: Lab, options: RuinsWakeOptions): Promise<Report> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  const api = quest(), stair = RUINS_WAKE.stair;
  if (!stair) throw new Error('lab: ruinswake: the ruins\' stair was never built');
  const count = stair.runes.count;
  holdHour(22);
  if (options.arch) return archAlone(lab, api);
  if (options.canary === 'seal') return sealPlanted(lab, api, sealCanary);
  if (options.canary === 'sparks') return sealPlanted(lab, api, breakCanary);
  if (options.shots) return shotsAlone(lab, api, options.shots);
  if (options.film) return filmWake(lab, () => beginForReal(lab), options.canary === 'lead', Boolean(options.stones));
  // --- dormant ---
  api.setRuins('dormant');
  const isOpen = RUINS_WAKE.isOpen, dormantCanary = options.canary === 'dormant';
  const motion = ['smooth', 'look', 'wait', 'head', 'frame', 'stow', 'vanish'] as const;
  if (motion.some((canary) => canary === options.canary)) {
    return motionCanary(lab, options.canary as typeof motion[number]);
  }
  if (dormantCanary) RUINS_WAKE.isOpen = () => true;
  await atStair(lab);
  await lab.step(SETTLE);
  const dormant = shownNow();
  RUINS_WAKE.isOpen = isOpen;
  lines.push(`dormant, by night: ${said(dormant, count)}`);
  const dead: string[] = [];
  if (dormant.runesLit > 0 || dormant.glow > 0.001) {
    dead.push(`${dormant.runesLit} runes lit, glow ${dormant.glow.toFixed(2)}`);
  }
  if (dormant.depths > 0) dead.push(`${dormant.depths} light(s) up the stair`);
  if (dormant.lanternsLit > 0) dead.push(`${dormant.lanternsLit} lantern(s) lit`);
  if (!dormant.doorShut) dead.push('the door open');
  if (dormant.portal > 0) dead.push('the portal shown');
  if (!dormant.rubble) dead.push('no fallen stone at its foot');
  if (dormant.stonesHome > 0) dead.push(`${dormant.stonesHome} of the gate's stones home`);
  if (dormantCanary) {
    const caught = dead.length ? `caught (${dead.join(', ')})` : 'missed';
    lines.push(`canary: the ruins drawn awake while dormant: ${caught}`);
    if (!dead.length) problems.push('canary: dormant ruins drawn awake went unseen');
    await lab.step(SETTLE);
  } else {
    if (dead.length) problems.push(`the dormant ruins: ${dead.join(', ')}`);
    moments.push(...await pictured(lab, 'dormant'));
  }
  // --- E at the stair, dormant: refused, sent to Hollis ---
  if (dormantCanary) lockRoom('trials', () => null);
  await atStair(lab);
  const line = api.lockedLine();
  await lab.step(HOLD_E, () => ({ keys: ['e'] }));
  await lab.step(SETTLE);
  const wentDown = G.arena.room === 'trials';
  const where = wentDown ? 'took him down' : 'he stays in the village';
  lines.push(`E held at the dormant stair: ${where}, "${line ?? 'none'}"`);
  if (dormantCanary) {
    lines.push(`canary: the stair's lock let go: ${wentDown ? 'caught, it took him down' : 'missed'}`);
    if (!wentDown) problems.push('canary: the stair let go of its lock took nobody down');
    lockRoom('trials', trialsLock);
    return { text: lines.join('\n'), problems, moments };
  }
  if (wentDown) problems.push('the dormant stair took him down without the key');
  if (!line?.includes('Hollis')) problems.push(`the dormant stair's line doesn't send him to Hollis: "${line}"`);
  moments.push(await lab.screen('ruinswake-refused', ['E held at the dormant stair: sent to Hollis']));
  // --- the key in hand: the prompt ---
  api.setRuins('key');
  await atStair(lab);
  await lab.step(SETTLE);
  const crack = villageObject('crack')!;
  const keyed = shownNow();
  lines.push(`the key in hand: its prompt "${crack.verb} ${crack.name}"; ${said(keyed, count)}`);
  if (crack.verb !== RUINS_KEY.verb) problems.push(`the stair's prompt with the key says "${crack.verb}"`);
  if (keyed.runesLit > 0 || keyed.depths > 0) problems.push('the ruins woke with the key merely in hand');
  const toUnlock = questStep();
  lines.push(`the quest's step with the key: "${toUnlock}"`);
  if (toUnlock !== TRIALS_QUEST.unlock) problems.push(`the quest's step with the key says "${toUnlock}"`);
  moments.push(await lab.screen('ruinswake-prompt', [`the key in hand: "${crack.verb}"`]));
  // --- the cutscene, every shot at its middle ---
  lines.push('the shots:');
  SHOTS.forEach((shot, k) => {
    const end = SHOTS[k + 1]?.at ?? WAKE.for, long = end - shot.at;
    const span = `${shot.at.toFixed(1)}-${end.toFixed(1)} s (${long.toFixed(1)} s, ${shot.song})`;
    lines.push(`  ${k + 1}. ${span}: ${shot.what}`);
    if (long > LONGEST_SHOT) problems.push(`shot ${k + 1} lasts ${long.toFixed(1)} s`);
  });
  if (SHOTS.length < 10) problems.push(`only ${SHOTS.length} shots`);
  await lab.reduceMotion(false);
  await keySeen(lab, lines, problems);
  moments.push(...await keyOnPalm(lab, lines, problems));
  await smoothCheck(lab, lines, problems);
  await rubbleCheck(lab, lines, problems, moments);
  await headCheck(lab, lines, problems);
  for (const k of SHOTS.keys()) moments.push(...await shotReads(lab, k, lines, problems));
  moments.push(...await handsClose(lab, 'ruinswake', HAND_MOMENTS, holdWake, lines, problems));
  holdWake(null);
  await lab.step(SETTLE);
  await lab.reduceMotion(true);
  moments.push(...await stillCut(lab, lines, problems));
  if (G.player.scenePose) problems.push('the hero kept his pose after the cutscene');
  // --- for real: E held at the stair begins it, a press of Space alone skips nothing, E held skips it ---
  api.setRuins('key');
  await atStair(lab);
  await lab.step(SETTLE);
  await lab.step(HOLD_E, () => ({ keys: ['e'] }));
  const began = wakingNow(), held = G.player.seized;
  const heroNow = held ? 'held' : 'free';
  lines.push(`E held with the key: the cutscene ${began ? 'began' : 'never began'}, the hero ${heroNow}`);
  if (!began) problems.push('E held with the key began no cutscene');
  if (G.arena.room === 'trials') problems.push('E held with the key took him straight down');
  await lab.step(BEGIN);
  if (options.canary === 'skip') return skipCanary(lab);
  const pressKept = await pressSkipsNothing(lab, wakingNow);
  const skip = await holdToSkip(lab, wakingNow, undefined, 'ruinswake-skip');
  skipSaid(skip, pressKept, lines, problems);
  if (skip.picture) moments.push(skip.picture);
  await lab.step(SETTLE);
  const skipped = !wakingNow(), freed = !G.player.seized;
  lines.push(`after the hold: ${skipped ? 'skipped' : 'not skipped'}, the hero ${freed ? 'free' : 'held'}, the door `
    + `${api.open() ? 'open' : 'shut'} for good`);
  if (!skipped || !freed) problems.push('E held never skipped the cutscene or let him go');
  if (!api.open()) problems.push('the cutscene left the door shut');
  await waitCheck(lab, lines, problems);
  // --- alive ---
  await lab.step(SETTLE * 2);
  const alive = shownNow();
  lines.push(`alive, by night: ${said(alive, count)}`);
  const toGo = questStep();
  lines.push(`the quest's step once awake: "${toGo}"`);
  if (toGo !== TRIALS_QUEST.step) problems.push(`the quest's step once awake says "${toGo}"`);
  const asleep: string[] = [];
  if (alive.runesLit < count) asleep.push(`${alive.runesLit}/${count} runes lit`);
  if (alive.depths < 1) asleep.push('no light up the stair');
  if (alive.lanternsLit < 2) asleep.push(`${alive.lanternsLit}/2 lanterns lit`);
  if (alive.doorShut) asleep.push('the door shut');
  if (alive.portal < 0.5) asleep.push('no portal');
  const lost = stair.wake.lost.length;
  if (alive.stonesHome < lost) asleep.push(`${alive.stonesHome}/${lost} stones home`);
  if (alive.rubble) asleep.push('the fallen stone still there');
  archWhole(lines, problems);
  if (asleep.length) problems.push(`the woken ruins: ${asleep.join(', ')}`);
  moments.push(...await pictured(lab, 'alive'));
  // (and at noon, where the rubble's rest can be judged: round 26, Kenneth's picture of the door by day)
  holdHour(12);
  await lab.step(4);
  moments.push(...await pictured(lab, 'alive-noon'));
  holdHour(null);
  return { text: lines.join('\n'), problems, moments };
}
