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
// Its canaries (`--canary asleep|beam`): the chamber read as asleep drawn awake, and the beam moved off the hit by a
// quarter second: each must be caught.
import type { Lab, Pictured, Report } from './lab';
import { Vec3, type Mesh, type Node, type UnlitMaterial } from './sceneApi.ts';
import { G } from '../../../src/state';
import { CRACK, TRIALS_WAVE } from '../../../src/data/trials';
import { villageObject } from '../../../src/game/village';
import { acceptTrials, chamberAwake, trialsOf, type TrialsQuestApi } from '../../../src/game/trialsQuest';
import {
  BEAM, CHAMBER_WAKING, chamberWakeShown, chamberWakingNow, holdChamberWake, SHOTS, shotEnd, STILL_SHOTS,
} from '../../../src/game/chamberWake';
import { CHAMBER_WAKE } from '../../../src/world/trials/chamberWake';
import { askTrick, PEDESTAL, SHARDS, trickNow, type Trick } from '../../../src/world/trials/stone';
import { DROP, TUNNEL } from '../../../src/world/trials/shape';
import { freeCamOn, placeFreeCam, setFreeCam } from '../../../src/dev/freeCam';
import { stand, DOOR_FRAMES } from './houses';
import { holdThroughDoor } from './housesDoor';
import { toVillage } from './village';

/** Which canary `lab chamberwake` plays, if one. */
export type ChamberWakeCanary = 'asleep' | 'beam';
/** What `lab chamberwake` is asked. */
export interface ChamberWakeOptions { canary: ChamberWakeCanary | null }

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

/** A still view: the eye and what it looks at, in the chamber's frame. */
type Point = readonly [number, number, number];
interface View { name: string; eye: Point; at: Point }
const VIEWS = [
  { name: 'island', eye: [8, 5, 12], at: [0, 1, -2] },
  { name: 'far wall', eye: [0, 8, 12], at: [0, -6, -40] },
] as const satisfies readonly View[];

/** the quest's API where the game sets it */
const quest = (): TrialsQuestApi => {
  const api = (G as unknown as { trialsQuest?: TrialsQuestApi }).trialsQuest;
  if (!api?.setRuins) throw new Error('lab: chamberwake: this tree has no ruins states (G.trialsQuest.setRuins)');
  return api;
};

/** The room's meshes by the start of their names. */
function meshes(name: string): Mesh[] {
  const found: Mesh[] = [];
  G.arena.shownGroup().traverse((o: Node) => { if ((o as Mesh).isMesh && o.name.startsWith(name)) found.push(o as Mesh); });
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
const said = (s: Shown): string => `${s.shardsLying}/${SHARDS} shards lying, ${s.shardsUp} in orbit, beam `
  + `${s.beam.toFixed(3)}, the Wardens' top ${s.statuesTop.toFixed(1)} m, the towers' ${s.towersTop.toFixed(1)} m `
  + `(the water ${-DROP} m), fall ${s.fall.toFixed(2)}, seam ${s.seam.toFixed(2)}, the roof's cleft ${s.crack.toFixed(2)}`;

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

/** Down the sunken stair into the chamber, its door open and the chamber still asleep. */
async function intoChamber(lab: Lab): Promise<void> {
  G.profile.records.bestWave = TRIALS_WAVE;
  Object.assign(trialsOf(), { started: false, found: false, touched: false, done: false, key: false, open: false });
  acceptTrials();
  quest().setRuins('open');
  const crack = villageObject('crack');
  if (!crack) throw new Error('lab: chamberwake: the village has no stair');
  await stand(lab, crack.stand, CRACK.facing + Math.PI);
  await holdThroughDoor(lab, crack, [], null);
  await lab.until(() => G.arena.room === 'trials', DOOR_FRAMES, 'the stair never took him down');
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

/** Each trick asked for once the chamber's awake, and seen played. */
async function tricks(lab: Lab, lines: string[], problems: string[]): Promise<Pictured[]> {
  const shots: Pictured[] = [];
  for (const trick of ['spiral', 'greet', 'ring'] as const satisfies readonly Trick[]) {
    askTrick(trick);
    await lab.step(110);
    const now = trickNow;
    lines.push(`the stone asked for its ${trick}: ${now ? `${now.trick} at ${(now.share * 100).toFixed(0)}%` : 'none'}`);
    if (now?.trick !== trick) problems.push(`the stone asked for its ${trick} played ${now?.trick ?? 'nothing'}`);
    shots.push(await lab.screen(`chamberwake-trick-${trick}`, [`the stone's ${trick}`]));
    await lab.step(200);
  }
  return shots;
}

/** `lab chamberwake`: the chamber asleep, the beam on the song's hit, the cutscene's every shot, the chamber awake. */
export async function chamberWake(lab: Lab, options: ChamberWakeOptions): Promise<Report> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  await toVillage(lab);
  if (!G.arena.rooms?.trials) return { text: 'no stone chamber in this tree', problems: ['no trials room built'] };
  await intoChamber(lab);
  await lab.step(SETTLE);
  // --- asleep ---
  const isAwake = CHAMBER_WAKE.isAwake;
  if (options.canary === 'asleep') CHAMBER_WAKE.isAwake = () => true;
  await lab.step(SETTLE);
  const asleep = shownNow();
  CHAMBER_WAKE.isAwake = isAwake;
  lines.push(`asleep: ${said(asleep)}`);
  const woke = awakeIn(asleep);
  if (options.canary === 'asleep') {
    lines.push(`canary: the chamber drawn awake while asleep: ${woke.length ? `caught (${woke.join(', ')})` : 'missed'}`);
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
  const firstSaid = first === null ? 'never' : `at ${first.toFixed(4)} s, ${(off * 1000).toFixed(1)} ms from the hit`;
  lines.push(`the beam's first frame: ${firstSaid} (the song's hit ${SONG_HIT} s, one frame ${(FRAME * 1000).toFixed(1)} ms)`);
  if (options.canary === 'beam') {
    const caught = Math.abs(off) > FRAME;
    lines.push(`canary: the beam moved ${BEAM_SHIFT * 1000} ms off the hit: ${caught ? 'caught' : 'missed'}`);
    if (!caught) problems.push('canary: a beam off the song\'s hit went unseen');
    holdChamberWake(null);
    return { text: lines.join('\n'), problems, moments };
  }
  if (Math.abs(off) > FRAME) problems.push(`the beam strikes ${firstSaid}, past a frame`);
  // --- the shots, each at its middle ---
  lines.push('the shots:');
  SHOTS.forEach((shot, k) => {
    const end = shotEnd(k, false), long = end - shot.at;
    lines.push(`  ${k + 1}. ${shot.at.toFixed(1)}-${end.toFixed(1)} s (${long.toFixed(1)} s, ${shot.song}): ${shot.what}`);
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
    const pose = G.player.scenePose;
    const posed = pose ? `${pose.to} at ${pose.weight.toFixed(2)}` : 'none';
    const walking = G.player.sceneStep !== null;
    if (!walking && (!pose || pose.weight < 0.5)) problems.push(`shot ${k + 1}: the hero holds no pose (${posed})`);
    moments.push(await lab.screen(`chamberwake-shot-${String(k + 1).padStart(2, '0')}`,
      [`${mid.toFixed(1)} s: ${shot.what} (${shot.song}); pose ${walking ? 'walking' : posed}`]));
  }
  const settled = shownNow();
  lines.push(`at the song's end: ${said(settled)}`);
  holdChamberWake(null);
  await lab.step(SETTLE);
  await lab.reduceMotion(true);
  moments.push(...await stillCut(lab, lines, problems));
  if (G.player.scenePose) problems.push('the hero kept his pose after the cutscene');
  // --- for real: walked to the tunnel's mouth (by the game's own walk, as a click sends him), Space skips it ---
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
  await lab.press('Space');
  await lab.step(SETTLE);
  const skipped = !chamberWakingNow(), freed = !G.player.seized;
  lines.push(`Space: ${skipped ? 'skipped' : 'not skipped'}, the hero ${freed ? 'free' : 'held'}`);
  if (!skipped || !freed) problems.push('Space never skipped the waking or let him go');
  // --- alive ---
  await lab.step(SETTLE * 3);
  const alive = shownNow();
  lines.push(`alive: ${said(alive)}`);
  const sleeping = asleepIn(alive);
  if (sleeping.length) problems.push(`the woken chamber: ${sleeping.join(', ')}`);
  moments.push(...await pictured(lab, 'awake'));
  moments.push(...await tricks(lab, lines, problems));
  lines.push(`the waking: ${SHOTS.length} shots over ${CHAMBER_WAKING.for} s`);
  return { text: lines.join('\n'), problems, moments };
}
