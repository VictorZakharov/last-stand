// tools/lab `villagetour`: the village tour (src/game/tour.ts) as a player meets it: a string of short cut scenes. Its voice,
// cut into one clip a stop (the clips' order, each clip's length against its text, the cuts in near silence); its cuts
// (each begins as its words do, its camera drifts smoothly and slowly with no whip, clear of what stands in the village);
// its pictures (every cut's subject in the frame, nothing near black, the caption inside the window and clear of Skip);
// every cut into a room (the hero in that room, the camera inside it, the subject in frame, nothing near black); its life
// cycle (shown on a first visit once and never again unasked, Skip at any moment putting the camera, the sound and the
// panels back and the hero where he stood, a replay from the pause menu leaving nothing); and the programs compiled
// meanwhile (none). Pictured: a contact sheet, a cut a row, and a strip across the tour.
//
// `--canary` plants a fault in each of the checks that read a path or a timeline, and each must be caught: a key put
// a hundred metres off (a whip), a cut begun two seconds after its words, a boundary cut in speech, and a tour that stays
// outside.
import { windOn } from './crest';
import { WIND_WATCH } from '../../../src/ui/logoWind';
import { FetchLog, hrefOf } from './fetchLog';
import { forgetMusicBytes } from '../../../src/core/musicBytes';
import { checkJoins, cleanJoin } from '../../music/joins';
import { Ears } from './musicTap';
import { audioContext } from '../../../src/core/audio';
import { boxOf, realWait, seenOf, revealOf, type Lab, type Pictured, type Report } from './lab';
import { G } from '../../../src/state';
import { Vec3 } from './sceneApi.ts';
import { holdHour } from '../../../src/game/clock';
import { scholarTalk } from '../../../src/world/houses/library';
import { keeperTalk } from '../../../src/world/tavernKeeper';
import { readCookie, writeCookie } from '../../../src/core/cookies';
import { programsCompiledInGame } from '../../../src/core/shaders';
import { PIPELINES } from '../../../src/engine/pipelinesAside';
import { Path } from '../../../src/game/tourPath';
import { sceneBounds } from '../../../src/data/houses';
import { folkSeated } from '../../../src/game/rooms';
import { heroesStanding } from '../../../src/game/hall';
import { CLASS_IDS } from '../../../src/data/classes/index';
import { COTTAGES, yardToWorld } from '../../../src/data/village';
import { barRoot } from '../../../src/ui/bottomBar';
import { CLIPS, CUTS, TOUR, TOUR_LENGTH } from '../../../src/data/tour';
import { TOUR_SCRIPT } from '../../../src/data/tourScript';
import { isWarm } from '../../../src/game/warm';
import { cameraSettled, viewMode } from '../../../src/core/renderer';
import { grassFarSeen, setGrassFarSeen } from '../../../src/world/meadow';
import { checkPrompt, skipByHold } from './sceneHold';
import { tourHour, tourPrompt, tourGlides, buildCuts, captionAt, cutAt, skipTour, startTour, tourAdvance, tourAllowed, tourIfPending, tourOn,
  holdRoomsOut, tourChunks, tourVoiceGain, tourOnFirstVisit, tourPending, tourSeek, tourSeen, tourSkipped, tourSoundHeld, tourTime } from '../../../src/game/tour';
import { FLIGHT_LIMITS, flightProblems, readFlight, type FlightSample } from './tourFlight';
import voiceUrl from '../../../src/audio/tour/tour-voice.mp3?url';

export interface VillageTourOptions {
  film?: boolean;
  grass?: boolean;
  /** plant the faults the checks must catch */
  canary?: boolean;
  /** skip the pictures (the measures alone) */
  quick?: boolean;
}

interface Found { lines: string[]; problems: string[] }

/** the hour the tour is pictured at (noon: an hour of the village's own light is the player's) */
const HOUR = 15;
/** how a clip's pace may run (characters of its text a second): the take read about 13 */
const PACE = { least: 7, most: 19 };
/** how loud a cut may be (the peak of the samples within 3 ms of it), and how loud a gap's silence (dBFS) */
const CUT_PEAK = 0.01;
const GAP_RMS_DB = -45;
/** the camera's limits: its speed is `TOUR.fastest`; its acceleration (m/s^2), its look's turn (rad/s) and that turn's
 *  change (rad/s^2) */
const MOST_ACCEL = 14;
/** the nearest the camera may pass what stands in the village (m from its edge), and how far over its top it must be to
 *  pass it nearer */
const CLEARANCE = 1.0;
/** a cottage's roof as a circle (m, at size 1): the eaves' reach and the ridge's height */
const COTTAGE_ROOF_R = 4.2;
const COTTAGE_ROOF_H = 5.6;
const CLEAR_ABOVE = 0.8;
const MOST_TURN = 0.7;
const MOST_TURN_CHANGE = 5;
/** the path sampled this often (s) */
const SAMPLE = 1 / 30;
/** the longest a frame of the flight may take (ms of the browser's own clock): a cut into a room is made in one */
const FRAME_MOST_MS = 100;
/** how far a stop's subject may stand from the middle of the frame (a share of its half height, so a phone's narrow
 *  frame holds it too) */
const FRAMES_SUBJECT = 0.85;
/** a picture's mean light (0 to 255) under which it is near black, and the share of its pixels under 10 that is too many */
const DARK_MEAN = 28;
const BLACK_SHARE = 0.45;
/** a room is lit by its candles and fire: darker than the village by day */
const ROOM_DARK_MEAN = 20;
const ROOM_BLACK_SHARE = 0.6;
/** the hall of heroes is lit by its torches and its windows alone, darker than a house */
const HALL_DARK_MEAN = 10;
const HALL_BLACK_SHARE = 0.8;
/** the least time between two captions (s): none may flash faster than 1.5 times a second */
const CAPTION_EVERY = 0.7;
/** how long (frames) a key or a click takes to be read */
const READ_FRAMES = 3;
/** frames for the engine to draw a page the pause menu has just switched to */
const SETTLE = 12;

const loudness = (samples: Float32Array, from: number, to: number): number => {
  let sum = 0;
  for (let i = from; i < to; i++) sum += samples[i] * samples[i];
  return Math.sqrt(sum / Math.max(1, to - from));
};

const peak = (samples: Float32Array, from: number, to: number): number => {
  let most = 0;
  for (let i = Math.max(0, from); i < Math.min(samples.length, to); i++) most = Math.max(most, Math.abs(samples[i]));
  return most;
};

/** The voice file decoded, and each clip read: its place, its pace against its text, a click at either cut, and the
 *  silence after it. `shift` moves every cut by that many seconds (the canary's cut in speech). */
async function clipsRead(shift: number): Promise<Found> {
  const data = await (await fetch(voiceUrl)).arrayBuffer();
  const context = new OfflineAudioContext(1, 1, tourChunks.manifest.rate);
  const audio = await context.decodeAudioData(data);
  const samples = audio.getChannelData(0);
  const rate = audio.sampleRate;
  const lines: string[] = [];
  const problems: string[] = [];
  if (!shift && window.__labOpusRefused === undefined) {
    const chunks = await Promise.all(tourChunks.urls.map(async (url) => {
      const buffer = await context.decodeAudioData(await (await fetch(url)).arrayBuffer());
      return { channels: [buffer.getChannelData(0)], rate };
    }));
    const joins = checkJoins({ channels: [samples], rate }, tourChunks.manifest, chunks);
    const failed = joins.filter((join) => !cleanJoin(join));
    if (!joins.length || joins.length !== chunks.length - 1 || failed.length) {
      problems.push(`narrator: ${failed.length} bad joins of ${joins.length} for ${chunks.length} chunks`);
    }
    lines.push(`narrator: ${chunks.length} Opus chunks, ${joins.length} joins checked in the browser`);
  }
  if (CLIPS.length !== TOUR_SCRIPT.length) problems.push(`${CLIPS.length} clips, the script has ${TOUR_SCRIPT.length}`);
  CLIPS.forEach((clip, i) => {
    if (clip.id !== TOUR_SCRIPT[i].id) problems.push(`clip ${i + 1} is ${clip.id}, the script's is ${TOUR_SCRIPT[i].id}`);
    const pace = clip.text.length / clip.length;
    if (pace < PACE.least || pace > PACE.most) problems.push(`${clip.id}: ${pace.toFixed(1)} characters a second`);
    const from = Math.round((clip.start + shift) * rate);
    const to = Math.round((clip.start + clip.length + shift) * rate);
    const edge = Math.round(0.003 * rate);
    const startClick = peak(samples, from - edge, from + edge);
    const endClick = peak(samples, to - edge, to + edge);
    if (startClick > CUT_PEAK) problems.push(`${clip.id}: a click of ${startClick.toFixed(3)} at its start`);
    if (endClick > CUT_PEAK) problems.push(`${clip.id}: a click of ${endClick.toFixed(3)} at its end`);
    const gap = loudness(samples, to + Math.round(0.03 * rate), to + Math.round(0.12 * rate));
    const gapDb = 20 * Math.log10(Math.max(gap, 1e-9));
    if (i < CLIPS.length - 1 && gapDb > GAP_RMS_DB) problems.push(`${clip.id}: ${gapDb.toFixed(0)} dB of sound in the gap after it`);
    lines.push(`${clip.id.padEnd(9)} ${clip.start.toFixed(2).padStart(7)} s, ${clip.length.toFixed(2)} s, `
      + `${pace.toFixed(1)} chars/s, cuts ${startClick.toFixed(4)}/${endClick.toFixed(4)}`);
  });
  const last = CLIPS[CLIPS.length - 1];
  if (Math.abs(audio.duration - (last.start + last.length)) > 2.5) problems.push(`the file is ${audio.duration.toFixed(2)} s, its last clip ends at ${(last.start + last.length).toFixed(2)}`);
  lines.push(`the file: ${audio.duration.toFixed(2)} s, ${TOUR_LENGTH.toFixed(1)} s of tour`);
  return { lines, problems };
}

/** The camera's place at the time `t` of `path`, and the look direction there. */
function sampled(path: Path, t: number): { pos: Vec3; dir: Vec3 } {
  const p = path.at(t);
  const pos = new Vec3(p.pos[0], p.pos[1], p.pos[2]);
  const dir = new Vec3(p.look[0] - p.pos[0], p.look[1] - p.pos[1], p.look[2] - p.pos[2]).normalize();
  return { pos, dir };
}

/** The cottages' roofs and the world's tall things: what a camera drifting out of doors must keep clear of. */
function roofsOf(): { x: number; z: number; r: number; h: number }[] {
  // (a cottage's roof, its eaves and ridge, as one circle: the houses' walls are no obstacle of the world's)
  return COTTAGES.filter((c) => !c.wingOf).map((c) => ({ x: c.x, z: c.z, r: COTTAGE_ROOF_R * c.size, h: COTTAGE_ROOF_H * c.size }));
}

/** How near each cut's camera out of doors passes what stands in the village: the horizontal gap from the camera to the
 *  edge of any obstacle (a lamp post, a house's circles) it is not clear above, at every 1/30 s of the cut. Under
 *  `CLEARANCE` it feels like grazing it. */
function clearance(): Found {
  const problems: string[] = [];
  const worst = new Map<string, { gap: number; t: number; at: string }>();
  for (const run of buildCuts()) {
    if (run.room) continue;
    for (let t = run.path.start; t <= run.path.end; t += SAMPLE) {
      const at = sampled(run.path, t).pos;
      for (const o of [...G.arena.obstacles, ...roofsOf()]) {
        if (at.y > o.h + CLEAR_ABOVE) continue;
        const gap = Math.hypot(at.x - o.x, at.z - o.z) - o.r;
        const key = `(${o.x.toFixed(1)}, ${o.z.toFixed(1)}) r${o.r.toFixed(1)} h${o.h.toFixed(1)}`;
        const was = worst.get(key);
        if (gap < CLEARANCE && (!was || gap < was.gap)) worst.set(key, { gap, t, at: `camera (${at.x.toFixed(1)}, ${at.y.toFixed(1)}, ${at.z.toFixed(1)})` });
      }
    }
  }
  const lines = [...worst.entries()].sort((a, b) => a[1].gap - b[1].gap).map(([key, w]) =>
    `near ${key}: ${w.gap.toFixed(2)} m at ${w.t.toFixed(1)} s, ${w.at}`);
  for (const line of lines) problems.push(line);
  return { lines: [lines.length ? 'clearance: ' + lines.length + ' things passed under ' + CLEARANCE + ' m' : 'clearance: nothing passed within ' + CLEARANCE + ' m'], problems };
}

/** Each cut's path read at 30 a second: its fastest speed, its sharpest acceleration, how fast its look turns and how fast
 *  that changes. `plant` is a key put a hundred metres off in the middle cut (the canary's whip). */
function smooth(plant: boolean): Found {
  const runs = buildCuts();
  if (plant) {
    const run = runs[Math.floor(runs.length / 2)];
    const keys = run.keys.map((k, i) => (i ? { ...k, pos: [k.pos[0] + 100, k.pos[1], k.pos[2]] as [number, number, number] } : k));
    runs[Math.floor(runs.length / 2)] = { ...run, keys, path: new Path(keys) };
  }
  let fastest = 0, accel = 0, turn = 0, change = 0;
  let worst = '';
  for (const run of runs) {
    let before: { pos: Vec3; dir: Vec3 } | null = null;
    let speedBefore = 0, turnBefore = 0;
    for (let t = run.path.start; t <= run.path.end; t += SAMPLE) {
      const now = sampled(run.path, t);
      if (before) {
        const speed = now.pos.distanceTo(before.pos) / SAMPLE;
        const spin = Math.acos(Math.min(1, Math.max(-1, now.dir.dot(before.dir)))) / SAMPLE;
        if (speed > fastest) worst = `${run.id} at ${t.toFixed(1)} s`;
        fastest = Math.max(fastest, speed);
        turn = Math.max(turn, spin);
        if (t > run.path.start + 2 * SAMPLE) {
          accel = Math.max(accel, Math.abs(speed - speedBefore) / SAMPLE);
          change = Math.max(change, Math.abs(spin - turnBefore) / SAMPLE);
        }
        speedBefore = speed;
        turnBefore = spin;
      }
      before = now;
    }
  }
  const problems: string[] = [];
  if (fastest > TOUR.fastest) problems.push(`a camera drifts ${fastest.toFixed(1)} m/s (most ${TOUR.fastest}, at ${worst})`);
  if (accel > MOST_ACCEL) problems.push(`a camera's speed changes ${accel.toFixed(1)} m/s^2 (most ${MOST_ACCEL})`);
  if (turn > MOST_TURN) problems.push(`a look turns ${turn.toFixed(2)} rad/s (most ${MOST_TURN})`);
  if (change > MOST_TURN_CHANGE) problems.push(`a look's turn changes ${change.toFixed(2)} rad/s^2 (most ${MOST_TURN_CHANGE})`);
  return { lines: [`${runs.length} cuts, fastest ${fastest.toFixed(1)} m/s, speed changes up to ${accel.toFixed(1)} m/s^2, look turns up to `
    + `${turn.toFixed(2)} rad/s (changing ${change.toFixed(2)} rad/s^2)`], problems };
}

/** Each cut begins as its words do: the cut the tour is in at its time is that cut, and its camera stands at its first view
 *  (the cut's time `late` s before: the canary's clip behind its camera). */
function arrivals(late: number): Found {
  const runs = buildCuts();
  const lines: string[] = [];
  const problems: string[] = [];
  if (runs.length !== CUTS.length) problems.push(`${runs.length} cuts run, ${CUTS.length} are written`);
  for (let i = 0; i < runs.length; i++) {
    const run = runs[i];
    const clip = CLIPS.find((c) => c.id === run.id)!;
    if (run.from < clip.start - TOUR.lead - 1e-6 || run.from > clip.start + clip.length) problems.push(`cut ${i + 1} (${run.id}) begins outside its clip`);
    if (i && run.from - runs[i - 1].from < 1.2) problems.push(`cut ${i + 1} (${run.id}) follows the last after ${(run.from - runs[i - 1].from).toFixed(2)} s: too brief to read`);
    const first = runs.reduce<typeof run | null>((found, r) => (r.from <= run.from - late ? r : found), null);
    if (first !== run && late > 0) problems.push(`${run.id} cut ${i + 1}: the camera is still on the cut before ${late} s after its words begin`);
    lines.push(`${run.id.padEnd(9)} ${run.from.toFixed(2)}-${run.to.toFixed(2)} s${run.room ? ' in the ' + run.room : ''}`);
  }
  return { lines: [lines.join('; ')], problems };
}

/** Each line is said over its own place: the cut a clip belongs to holds the screen until `TOUR.lineClear` after its last word
 *  (the sound leaves the device later than the element's clock says: `late` more, the canary's), so the cut to the next place
 *  never falls on a word, and the camera stands at that clip's own place through all of it. */
function cues(late: number): Found {
  const runs = buildCuts();
  const problems: string[] = [];
  const rows: string[] = [];
  CLIPS.forEach((clip, i) => {
    const end = clip.start + clip.length;
    const next = runs.find((r) => r.from >= end - 1e-6 && r.id !== clip.id);
    const own = runs.filter((r) => r.id === clip.id);
    const clear = (next?.from ?? Infinity) - end;
    const last = own[own.length - 1];
    if (!last || last.to < end - 0.05) problems.push(`${clip.id}: its cut ends ${last ? last.to.toFixed(2) : '-'} s, before its last word at ${end.toFixed(2)} s`);
    if (clear < TOUR.lineClear + late) problems.push(`${clip.id}: the camera cuts away ${clear.toFixed(2)} s after its last word (the sound needs ${(TOUR.lineClear + late).toFixed(2)} s)`);
    rows.push(`${clip.id} ${clip.start.toFixed(1)}-${end.toFixed(1)} s, camera there ${own[0]?.from.toFixed(1)}-${last?.to.toFixed(1)} s, cut ${clear.toFixed(2)} s after`);
  });
  return { lines: ['cues: ' + rows.join('; ')], problems };
}

/** Check the recording independently of its manifest. The old boundary put "and the Mage" in the next clip,
 *  and a check based on that boundary alone passed even while the picture showed a cottage. */
function spokenShots(): Found {
  const problems: string[] = [];
  const shots = [
    [1, 'open', 'Wardenhollow'], [3.2, 'open', 'peaceful'], [4.9, 'open', 'most part'],
    [7, 'home', 'your home'], [9.3, 'home', 'stash', 'home'], [10.8, 'home', 'decorate', 'home'],
    [14, 'hall', 'hall of heroes'], [15.6, 'hall', 'choose', 'row'], [16.9, 'hall', 'Warrior', 'row'],
    [17.9, 'hall', 'Archer', 'row'], [19, 'hall', 'Mage', 'row'], [19.98, 'hall', 'Mage', 'row'],
    [21.4, 'villagers', 'Explore'], [22.7, 'villagers', 'villagers', 'library'],
    [24.1, 'villagers', 'talk', 'tavern'], [25.8, 'villagers', 'help', 'merchant'],
    [28.7, 'campfire', 'campfire'], [31, 'yard', 'training yard'], [33.8, 'close', 'last stand'],
  ] as const;
  const runs = buildCuts();
  for (const [time, id, words, room] of shots) {
    const cut = runs.find((run) => run.from <= time && time < run.to);
    const subject = cut?.stand ? 'row' : cut?.room;
    if (cut?.id !== id || subject !== room || !captionAt(time).text.includes(words)) {
      problems.push(`${time}s: expected "${words}" over ${room ?? id}, got ${subject ?? cut?.id}`);
    }
  }
  return { lines: [`${shots.length} spoken cues checked against the recording`], problems };
}

function checkRow(lab: Lab, problems: string[]): void {
  for (const id of CLASS_IDS) {
    const hero = heroesStanding().find((p) => p.cls.id === id);
    if (!hero || !hero.obj.visible || hero.obj.parent !== G.scene) {
      problems.push(`hall: ${id} missing at ${tourTime().toFixed(2)} s`);
      continue;
    }
    const { x, y, z } = hero.obj.position;
    for (const height of [0, hero.model.height]) {
      const point = onScreen(lab, x, y + height, z);
      if (!point || Math.abs(point.x) > 0.9 || Math.abs(point.y) > 0.8) {
        problems.push(`hall: ${id} out of frame at ${tourTime().toFixed(2)} s`);
      }
    }
  }
}

/** The tour begun through the eyes (V pressed till the view is first person): the hero's own model is hidden at every cut,
 *  the hall shows its own copy, and the view is first person again, the hero shown, once it ends. */
async function throughTheEyes(lab: Lab): Promise<Found> {
  const problems: string[] = [];
  for (let press = 0; press < 6 && viewMode() !== 'first'; press++) {
    await lab.step(1, () => ({ keys: ['v'] }));
    await lab.step(40);
  }
  if (viewMode() !== 'first') return { lines: [], problems: ['through the eyes: the view would not turn first person'] };
  const shownBefore = G.player.obj.visible;
  if (!startTour({ silent: true, manual: true })) return { lines: [], problems: ['through the eyes: the tour would not begin'] };
  for (const run of buildCuts()) {
    if (run.room) continue;
    await at(lab, run.from + 0.6);
    if (run.stand) checkRow(lab, problems);
    if (G.player.obj.visible) problems.push(`through the eyes, ${run.id} at ${run.from.toFixed(1)} s: the hero is ${G.player.obj.visible ? 'shown' : 'hidden'}`);
  }
  skipTour();
  await lab.step(READ_FRAMES);
  if (viewMode() !== 'first') problems.push(`through the eyes: the view is ${viewMode()} after the tour`);
  if (G.player.obj.visible !== shownBefore) problems.push('through the eyes: the hero is not as he was after the tour');
  // (put back top down, as the run's set-up has it)
  for (let press = 0; press < 6 && viewMode() !== 'top'; press++) {
    await lab.step(1, () => ({ keys: ['v'] }));
    await lab.step(40);
  }
  return { lines: ['through the eyes: the hero hidden, every class on the dais, and as he was after'], problems };
}

/** The captions: none changes faster than `CAPTION_EVERY`, each of a clip's sentences shows, and the words said are
 *  the script's. */
function captions(): Found {
  const problems: string[] = [];
  let last = '', lastAt = -10, changes = 0, soonest = 99;
  for (let t = 0; t < TOUR_LENGTH + TOUR.endHold; t += 0.05) {
    const text = captionAt(t).text;
    if (text !== last) {
      if (last && text) soonest = Math.min(soonest, t - lastAt);
      last = text;
      lastAt = t;
      changes++;
    }
  }
  if (soonest < CAPTION_EVERY) problems.push(`two captions ${soonest.toFixed(2)} s apart (a flash faster than 1.5 a second)`);
  for (const clip of CLIPS) {
    const said = new Set<string>();
    for (let t = clip.start; t < clip.start + clip.length; t += 0.05) said.add(captionAt(t).text);
    if ([...said].join(' ') !== clip.text) problems.push(`${clip.id}: its captions read "${[...said].join(' ')}"`);
  }
  return { lines: [`captions: ${changes} changes, the nearest ${soonest.toFixed(2)} s apart`], problems };
}

/** A picture's mean light (0 to 255) and the share of its pixels under 10. */
async function lightOf(png: string): Promise<{ mean: number; black: number }> {
  const image = await createImageBitmap(await (await fetch(png)).blob());
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = Math.round((160 * image.height) / image.width);
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
  let sum = 0, black = 0;
  for (let i = 0; i < data.length; i += 4) {
    const light = (data[i] + data[i + 1] + data[i + 2]) / 3;
    sum += light;
    if (light < 10) black++;
  }
  return { mean: sum / (data.length / 4), black: black / (data.length / 4) };
}

/** Where `point` falls on the screen now, as shares of the frame's half sizes from its middle (null: behind it). */
function onScreen(lab: Lab, x: number, y: number, z: number): { x: number; y: number } | null {
  const camera = G.camera;
  camera.updateMatrixWorld();
  const p = new Vec3(x, y, z).applyMatrix4(camera.matrixWorldInverse);
  if (p.z >= 0) return null;
  const clip = p.applyMatrix4(camera.projectionMatrix);
  void lab;
  return { x: clip.x, y: clip.y };
}

/** Frames let go with the tour at `t`. */
async function at(lab: Lab, t: number): Promise<void> {
  tourSeek(t);
  await lab.step(READ_FRAMES);
}

/** The cuts pictured (a tour begun): each at the end of its drift (its second view), its subject in the frame, nothing near
 *  black out of doors; the rooms' are read apart (`insideRooms`). */
async function pictures(lab: Lab, quick: boolean): Promise<Found & { moments: Pictured[] }> {
  const problems: string[] = [];
  const lines: string[] = [];
  const moments: Pictured[] = [];
  const runs = buildCuts();
  for (let i = 0; i < runs.length; i++) {
    const run = runs[i];
    if (run.room) continue;
    const t = Math.min(run.keys[run.keys.length - 1].t, run.to - 0.1);
    await at(lab, t);
    const key = run.keys[run.keys.length - 1];
    const live = run.id === 'close' ? [G.player.pos.x, G.player.pos.y + 1.4, G.player.pos.z] : key.look;
    const seen = onScreen(lab, live[0], live[1], live[2]);
    const name = `${String(i + 1).padStart(2, '0')}-${run.id}`;
    if (!seen || Math.abs(seen.x) > FRAMES_SUBJECT || Math.abs(seen.y) > FRAMES_SUBJECT) {
      problems.push(`${name}: no subject in frame (${seen ? `at (${seen.x.toFixed(2)}, ${seen.y.toFixed(2)})` : 'behind the camera'})`);
    }
    if (quick) continue;
    const moment = await lab.screen(`cut-${name}`, [`${name} at ${tourTime().toFixed(1)} s: "${captionAt(tourTime()).text}"`]);
    const light = await lightOf(moment.tiles[0].png);
    // (the hall's inside is lit by its torches alone, as a room is)
    if (light.mean < (run.stand ? HALL_DARK_MEAN : DARK_MEAN) || light.black > (run.stand ? HALL_BLACK_SHARE : BLACK_SHARE)) {
      problems.push(`${name}: near black (mean ${light.mean.toFixed(0)}, ${(light.black * 100).toFixed(0)}% under 10)`);
    }
    lines.push(`${name.padEnd(14)} subject at ${seen ? `(${seen.x.toFixed(2)}, ${seen.y.toFixed(2)})` : 'behind'}, light ${light.mean.toFixed(0)}`);
    moments.push(moment);
    // (the same frame with the grass kept as the level keeps it: what the flight showed before the tour lifted it)
    setGrassFarSeen(false);
    moments.push(await lab.screen(`saving-${name}`, [`${name}: the level\'s own grass reach, as it was`]));
    setGrassFarSeen(true);
  }
  if (!quick) {
    const shop = runs.find((run) => run.room === 'merchant')!;
    await at(lab, shop.from);
    const shopCut = await lab.screen('shop-cut', ['Direct cut to Odo']);
    const dim = await lightOf(shopCut.tiles[0].png);
    if (dim.mean < ROOM_DARK_MEAN || dim.black > ROOM_BLACK_SHARE) problems.push(`Odo's cut is dark (mean ${dim.mean.toFixed(1)})`);
    moments.push(shopCut);
    // The take says "and the Mage" from 18.99 to 19.98 s.
    const hall = CLIPS.find((c) => c.id === 'hall')!;
    await at(lab, hall.start + 0.5);
    const end = hall.start + hall.length;
    for (const [name, t] of [['mage-said', 19.5], ['mage-end', end], ['mage-after', end + TOUR.lineClear]] as const) {
      await at(lab, t);
      checkRow(lab, problems);
      const room = G.arena.room ?? 'none';
      const moment = await lab.screen(name, [`${name} at ${t.toFixed(2)} s (cut ${cutAt(t)?.id}, room ${room}, hero shown ${G.player.obj.visible}): "${captionAt(t).text}"`]);
      if (cutAt(t)?.id !== 'hall') problems.push(`${name}: the camera is on the ${cutAt(t)?.id} cut, not the hall's`);
      moments.push(moment);
    }
  }
  return { lines, problems, moments };
}

/** Each cut into a room (a tour begun): the hero is in that room at both ends of it and out of it after, the camera inside
 *  the room's floor and its ceiling (the walls it would stand outside are cut away), the subject its key looks at in the
 *  frame, nothing near black. */
async function insideRooms(lab: Lab, quick: boolean): Promise<Found & { moments: Pictured[] }> {
  const problems: string[] = [];
  const lines: string[] = [];
  const moments: Pictured[] = [];
  const roomCuts = buildCuts().filter((run) => run.room);
  for (const scene of roomCuts) {
    const bounds = sceneBounds(scene.room!);
    const order = roomCuts.indexOf(scene) + 1;
    for (const [name, t, key] of [['start', scene.from + 0.45, scene.keys[0]], ['end', scene.to - 0.1, scene.keys[scene.keys.length - 1]]] as const) {
      await at(lab, t);
      await lab.step(40);
      const where = `${order}. ${scene.id} (${scene.room}) ${name}`;
      if (G.arena.room !== scene.room) {
        problems.push(`${where}: not in the ${scene.room} room (in ${G.arena.room ?? 'the village'})`);
        continue;
      }
      const eye = G.camera.position;
      const out = Math.max(bounds.x0 - eye.x, eye.x - bounds.x1, eye.y - bounds.high, 0, bounds.z0 - eye.z, eye.z - bounds.z1);
      if (out > 0) problems.push(`${where}: the camera stands ${out.toFixed(2)} m outside the room`);
      const seen = onScreen(lab, key.look[0], key.look[1], key.look[2]);
      if (!seen || Math.abs(seen.x) > FRAMES_SUBJECT || Math.abs(seen.y) > FRAMES_SUBJECT) {
        problems.push(`${where}: its subject is not in the frame`);
      }
      if (quick) continue;
      const moment = await lab.screen(`inside-${String(order).padStart(2, '0')}-${scene.room}-${name}`, [`inside ${scene.room} at ${t.toFixed(1)} s`]);
      const light = await lightOf(moment.tiles[0].png);
      if (light.mean < ROOM_DARK_MEAN || light.black > ROOM_BLACK_SHARE) problems.push(`${where}: near black (mean ${light.mean.toFixed(0)})`);
      lines.push(`inside ${scene.room} ${name}: light ${light.mean.toFixed(0)}, subject at (${seen ? seen.x.toFixed(2) + ', ' + seen.y.toFixed(2) : 'behind'})`);
      moments.push(moment);
    }
    // (out of the room after its cut, where the next cut is not in a room itself)
    await at(lab, scene.to + 0.4);
    await lab.step(40);
    if (!cutAt(scene.to + 0.4)?.room && G.arena.room) problems.push(`${order}. ${scene.id}: still in the ${G.arena.room} room after its cut`);
  }
  return { lines, problems, moments };
}

/** The caption inside the window and clear of Skip, on this screen. */
async function fits(lab: Lab): Promise<Found> {
  const problems: string[] = [];
  const longest = CLIPS.flatMap((c) => c.text.split(/(?<=[.!?])\s+/).map((s) => ({ s, c }))).sort((a, b) => b.s.length - a.s.length)[0];
  await at(lab, longest.c.start + longest.c.length * 0.1);
  await lab.step(READ_FRAMES);
  const caption = document.querySelector<HTMLElement>('#tour .tour-caption')!;
  const a = boxOf(caption);
  checkPrompt(tourPrompt(), a, problems);
  if (!a.width || a.x < 0 || a.y < 0 || a.right > innerWidth + 0.5 || a.bottom > innerHeight + 0.5)
    problems.push('The caption is missing or outside the window');
  return { lines: [`at ${innerWidth}x${innerHeight}: caption ${a.width.toFixed(0)}x${a.height.toFixed(0)} beside Skip`], problems };
}

/** The tour played on the fixed clock a frame at a time (30 a second), the camera read at every one: from the game's own view
 *  before it begins, through every cut and the title's hold, to the game's view after it ends. Held to `FLIGHT_LIMITS` for
 *  each shot, including its first and last frames. `plant` turns the view 25 degrees for one frame in the middle (the canary's snap). */
async function flight(lab: Lab, plant: false | 'snap' | 'hitch' | 'seen'): Promise<Found & { moments: Pictured[] }> {
  const samples: FlightSample[] = [];
  const moments: Pictured[] = [];
  // A warm room flag alone need not mean the room's characters are built.
  const cold = !isWarm('rooms') || !isWarm('heroes') || CUTS.some((cut) => cut.room && !folkSeated(cut.room));
  const framesMs = new Map<string, number>();
  const slowAt = new Map<string, string>();
  let lastWords = '';
  const captionFrames: number[] = [];
  const otherFrames: number[] = [];
  const allFrames: number[] = [];
  const heroSeen: string[] = [];
  const heroWasShown = G.player.obj.visible;
  const stopOf = (t: number): string => cutAt(t)?.id ?? 'the title';
  const coldProblems: string[] = [];
  const entered = new Set<string>();
  let morning = false, evening = false;
  const dir = new Vec3();
  const take = (t: number, stop: string): FlightSample => {
    G.camera.updateMatrixWorld();
    G.camera.getWorldDirection(dir);
    const sample: FlightSample = { t, pos: [G.camera.position.x, G.camera.position.y, G.camera.position.z],
      dir: [dir.x, dir.y, dir.z], fov: G.camera.fov, stop,
      cut: t > 0 && (cutAt(t)?.from ?? 0) > (samples.at(-1)?.t ?? 0) };
    samples.push(sample);
    return sample;
  };
  // (the camera at rest first, as the tour waits for it: from a view still easing in, it would end somewhere else)
  for (let i = 0; i < 600 && !cameraSettled(); i++) { await lab.step(1); if (cold) await window.__labClock.realFrame(); }
  await lab.step(READ_FRAMES);
  take(-SAMPLE, 'in');
  if (!startTour({ silent: true, manual: true })) return { lines: [], problems: ['the tour would not begin for the flight'], moments };
  // (cold, the tour readies its rooms and heroes under the loading bar and begins once they are: its frames are counted apart)
  let readying = 0;
  const readyFrom = window.__labClock.realNow();
  for (let i = 0; i < 6000 && !tourOn(); i++) {
    const began = window.__labClock.realNow();
    await lab.step(1);
    await window.__labClock.realFrame();
    readying = Math.max(readying, window.__labClock.realNow() - began);
    // (the view the tour begins from is the last one before it: the game's camera moves a little while the bar is up)
    if (!tourOn()) { samples.length = 0; take(-SAMPLE, 'in'); }
  }
  if (!tourOn()) return { lines: [], problems: ['the tour never began after readying'], moments };
  const readyMs = window.__labClock.realNow() - readyFrom;
  // The manual clock starts after presentation just as playback does. Keep the first draw timed separately.
  const opening = window.__labClock.realNow();
  await lab.step(1);
  if (cold) await window.__labClock.realFrame();
  const openingMs = window.__labClock.realNow() - opening;
  if (tourTime() !== 0) coldProblems.push('The tour moved before presenting its opening view');
  take(0, 'in');
  const runs = buildCuts();
  const label = (t: number): string => {
    const run = cutAt(t);
    const glides = tourGlides();
    if (t < glides.in) return 'glide-in';
    if (t > TOUR_LENGTH + TOUR.endHold - glides.out) return 'glide-out';
    return run ? String(runs.findIndex((r) => r.from === run.from) + 1).padStart(2, '0') + '-' + run.id + (run.room ? '/' + run.room : '') : 'in';
  };
  const middle = Math.floor(TOUR_LENGTH / 2);
  const roomCuts = runs.filter((r) => r.room);
  const pictured = new Set<string>();
  let steps = 0;
  let before = window.__labClock.realNow();
  while (tourOn() && steps++ < 4000) {
    tourAdvance(SAMPLE);
    await lab.step(1);
    if (cold) await window.__labClock.realFrame();
    if (!tourOn()) break;
    const t = tourTime();
    const here = cutAt(t);
    if (here?.id === 'open' && G.arena.village.night < 0.05) morning = true;
    if (here?.id === 'campfire' && G.arena.village.night > 0.9 && G.arena.village.lanterns.length) evening = true;
    // The canary puts the player's live body in the shot.
    if (plant === 'seen') G.player.show(true);
    if (G.player.obj.visible) heroSeen.push(`${stopOf(t)} at ${t.toFixed(1)} s`);
    // (the hitch canary: a task of 150 ms in the first room cut's frames)
    if (plant === 'hitch' && roomCuts[0] && here?.from === roomCuts[0].from && t > roomCuts[0].from + 1) {
      plant = false;
      const until = window.__labClock.realNow() + 150;
      while (window.__labClock.realNow() < until) { /* a long task */ }
    }
    const now = window.__labClock.realNow();
    const stop = label(t);
    // (the frames a caption changed in, against the rest: a new line's text is laid out and drawn in its frame)
    const words = captionAt(t).text;
    const changed = words !== lastWords;
    lastWords = words;
    if (changed) captionFrames.push(now - before); else otherFrames.push(now - before);
    if (now - before > (framesMs.get(stop) ?? 0)) slowAt.set(stop, `at ${t.toFixed(2)} s, room ${G.arena.room ?? 'none'}`);
    framesMs.set(stop, Math.max(framesMs.get(stop) ?? 0, now - before));
    allFrames.push(now - before);

    before = now;
    if (G.arena.room) entered.add(G.arena.room);
    // The first clear frame, before a late furnishing could slip in.
    if (plant === false && here?.room && !pictured.has(here.room)) {
      pictured.add(here.room);
      if (here.room === 'library' && !scholarTalk.talking) coldProblems.push('Hollis did not look up');
      if (here.room === 'tavern' && !keeperTalk.talking) coldProblems.push('Bertram was not called to the bar');
      const moment = await lab.screen(`cold-${here.room}-${here.id}`, [`${here.id} in the ${here.room}, cold, at ${t.toFixed(1)} s (in the room: ${G.arena.room === here.room})`]);
      moments.push(moment);
      if (G.arena.room !== here.room) coldProblems.push(`${here.room} missing on the first frame of its cut`);
      else {
        const light = await lightOf(moment.tiles[0].png);
        if (light.mean < ROOM_DARK_MEAN || light.black > ROOM_BLACK_SHARE) coldProblems.push(`the ${here.room} cut shows a near black frame (mean ${light.mean.toFixed(0)})`);
      }
      before = window.__labClock.realNow();
    }
    if (here?.stand && !pictured.has('hall')) {
      pictured.add('hall');
      checkRow(lab, coldProblems);
    }
    const sample = take(t, stop);
    if (plant === 'snap' && Math.abs(t - middle) < SAMPLE / 2) {
      const turn = 25 * Math.PI / 180;
      sample.dir = [sample.dir[0] * Math.cos(turn) + sample.dir[2] * Math.sin(turn), sample.dir[1], sample.dir[2] * Math.cos(turn) - sample.dir[0] * Math.sin(turn)];
    }
  }
  for (let i = 0; i < 6; i++) { await lab.step(1); take(TOUR_LENGTH + TOUR.endHold + i * SAMPLE, 'out'); }
  const readings = readFlight(samples, SAMPLE);
  const lines = [`booted ${cold ? 'cold, readied in ' + readyMs.toFixed(0) + ' ms of frames at most ' + readying.toFixed(0) + ' ms under the bar' : 'warm'}: rooms entered ${[...entered].join(', ') || 'none'} of ${roomCuts.map((r) => r.room).join(', ')}`,
    `opening frame before narration: ${openingMs.toFixed(0)} ms`,
    `frames a caption changed in: ${captionFrames.length}, ${Math.max(0, ...captionFrames).toFixed(0)} ms at most (the others ${Math.max(0, ...otherFrames).toFixed(0)}, the usual ${median(otherFrames).toFixed(0)})`,
    'frames (worst of each cut, ms): ' + [...framesMs].sort().map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', '),
    'flight (worst per cut: view turn deg/s, its change deg/s^2, jerk deg/s^3, camera m/s, lens deg/s; limits '
    + Object.values(FLIGHT_LIMITS).join('/') + ')'];
  for (const [stop, r] of [...readings].sort((a, b) => a[0].localeCompare(b[0]))) {
    lines.push(`  ${stop.padEnd(16)} ${r.turn.toFixed(1).padStart(6)} ${r.accel.toFixed(0).padStart(6)} ${r.jerk.toFixed(0).padStart(7)} ${r.speed.toFixed(2).padStart(6)} ${r.lens.toFixed(1).padStart(6)}`);
  }
  const problems = flightProblems(readings).concat(coldProblems);
  if (!morning || !evening || tourHour(HOUR) !== HOUR) problems.push('Missing daylight, evening lanterns or clock restoration');
  if (scholarTalk.talking || keeperTalk.talking) problems.push('A greeting outlived the tour');
  if (grassFarSeen()) problems.push('the grass saving was left lifted after the tour ended');
  if (heroSeen.length) problems.push(`the hero's own model was shown at ${heroSeen.length} frames (${heroSeen[0]})`);
  if (!G.player.obj.visible && heroWasShown) problems.push('the hero was not shown again after the tour');
  // (a PC loaded by others slows every frame alike: a hitch is a frame over the limit and well over the run's usual)
  const usual = [...allFrames].sort((a, b) => a - b)[Math.floor(allFrames.length / 2)] ?? 0;
  const slowest = Math.max(FRAME_MOST_MS, usual * 4);
  for (const [stop, ms] of framesMs) if (ms > slowest) problems.push(`${stop}: a frame of ${ms.toFixed(0)} ms ${slowAt.get(stop)} (most ${slowest.toFixed(0)}, the usual ${usual.toFixed(0)})`);
  for (const run of roomCuts) if (!entered.has(run.room!)) problems.push(`the ${run.room} cut never showed its room`);
  return { lines, problems, moments };
}

/** The game as it is before and after a tour: what a tour must leave alone. */
function snapshot(): { hero: Vec3; camera: Vec3; menu: boolean } {
  return { hero: G.player.pos.clone(), camera: G.camera.position.clone(), menu: G.menuOpen };
}

/** Suspend the audio clock as on a fresh visit. Listen after Start and measure what a short visit fetches. */
async function narration(lab: Lab, moments: Pictured[], quick: boolean): Promise<Found> {
  const problems: string[] = [];
  const ctx = audioContext();
  if (!ctx) return { lines: [], problems: ['no live audio context for the narrator'] };
  await ctx.suspend();
  forgetMusicBytes();
  const log = new FetchLog((url) => url.includes('tour-voice'));
  const fallback = window.__labOpusRefused !== undefined;
  const lines: string[] = [];
  const ears = new Ears();
  let level = -200;
  try {
    if (!startTour()) return { lines: [], problems: ['the narrated tour would not begin'] };
    ears.follow([{ id: 'voice', output: tourVoiceGain() }]);
    await lab.step(5);
    await realWait(0);
    await lab.step(READ_FRAMES);
    const button = document.querySelector('#tour .tour-play')!;
    if (!quick) moments.push(await lab.screen('narration', ['With autoplay blocked']));
    if (tourTime() !== 0 || !seenOf(button) || seenOf(document.querySelector('#tour .tour-caption')!)) {
      problems.push('blocked narration did not hold the opening with just Start and Skip');
    }
    if (seenOf(button)) {
      const hit = boxOf(button);
      await lab.tap({ x: hit.x + hit.width / 2, y: hit.y + hit.height / 2 });
    }
    for (let i = 0; i < 80 && (level < -60 || tourTime() < 0.1); i++) {
      await realWait(40);
      await lab.step(2);
      level = Math.max(level, ears.levels().get('voice') ?? -200);
    }
    if (level < -60 || tourTime() < 0.1 || seenOf(button)) problems.push('Start did not play the narrator and release the camera');
    const opening = fallback ? [voiceUrl] : tourChunks.urls.slice(0, 3);
    if (log.bytes.size !== opening.length || opening.some((url) => !log.bytes.has(hrefOf(url)))) {
      problems.push('unexpected opening narration downloads: ' + [...log.bytes.keys()].join(', '));
    }
    lines.push(`narrator after blocked autoplay: ${level.toFixed(1)} dB RMS, ${log.total()} bytes (${log.bytes.size} files)`);
    skipTour();
    await lab.step(READ_FRAMES);
    // Jump directly into the last phrase. Only its chunk is needed, and the title must outlast the recording.
    if (!startTour({ at: TOUR_LENGTH - 1.5 })) problems.push('could not replay the last phrase');
    else {
      ears.follow([{ id: 'end', output: tourVoiceGain() }]);
      let last = -200;
      for (let i = 0; i < 100 && tourTime() < TOUR_LENGTH + 0.9; i++) {
        await realWait(40);
        await lab.step(3);
        last = Math.max(last, ears.levels().get('end') ?? -200);
      }
      if (last < -60 || tourTime() < TOUR_LENGTH + 0.9) problems.push('last phrase or title missing on replay');
      if (!fallback && !log.bytes.has(hrefOf(tourChunks.urls.at(-1)!))) problems.push('last voice chunk never fetched');
      if (log.counts.size !== opening.length + (fallback ? 0 : 1) || [...log.counts.values()].some((n) => n !== 1)) {
        problems.push('replaying the last phrase fetched extra narration');
      }
    }
  } finally {
    log.remove();
    await ctx.resume();
    ears.remove();
    skipTour();
    await lab.step(READ_FRAMES);
  }
  return { lines, problems };
}

/** The tour ended (skipped at `when`): the hero where he stood, the camera back where the game puts it, the page's
 *  panels back, the sound let go. */
async function skipAt(lab: Lab, when: number, first: boolean, leaveGrass = false): Promise<Found> {
  const before = snapshot();
  const problems: string[] = [];
  // Seek the tour clock directly. Stepping the game for a minute doesn't advance the browser's audio clock.
  if (!startTour({ manual: true, first, at: when })) return { lines: [], problems: [`skip at ${when}: the tour wouldn't begin`] };
  await lab.step(READ_FRAMES);
  if (!tourOn() || tourTime() !== when) problems.push(`skip never reached ${when} s`);
  const held = tourSoundHeld();
  if (!held) problems.push(`skip at ${when}: no sound to release`);
  // (the grass kept far for the flight, which its camera needs: on while the tour is, and put back by a skip)
  const grassBefore = grassFarSeen();
  await skipByHold(lab, tourPrompt, when === 8, problems);
  await lab.step(READ_FRAMES);
  if (leaveGrass) setGrassFarSeen(true);
  const where = `skipped at ${when.toFixed(1)} s`;
  if (tourOn()) problems.push(`${where}: the tour goes on`);
  if (!tourSkipped()) problems.push(`${where}: not marked skipped`);
  if (tourSoundHeld()) problems.push(`${where}: the sound is still held`);
  if (document.body.classList.contains('tour')) problems.push(`${where}: the page is still hiding its panels`);
  if (!grassBefore) problems.push(`${where}: the grass saving was not lifted for the flight`);
  if (grassFarSeen()) problems.push(`${where}: the grass saving was left lifted after the tour`);
  if (G.arena.village.night > 0.01 || scholarTalk.talking || keeperTalk.talking) problems.push(`${where}: lighting or greeting left active`);
  if (G.menuOpen !== before.menu) problems.push(`${where}: the game's menu state changed`);
  if (G.player.pos.distanceTo(before.hero) > 0.01) problems.push(`${where}: the hero moved ${G.player.pos.distanceTo(before.hero).toFixed(2)} m`);
  await lab.step(30);
  const back = G.camera.position.distanceTo(before.camera);
  if (back > 1.5) problems.push(`${where}: the camera is ${back.toFixed(1)} m from where it was`);
  return { lines: [`${where}: camera ${back.toFixed(2)} m from where it was, the sound ${held ? 'held then let go' : 'none'}`], problems };
}

/** The first visit's rules: pending only on a first visit with no tour seen, started after the hero is chosen,
 *  marked seen, never again unasked. */
async function firstVisit(lab: Lab): Promise<Found> {
  const problems: string[] = [];
  writeCookie(TOUR.cookie, '0');
  tourOnFirstVisit(false);
  if (tourPending()) problems.push('a returning player has the tour pending');
  tourOnFirstVisit(true);
  if (!tourPending()) problems.push('a first visit has no tour pending');
  if (tourIfPending(false)) problems.push('the tour began before the hero was chosen');
  const started = tourIfPending(true);
  if (!started) problems.push('the tour did not begin after the hero was chosen');
  await lab.step(READ_FRAMES);
  skipTour();
  await lab.step(READ_FRAMES);
  if (!tourSeen()) problems.push('the tour is not marked seen after it was shown');
  tourOnFirstVisit(true);
  if (tourPending()) problems.push('the tour is pending again after it was seen');
  if (tourIfPending(true)) problems.push('the tour showed twice');
  return { lines: [`first visit: pending, began after the hero, marked seen (${readCookie(TOUR.cookie)}), not again`], problems };
}

/** Start where the skill bar normally shows. Check the engine panel itself, since the page's
 *  hidden mirror says nothing about what is drawn over the camera. */
async function yardReplay(lab: Lab, moments: Pictured[], quick: boolean): Promise<Found> {
  const { hero } = snapshot();
  const facing = G.player.facing;
  const drawing = lab.drawing;
  const [x, z] = yardToWorld(0, 0);
  try {
    lab.drawing = true;
    lab.player.place(new Vec3(x, G.arena.groundHeight(x, z), z), 0);
    await lab.step(SETTLE);
    if (!barRoot()?.seen) return { lines: [], problems: ['No skill bar before starting the tour in the yard'] };
    if (!quick) moments.push(await lab.screen('yard-before', ['Training yard before replay']));
    const result = await replay(lab);
    if (!barRoot()?.seen) result.problems.push('The yard bar did not return after Skip');
    if (!startTour({ silent: true, manual: true })) {
      result.problems.push('Could not restart the tour in the yard');
      return result;
    }
    await lab.step(1);
    if (barRoot()?.seen) result.problems.push('The yard bar covered the opening frame');
    await at(lab, TOUR_LENGTH + 1);
    if (barRoot()?.seen) result.problems.push('The yard bar covered the closing title');
    if (!quick) moments.push(await lab.screen('yard-title', ['Closing title from the training yard']));
    tourAdvance(TOUR.endHold);
    await lab.step(READ_FRAMES);
    if (tourOn() || !barRoot()?.seen) result.problems.push('The yard bar did not return after the tour ended');
    if (!quick) moments.push(await lab.screen('yard-after', ['Training yard after the tour']));
    result.lines.push('Training yard bar checked before playback, during the tour, after Skip and after completion');
    return result;
  } finally {
    if (tourOn()) skipTour();
    lab.player.place(hero, facing);
    lab.drawing = drawing;
    await lab.step(SETTLE);
  }
}

/** The pause menu's button begins the tour, closes the pause menu, and a skip leaves it all as it was. */
async function replay(lab: Lab): Promise<Found> {
  const problems: string[] = [];
  const before = snapshot();
  await lab.press('Escape');
  await lab.step(SETTLE);
  await lab.clickOn(document.querySelector('[data-pause-tab="settings"]')!);
  await lab.step(SETTLE);
  const button = document.getElementById('btn-village-tour') as HTMLButtonElement;
  if (button.disabled) problems.push('the pause menu\'s Tour the village is disabled in the village');
  revealOf(button);
  await lab.step(READ_FRAMES);
  const where = boxOf(button);
  await lab.clickOn(button);
  await lab.step(READ_FRAMES);
  for (let i = 0; i < 30 && !tourOn(); i++) await lab.step(1);
  const hit = document.elementFromPoint(where.x + where.width / 2, where.y + where.height / 2);
  if (!tourOn()) problems.push(`the pause menu's button did not begin the tour (allowed ${tourAllowed()}, mode ${G.mode}, menu ${G.menuOpen}; ${['btn-fullscreen', 'btn-photo', 'btn-village-tour'].map((id) => { const b = boxOf(document.getElementById(id)!); return `${id} ${b.x | 0},${b.y | 0} ${b.width | 0}x${b.height | 0}`; }).join('; ')}; panel ${(() => { const b = boxOf(document.querySelector('#pause .pb-opts:not(.off)') || document.body); return `${b.x | 0},${b.y | 0} ${b.width | 0}x${b.height | 0}`; })()} at that point ${hit?.id || hit?.className || hit?.tagName}; the button drawn at ${where.x | 0},${where.y | 0} ${where.width | 0}x${where.height | 0})`);
  if (!document.getElementById('pause')?.classList.contains('hidden')) problems.push('the pause menu stayed open under the tour');
  if (barRoot()?.seen) problems.push('The yard bar was visible during pause-menu replay');
  skipTour();
  if (!document.getElementById('pause')?.classList.contains('hidden')) await lab.press('Escape');
  await lab.step(READ_FRAMES);
  if (G.menuOpen) problems.push('the game is left in its menu state');
  if (G.player.pos.distanceTo(before.hero) > 0.01) problems.push('the hero moved');
  if (!tourAllowed()) problems.push('the tour cannot begin again after a replay');
  return { lines: ['replay from the pause menu: begun, the pause menu closed, left no state'], problems };
}

/** The whole tour: every program compiled meanwhile, and the tour running by its own clock for a few seconds. */
async function programs(lab: Lab): Promise<Found> {
  const compiled = programsCompiledInGame();
  const late = PIPELINES.late;
  startTour({ silent: true, manual: true });
  for (const run of buildCuts()) await at(lab, run.from + 0.5);
  await at(lab, TOUR_LENGTH);
  skipTour();
  await lab.step(READ_FRAMES);
  const newPrograms = programsCompiledInGame() - compiled;
  const lateNow = PIPELINES.late - late;
  const problems: string[] = [];
  if (newPrograms > 0) problems.push(`${newPrograms} programs compiled during the tour`);
  if (lateNow > 0) problems.push(`${lateNow} pipelines first asked for late`);
  return { lines: [`programs: ${newPrograms} compiled, ${lateNow} late over every stop`], problems };
}

/** Replay the final line with the game's wind enabled in the lab's own browser. */
async function closingWind(lab: Lab, quick: boolean, problems: string[], lines: string[], moments: Pictured[]): Promise<void> {
  await windOn(lab, true);
  try {
    if (!startTour({ silent: true, manual: true })) { problems.push('Could not start the closing shot'); return; }
    await at(lab, TOUR_LENGTH - 1);
    if (!quick) moments.push(await lab.screen('title', ['The title during the last line']));
    const title = boxOf(document.querySelector('#tour .tour-title')!);
    const caption = document.querySelector('#tour .tour-caption')!;
    if (!title.height || title.x < 0 || title.y < 0 || title.x + title.width > innerWidth + 0.5
      || title.y + title.height > boxOf(caption).y) problems.push('The closing title is clipped or overlaps the last line');
    await at(lab, TOUR_LENGTH + 1);
    if (!quick) moments.push(await lab.screen('title-hold', ['The title after the last word']));
    if (seenOf(caption)) problems.push('An empty caption bar remains under the title');
    let flakes = 0;
    const previous = WIND_WATCH.drawn;
    WIND_WATCH.drawn = (canvas) => {
      if (!canvas.classList.contains('tour-wind') || flakes || getComputedStyle(canvas).visibility !== 'visible') return;
      // WebGPU gives the frame back to the browser at the end of this task.
      const ctx = new OffscreenCanvas(320, 180).getContext('2d')!;
      ctx.drawImage(canvas, 0, 0, 320, 180);
      const pixels = ctx.getImageData(0, 0, 320, 180).data;
      for (let i = 3; i < pixels.length; i += 4) if (pixels[i]) flakes++;
    };
    try {
      await at(lab, TOUR_LENGTH + TOUR.windAfter + 0.45);
      if (!quick) moments.push(await lab.screen('title-wind', ['The wind takes the lettering']));
      await at(lab, TOUR_LENGTH + TOUR.windAfter + 1.2);
      if (!quick) moments.push(await lab.screen('title-dust', ['Only particles remain']));
      if (!flakes) problems.push('No visible particles from the title');
      if (seenOf(document.querySelector('#tour .tour-title')!)) problems.push('The lettering stayed after the wind');
      lines.push(`title particles: ${flakes} lit samples`);
    } finally {
      WIND_WATCH.drawn = previous;
    }
  } finally {
    skipTour();
    await windOn(lab, false);
  }
  await lab.step(READ_FRAMES);
  if ([...document.querySelectorAll('.tour-wind')].some(seenOf)) problems.push('Title particles survived Skip');
}

/** `lab villagetour`: see the module's head. */
export async function villagetour(lab: Lab, options: VillageTourOptions): Promise<Report> {
  holdHour(HOUR);
  await lab.step(READ_FRAMES);
  if (options.film || options.grass) {
    const { captureTour } = await import('./tourCapture');
    return captureTour(lab, !!options.grass);
  }
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  const take = (found: Found): void => { lines.push(...found.lines); problems.push(...found.problems); };
  // (a check with its canary planted must see the fault: each its own line)
  const canaries: { name: string; ran: () => Promise<Found> | Found }[] = [
    { name: 'a whip in the path', ran: () => smooth(true) },
    { name: 'a clip two seconds behind its camera', ran: () => arrivals(2) },
    { name: 'a line cut off by the next shot', ran: () => cues(0.3) },
    { name: 'the hero standing in the village in a cut', ran: async () => { const found = await flight(lab, 'seen'); await lab.step(READ_FRAMES); return found; } },
    { name: 'a cut in speech', ran: () => clipsRead(0.21) },
    { name: 'a snap in the view', ran: async () => { const found = await flight(lab, 'snap'); await lab.step(READ_FRAMES); return found; } },
    { name: 'a 150 ms task in a cut into a room', ran: async () => { const found = await flight(lab, 'hitch'); await lab.step(READ_FRAMES); return found; } },
    { name: 'the grass saving left lifted after a skip', ran: () => skipAt(lab, 8, false, true) },
    { name: 'a tour that stays outside', ran: async () => {
      holdRoomsOut(true);
      startTour({ silent: true, manual: true });
      const found = await insideRooms(lab, true);
      skipTour();
      holdRoomsOut(false);
      await lab.step(READ_FRAMES);
      return found;
    } },
  ];
  if (options.canary) {
    for (const canary of canaries) {
      const found = await canary.ran();
      if (!found.problems.length) problems.push(`canary missed: ${canary.name}`);
      else lines.push(`canary caught: ${canary.name} (${found.problems[0]})`);
    }
    return { text: lines.join('\n'), problems };
  }
  const flown = await flight(lab, false);
  take(flown);
  moments.push(...flown.moments);
  await lab.step(READ_FRAMES);
  take(await yardReplay(lab, moments, !!options.quick));
  take(await clipsRead(0));
  take(await narration(lab, moments, !!options.quick));
  take(smooth(false));
  take(clearance());
  take(arrivals(0));
  take(cues(0));
  take(spokenShots());
  take(await throughTheEyes(lab));
  take(captions());
  if (!startTour({ silent: true, manual: true })) problems.push('the tour would not begin in the village');
  else {
    // (the tour asks for the rooms and the heroes as it begins; a cut waits for them, so the check does)
    for (let i = 0; i < 300 && !(isWarm('rooms') && isWarm('heroes')); i++) await lab.step(10);
    if (!isWarm('heroes') || !isWarm('rooms')) problems.push('the rooms or the heroes never warmed after the tour asked');
    const shown = await pictures(lab, !!options.quick);
    take(shown);
    moments.push(...shown.moments);
    const rooms = await insideRooms(lab, !!options.quick);
    take(rooms);
    moments.push(...rooms.moments);
    take(await fits(lab));
    // The ordinary lab boot disables the wind. Check that path before replaying with motion enabled.
    await at(lab, TOUR_LENGTH + TOUR.windAfter + 1.2);
    if (seenOf(document.querySelector('#tour .tour-title')!)) problems.push('The reduced-motion title stayed up');
    skipTour();
    await lab.step(READ_FRAMES);
    await closingWind(lab, !!options.quick, problems, lines, moments);
  }
  for (const when of [0, 8, ...buildCuts().filter(c => c.room === 'library' || c.id === 'campfire').map(c => c.from + 0.5),
    TOUR_LENGTH - 1]) take(await skipAt(lab, when, false));
  take(await firstVisit(lab));
  take(await programs(lab));
  return { text: lines.join('\n'), problems, moments };
}

/** The middle of a list of numbers (0 for none). */
function median(values: number[]): number {
  return [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
}
