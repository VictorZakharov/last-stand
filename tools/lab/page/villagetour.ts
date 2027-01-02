// Follow the live tour through every frame. Compare the written route with the spoken cues,
// check the pictures, and verify the player's controls, audio, clock and view on return.
import { windOn } from './crest';
import { builtRoom } from './roomFrame';
import { flamesNear } from './villageFog';
import { WIND_WATCH } from '../../../src/ui/logoWind';
import { FetchLog, hrefOf } from './fetchLog';
import { forgetMusicBytes } from '../../../src/core/musicBytes';
import { checkJoins, cleanJoin } from '../../music/joins';
import { Ears } from './musicTap';
import { audioContext, musicOutput, setVolumes, TOUR_MUSIC, volumeSettings } from '../../../src/core/audio';
import { audioRanFor } from './uiPause';
import { boxOf, realWait, seenOf, revealOf, type Lab, type Pictured, type Report } from './lab';
import { G } from '../../../src/state';
import { role } from '../../../src/net/role';
import { DirectionalLight, Mesh, UnlitMaterial, shapes, Vec3 } from './sceneApi.ts';
import { readOpaque } from './pixels';
import { drawNow } from './light';
import { holdHour } from '../../../src/game/clock';
import { readCookie, writeCookie } from '../../../src/core/cookies';
import { programsCompiledInGame } from '../../../src/core/shaders';
import { PIPELINES } from '../../../src/engine/pipelinesAside';
import { Path } from '../../../src/game/tourPath';
import { onTheMove } from '../../../src/world/behindWalls';
import { heroesStanding } from '../../../src/game/hall';
import { HOME_CHEST, HOME_WORDWATCH, LOFT } from '../../../src/data/houses/home';
import { CAMPFIRE, COTTAGES, START_SPOTS, YARD_DUMMIES, portalPlace, yardToWorld } from '../../../src/data/village';
import { barRoot } from '../../../src/ui/bottomBar';
import { CLIPS, CUTS, GREETING, TOUR, TOUR_LENGTH, insideHome } from '../../../src/data/tour';
import { TOUR_SCRIPT } from '../../../src/data/tourScript';
import { battleAt, inset } from '../../../src/ui/screens/tour/campfireInset';
import { settleInset } from './tourCapture';
import { pinRooms, roomsPinned } from '../../../src/game/roomsAhead';
import { isWarm } from '../../../src/game/warm';
import { cameraSettled, faceCamera, settleCamera, viewMode } from '../../../src/core/renderer';
import { grassFarSeen, setGrassFarSeen } from '../../../src/world/meadow';
import { checkPrompt, skipByHold } from './sceneHold';
import { tourPrompt, tourGlides, flightKeys, captionAt, skipTour, startTour, tourAdvance, tourAllowed,
  tourIfPending, tourOn,
  tourChunks, tourVoiceGain, tourOnFirstVisit, tourPending, tourSeek, tourSeen, tourSkipped, tourSoundHeld,
    tourTime, tourPreparing } from '../../../src/game/tour';
import { noteGpuFrame, qualityLevel, qualitySetting, setQuality } from '../../../src/core/quality';
import { FLIGHT_LIMITS, flightProblems, readFlight, type FlightSample } from './tourFlight';
import voiceUrl from '../../../src/audio/tour/tour-voice.mp3?url';

/** Options for running the village tour in the lab. */
export interface VillageTourOptions {
  views?: boolean;
  night?: boolean;
  film?: boolean;
  grass?: boolean;
  /** draw each instant twice a hair apart, for surfaces that fight over a pixel */
  zfight?: boolean;
  /** plant the faults the checks must catch */
  canary?: boolean;
  /** skip the pictures (the measures alone) */
  quick?: boolean;
}

interface Found { lines: string[]; problems: string[] }

/** Auto, fed a fast GPU's frames for ten seconds of the flight, keeps the level it took off at; the same frames with
 *  no tour under way move it, or the check saw nothing. */
async function heldQuality(lab: Lab): Promise<Found> {
  const was = qualitySetting();
  const fed = async (): Promise<string[]> => {
    const seen = new Set<string>([qualityLevel()]);
    for (let i = 0; i < 600; i++) {
      noteGpuFrame(1);
      await lab.step(1);
      seen.add(qualityLevel());
    }
    return [...seen];
  };
  try {
    setQuality('auto');
    if (!startTour({ silent: true, manual: true })) return { lines: [], problems: ['the tour would not begin'] };
    await waitForTour(lab);
    const flying = await fed();
    skipTour();
    await lab.step(READ_FRAMES);
    setQuality('auto');
    const standing = await fed();
    const problems: string[] = [];
    if (flying.length > 1) problems.push(`the quality switched in flight (${flying.join(', ')})`);
    if (standing.length < 2) problems.push('Auto never moved with no tour: the held quality was not tested');
    return { lines: [`quality in flight: ${flying.join(', ')}; with no tour: ${standing.join(', ')}`], problems };
  } finally {
    setQuality(was);
    await lab.step(READ_FRAMES);
  }
}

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
/** the longest a frame of the flight may take (ms of the browser's own clock): measured across every cue */
const FRAME_MOST_MS = 100;
/** how far a stop's subject may stand from the middle of the frame (a share of its half height, so a phone's narrow
 *  frame holds it too) */
const FRAMES_SUBJECT = 0.85;
/** a picture's mean light (0 to 255) under which it is near black, and the share of its pixels under 10 that is too
 * many */
const DARK_MEAN = 28;
const BLACK_SHARE = 0.45;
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
 *  silence after it. `shift` moves every cue by that many seconds (the canary's cut in speech). */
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
    if (clip.id !== TOUR_SCRIPT[i].id) problems.push(`clip ${i
      + 1} is ${clip.id}, the script's is ${TOUR_SCRIPT[i].id}`);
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
    if (i < CLIPS.length - 1
      && gapDb > GAP_RMS_DB) problems.push(`${clip.id}: ${gapDb.toFixed(0)} dB of sound in the gap after it`);
    lines.push(`${clip.id.padEnd(9)} ${clip.start.toFixed(2).padStart(7)} s, ${clip.length.toFixed(2)} s, `
      + `${pace.toFixed(1)} chars/s, cuts ${startClick.toFixed(4)}/${endClick.toFixed(4)}`);
  });
  const last = CLIPS[CLIPS.length - 1];
  if (Math.abs(audio.duration - (last.start
    + last.length)) > 2.5) problems.push(`the file is ${audio.duration.toFixed(2)} s, its last clip ends at ${(
      last.start + last.length).toFixed(2)}`);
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
  return COTTAGES.filter((c) => !c.wingOf).map((c) => ({ x: c.x, z: c.z, r: COTTAGE_ROOF_R * c.size,
    h: COTTAGE_ROOF_H * c.size }));
}

/** Read the clearance of the entire path, including the travel between landmarks. */
function clearance(): Found {
  const problems: string[] = [];
  const worst = new Map<string, { gap: number; t: number; at: string }>();
  const paths = flightKeys().map(keys => new Path(keys));
  const outdoors = [...G.arena.obstacles, ...roofsOf()];
  for (const path of paths) for (let t = path.start; t <= path.end; t += SAMPLE) {
    const at = sampled(path, t).pos;
    const indoors = insideHome(path.start);
    const obstacles = indoors ? builtRoom('home').obstacles : outdoors;
    for (const o of obstacles) {
      if (at.y > o.h + CLEAR_ABOVE) continue;
      const gap = Math.hypot(at.x - o.x, at.z - o.z) - o.r;
      const key = `(${o.x.toFixed(1)}, ${o.z.toFixed(1)}) r${o.r.toFixed(1)} h${o.h.toFixed(1)}`;
      const was = worst.get(key);
      if (gap < (indoors ? 0.1 : CLEARANCE) && (!was || gap < was.gap)) worst.set(key, { gap, t,
        at: `camera (${at.x.toFixed(1)}, ${at.y.toFixed(1)}, ${at.z.toFixed(1)})` });
    }
  }
  const lines = [...worst.entries()].sort((a, b) => a[1].gap - b[1].gap).map(([key, w]) =>
    `near ${key}: ${w.gap.toFixed(2)} m at ${w.t.toFixed(1)} s, ${w.at}`);
  for (const line of lines) problems.push(line);
  return { lines: [lines.length ? 'clearance: ' + lines.length + ' obstacles too close'
    : 'clearance: clear of village roofs and Homestead furniture'], problems };
}

/** Read the spline across every cue, with an optional bad key in the middle. */
function smooth(plant: boolean): Found {
  const shots = flightKeys();
  if (plant) shots[1][1].pos[0] += 100;
  let fastest = 0, accel = 0, turn = 0, change = 0;
  let worst = '', turnAt = 0;
  for (const keys of shots) {
    const path = new Path(keys);
    let before: { pos: Vec3; dir: Vec3 } | null = null;
    let speedBefore = 0, turnBefore = 0;
    for (let t = path.start; t <= path.end; t += SAMPLE) {
      const now = sampled(path, t);
      if (before) {
        const speed = now.pos.distanceTo(before.pos) / SAMPLE;
        const spin = Math.acos(Math.min(1, Math.max(-1, now.dir.dot(before.dir)))) / SAMPLE;
        if (speed > fastest) worst = `at ${t.toFixed(1)} s`;
        fastest = Math.max(fastest, speed);
        if (spin > turn) turnAt = t;
        turn = Math.max(turn, spin);
        if (t > path.start + 2 * SAMPLE) {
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
  if (fastest > TOUR.fastest) problems.push(`a camera drifts ${fastest.toFixed(1)} m/s (most ${
    TOUR.fastest}, at ${worst})`);
  if (accel > MOST_ACCEL) problems.push(`a camera's speed changes ${accel.toFixed(1)} m/s^2 (most ${MOST_ACCEL})`);
  if (turn > MOST_TURN) problems.push(`a look turns ${turn.toFixed(2)} rad/s at ${turnAt.toFixed(2)} (most ${
    MOST_TURN})`);
  if (change > MOST_TURN_CHANGE) problems.push(`a look's turn changes ${change.toFixed(2)} rad/s^2 (most ${
    MOST_TURN_CHANGE})`);
  return { lines: [`${shots.length} shots, fastest ${fastest.toFixed(1)} m/s, speed changes up to ${
    accel.toFixed(1)} m/s^2, look turns up to `
    + `${turn.toFixed(2)} rad/s (changing ${change.toFixed(2)} rad/s^2)`], problems };
}

/** Independent listening marks in the packed take. A stale manifest or delayed camera must fail. */
function spokenCues(late = 0): Found {
  const problems: string[] = [];
  const cues = [
    [1, 'open', 'Wardenhollow'], [3.6, 'open', 'cottage'], [4.7, 'open', 'square'],
    [6.6, 'home', "It's yours."], [9.3, 'home', 'stash'], [10.8, 'home', 'decorate'],
    [14, 'hall', 'hall of heroes'], [15.6, 'hall', 'Three to choose from.'],
    [17.6, 'villagers', 'Explore'], [18.9, 'villagers', 'villagers'], [20.3, 'villagers', 'talk'],
    [22, 'villagers', 'help'], [23.5, 'campfire', 'campfire'], [24.8, 'campfire', 'form a party'],
    [27.3, 'campfire', 'face the horde together'], [29.7, 'yard', 'practice'], [31.3, 'yard', 'training yard'],
    [34.1, 'thornwood', 'Here is the portal to Thornwood.'], [37.1, 'crypt', 'And here is the portal to the Crypt.'],
    [39.4, 'close', 'last stand'],
  ] as const;
  for (const [t, id, words] of cues) {
    if (!captionAt(t).text.includes(words)) problems.push(`${id} at ${t}s: missing "${words}"`);
  }
  const shots = flightKeys();
  const keys = shots.flat();
  for (const [i, shot] of shots.entries()) {
    if (i && shot[0].t !== shots[i - 1].at(-1)!.t) problems.push('gap or overlap at shot ' + i);
    if (shot.some((key, j) => j && key.t <= shot[j - 1].t)) problems.push('time reversed in shot ' + i);
  }
  const expected = [7.95, 12.1, 16.55, 22.8, 28.95, 32.35, 34.9, 37.45];
  if (CLIPS.at(-1)!.start - expected[7] < 0.55 || captionAt(37.85).text) problems.push('No breath after the Crypt');
  if (expected.length !== CUTS.length || expected.some((t, i) => t !== CUTS[i])) problems.push('unexpected cut timing');
  for (const clip of CLIPS) {
    if (!keys.some(key => key.t >= clip.start && key.t + late < clip.start + clip.length)) problems.push(clip.id
      + ': no landmark during speech');
  }
  for (const [index, id] of [[6, 'thornwood'], [7, 'crypt']] as const) {
    const clip = CLIPS.find(c => c.id === id);
    if (!clip || clip.start !== CUTS[index - 1] || clip.start + clip.length > CUTS[index] + 0.001) {
      problems.push(id + ': narration outside the portal shot');
    }
  }
  return { lines: [`${cues.length} spoken cues, ${keys.length} keys across ${shots.length} shots`], problems };
}

/** Starting in first person must leave the hero and view as they were. */
async function throughTheEyes(lab: Lab): Promise<Found> {
  const problems: string[] = [];
  for (let press = 0; press < 6 && viewMode() !== 'first'; press++) {
    await lab.step(1, () => ({ keys: ['v'] }));
    await lab.step(40);
  }
  if (viewMode() !== 'first') return { lines: [],
    problems: ['through the eyes: the view would not turn first person'] };
  const shownBefore = G.player.obj.visible;
  if (!startTour({ silent: true, manual: true })) return { lines: [],
    problems: ['through the eyes: the tour would not begin'] };
  for (const run of CLIPS) {
    await at(lab, run.start + 0.6);
    const expected = shownBefore && (tourTime() < CUTS[0] || tourTime() >= CUTS.at(-1)!);
    if (G.player.obj.visible !== expected) problems.push(`through the eyes: unexpected hero visibility during ${
      run.id}`);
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
  return { lines: ['through the eyes: hero visibility preserved during and after the tour'], problems };
}

/** The captions: none changes faster than `CAPTION_EVERY`, each of a clip's sentences shows, and the words said are
 *  the script's. */
function captions(): Found {
  const problems: string[] = [];
  if (!captionAt(20.3).text.endsWith('talk to,') || captionAt(22).text !== 'and they might help you along the way.') {
    problems.push('The villagers caption must break at the spoken pause');
  }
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
  if (soonest < CAPTION_EVERY) problems.push(`two captions ${soonest.toFixed(
    2)} s apart (a flash faster than 1.5 a second)`);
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

/** how far apart in the tour's time (s) the two draws of an instant are: the camera moves under a millimetre */
const HAIR = 0.0004;
/** a block of pixels this wide is fighting when this share of it changed by more than this (of 765) */
const FIGHT = { block: 6, share: 0.6, change: 36, most: 8 };

/** Surfaces in one plane trade places when the camera moves by a hair, where an edge or a fine pattern barely changes.
 *  Each instant of the flight is drawn twice that far apart with the world held still. */
async function zfighting(lab: Lab, plant = false): Promise<Found & { moments: Pictured[] }> {
  const lines: string[] = [];
  const moments: Pictured[] = [];
  const found: { t: number; blocks: number; x: number; y: number }[] = [];
  // the canary: two sheets of different colours in one plane, a turn apart, before the camera
  const sheets = plant ? [0xff2020, 0x20ff20].map(color => new Mesh(shapes.plane(1.6, 1.6),
    new UnlitMaterial({ color }))) : [];
  const drawing = lab.drawing, paused = G.paused;
  const area = { left: 0, top: 0, width: innerWidth, height: innerHeight };
  try {
    lab.drawing = true;
    for (let t = 0.5; t < (plant ? 5 : TOUR_LENGTH); t += 0.5) {
      G.paused = false;
      await at(lab, t);
      G.paused = true;
      sheets.forEach((sheet, i) => {
        sheet.quaternion.copy(G.camera.quaternion);
        sheet.rotateX(0.7);
        sheet.position.copy(G.camera.position).add(G.camera.getWorldDirection(new Vec3()).multiplyScalar(4));
        sheet.rotateZ(i * 0.6);
        G.scene.add(sheet);
      });
      await lab.step(2);
      const a = readOpaque(area).data;
      tourSeek(t + HAIR);
      await lab.step(1);
      const b = readOpaque(area).data;
      let blocks = 0, x = 0, y = 0;
      const { block, share, change } = FIGHT;
      for (let top = 0; top + block <= area.height; top += block) {
        for (let left = 0; left + block <= area.width; left += block) {
          let changed = 0;
          for (let j = 0; j < block; j++) {
            for (let i = 0; i < block; i++) {
              const k = ((top + j) * area.width + left + i) * 4;
              const sum = Math.abs(a[k] - b[k]) + Math.abs(a[k + 1] - b[k + 1]) + Math.abs(a[k + 2] - b[k + 2]);
              if (sum > change) changed++;
            }
          }
          if (changed >= block * block * share) {
            blocks++;
            x += left;
            y += top;
          }
        }
      }
      if (blocks) found.push({ t, blocks, x: Math.round(x / blocks), y: Math.round(y / blocks) });
    }
    found.sort((p, q) => q.blocks - p.blocks);
    for (const f of found) lines.push(`fighting at ${f.t.toFixed(1)} s: ${f.blocks} blocks round ${f.x},${f.y}`);
    for (const f of found.slice(0, 10)) {
      G.paused = false;
      await at(lab, f.t);
      moments.push(await lab.screen('fight-' + f.t.toFixed(1).padStart(4, '0')));
    }
  } finally {
    for (const sheet of sheets) G.scene.remove(sheet);
    G.paused = paused;
    lab.drawing = drawing;
  }
  // (a few lone blocks are a glint or a spark; surfaces in one plane cover many)
  const problems
    = found.filter(f => f.blocks >= FIGHT.most).map(f => `surfaces fight at ${f.t.toFixed(1)} s (${f.blocks} blocks)`);
  return { lines: lines.length ? lines : ['no surfaces fighting'], problems, moments };
}

/** A visible wrist joint doesn't guarantee that its skinned palm made it to the picture.
 *  Compare each palm against the same paused view with only the hands hidden. */
async function greetingHands(lab: Lab, plant = false): Promise<Found> {
  const odo = builtRoom('merchant').odo!()!, hollis = builtRoom('library').folk!()!, keeper
    = builtRoom('tavern').keeper!()!;
  const hands = [odo.hands.R, odo.hands.L, ...hollis.hands, ...keeper.handBones];
  const labels = ['Odo R', 'Odo L', 'Hollis L', 'Hollis R', 'Bertram L', 'Bertram R'];
  const drawing = lab.drawing, paused = G.paused;
  // The visible hands now belong to each resident's body. Collapse just their skinning bones
  // onto the wrist for the comparison, drawing directly so the tour cannot re-pose them.
  const owners = [odo, odo, hollis, hollis, keeper, keeper];
  const palms = owners.map(({ worn }, i) => {
    const side = labels[i].slice(-1);
    const bones = worn.real?.body?.skeleton.bones ?? [];
    const wrist = bones.find(b => b.name === 'dressed hand.' + side);
    const digits = bones.filter(b => b.name.startsWith('dressed finger') && b.name.endsWith('.' + side));
    if (!wrist || !digits.length) throw new Error(labels[i] + ': no hand bones on the dressed body');
    const saved = [wrist, ...digits].map(b => ({ b, at: b.position.clone(), scale: b.scale.clone() }));
    return {
      hide() {
        for (const { b } of saved) {
          b.position.copy(wrist.position);
          b.scale.setScalar(0.001);
        }
      },
      restore() {
        for (const { b, at, scale } of saved) {
          b.position.copy(at);
          b.scale.copy(scale);
        }
      },
    };
  });
  const problems: string[] = [], lines: string[] = [];
  try {
    G.paused = true;
    lab.drawing = true;
    await lab.step(2);
    if (plant) palms[0].hide();
    drawNow(lab);
    const areas = hands.map(h => {
      const at = h.vis.localToWorld(new Vec3(0, -0.085, 0));
      const p = onScreen(lab, at.x, at.y, at.z)!;
      const size = Math.max(6, Math.round(innerHeight * 0.027));
      return { left: Math.round((p.x + 1) * innerWidth / 2 - size / 2),
        top: Math.round((1 - p.y) * innerHeight / 2 - size / 2), width: size, height: size };
    });
    const before = areas.map(area => readOpaque(area).data);
    for (const palm of palms) palm.hide();
    drawNow(lab);
    for (const i of hands.keys()) {
      const after = readOpaque(areas[i]).data;
      let changed = 0;
      for (let k = 0; k < after.length; k += 4) {
        const sum = [0, 1, 2].reduce((s, c) => s + Math.abs(after[k + c] - before[i][k + c]), 0);
        if (sum > 22) changed++;
      }
      const line = labels[i] + ' palm: ' + changed + '/' + after.length / 4 + ' pixels at ' +
        areas[i].left + ',' + areas[i].top;
      lines.push(line);
      if (changed < after.length * 0.02) problems.push(line);
    }
  } finally {
    for (const palm of palms) palm.restore();
    G.paused = paused;
    lab.drawing = drawing;
    await lab.step(1);
  }
  return { lines, problems };
}

async function missingWave(lab: Lab): Promise<Found> {
  await lab.until(cameraSettled, 600, 'camera still moving');
  if (!startTour({ manual: true, silent: true })) throw new Error('Tour failed to start');
  try {
    await waitForTour(lab);
    await at(lab, 19);
    const found = await greetingHands(lab, true);
    return { lines: found.lines, problems: found.problems.filter(problem => problem.startsWith('Odo R')) };
  } finally {
    skipTour();
    await lab.step(READ_FRAMES);
  }
}

/** Keep the shot fixed and check that new flame frames actually reach the renderer. */
async function fireMotion(lab: Lab, fire: 'hearth' | 'campfire'): Promise<Found> {
  const flames = fire === 'hearth' ? flamesNear(4.1, 0.25) : flamesNear(...CAMPFIRE);
  const drawing = lab.drawing;
  lab.drawing = true;
  const frames = new Set<number>();
  const before = flames.volume().game;
  try {
    for (let i = 0; i < 12; i++) {
      await lab.step(1);
      frames.add(flames.uFrame.value);
    }
  } finally {
    lab.drawing = drawing;
  }
  const { game, engine } = flames.volume();
  const line = `${fire} in 12 steps: distinct frames ${frames.size}, volume ${before} to ${game}, engine ${engine}`;
  const burning = flames.drawn() && frames.size >= 6 && game > before && engine === game;
  return { lines: [line], problems: burning ? [] : [line + ' (fire stalled)'] };
}

/** Freeze simulation while the camera still points at the fire. */
async function frozenCampfire(lab: Lab): Promise<Found> {
  await lab.until(cameraSettled, 600, 'camera still moving');
  if (!startTour({ manual: true, silent: true })) throw new Error('Tour failed to start');
  const paused = G.paused;
  try {
    await waitForTour(lab);
    await at(lab, 23.5);
    G.paused = true;
    return await fireMotion(lab, 'campfire');
  } finally {
    G.paused = paused;
    skipTour();
    await lab.step(READ_FRAMES);
  }
}

/** Picture each landmark during the line that introduces it. */
async function pictures(lab: Lab, quick: boolean): Promise<Found & { moments: Pictured[] }> {
  const problems: string[] = [];
  const lines: string[] = [];
  const moments: Pictured[] = [];
  const home = COTTAGES[0];
  const zero = new Vec3();
  const point = (x: number, z: number, height: number) => new Vec3(x, G.arena.groundHeight(x, z) + height, z);
  const gate = (id: 'forest' | 'crypt') => {
    const { x, z } = portalPlace(id);
    return point(x, z, 2.2);
  };
  const shots: [string, number, Vec3][] = [
    ['open', 3, point(-1.5, 0, 1.9)],
    ['home', 6.6, point(home.x, home.z, 2.4)],
    ['interior', 9.3, new Vec3(HOME_CHEST.x, 0.55, HOME_CHEST.z)],
    ['decorate', 11.2, new Vec3(HOME_WORDWATCH.x, 0.82, HOME_WORDWATCH.z)],
    ['hall', 13.2, point(-1.5, -30.6, 1.1)],
    ['heroes', 15.6, point(-1.5, -30.6, 1.1)],
    ['villagers', 19, point(-10.8, 2.9, 1.1)],
    ['campfire', 24.2, point(...CAMPFIRE, 1)],
    ['battle', 26.95, point(...CAMPFIRE, 1)],
    ['yard', 30.9, point(...YARD_DUMMIES[1], 1.3)],
    ['forest', 34.3, gate('forest')],
    ['crypt', 37.2, gate('crypt')],
  ];
  for (const [i, [id, time, target]] of shots.entries()) {
    await at(lab, time);
    const seen = onScreen(lab, target.x, target.y, target.z);
    const name = String(i + 1).padStart(2, '0') + '-' + id;
    if (id === 'villagers') {
      const hands = await greetingHands(lab);
      lines.push(...hands.lines);
      problems.push(...hands.problems);
    }
    if (id === 'battle') await settleInset(lab);
    if (id === 'campfire' || id === 'battle') {
      const box = inset?.rect;
      if (!box || box.w < 1 || box.y < 0 || box.x < -1 || box.x + box.w > innerWidth + 1
        || box.y + box.h > innerHeight * 0.7) problems.push(name + ': missing or clipped party view');
      if (seen && box) {
        const x = (seen.x + 1) * innerWidth / 2, y = (1 - seen.y) * innerHeight / 2;
        if (x > box.x && x < box.x + box.w && y > box.y && y < box.y + box.h) problems.push(name + ': fire obscured');
      }
    } else if (inset?.rect) problems.push(name + ': party picture survived cut');
    if (id === 'campfire' || id === 'decorate') {
      const motion = await fireMotion(lab, id === 'campfire' ? 'campfire' : 'hearth');
      lines.push(...motion.lines);
      problems.push(...motion.problems);
    }
    if (id === 'interior' || id === 'decorate') {
      const room = builtRoom('home').group;
      const chest = room.getObjectByName('stash chest');
      if (G.arena.shownGroup() !== room || !room.visible || !chest?.visible || G.arena.room) {
        problems.push('Expected the living room while the hero stays outdoors');
      }
      const loft = onScreen(lab, 1, LOFT.top + LOFT.rail, LOFT.front);
      if (!loft || Math.abs(loft.x) > 1 || Math.abs(loft.y) > 1) {
        problems.push(name + ': the loft railing is out of frame');
      }
    }
    if (id === 'forest' || id === 'crypt') {
      const top = onScreen(lab, target.x, target.y + 2, target.z);
      const foot = onScreen(lab, target.x, target.y - 2, target.z);
      if (!top || !foot || top.y - foot.y < 0.34 || top.y > 1 || foot.y < -0.95) {
        problems.push(name + ': portal too small or clipped');
      }
    }
    if (id === 'heroes' || id === 'villagers') {
      const row = id === 'heroes' ? heroesStanding().map(p => p.obj)
        : residents().map(actor => actor?.root);
      if (row.length !== 3) problems.push(name + ': incomplete group of three');
      for (const actor of row) {
        if (!actor?.visible || actor.parent !== G.scene) {
          problems.push(name + ': missing actor');
          continue;
        }
        const { x, y, z } = actor.getWorldPosition(zero);
        const face = onScreen(lab, x, y + 1.6, z);
        if (!face || Math.abs(face.x) > 0.94 || Math.abs(face.y) > 0.85) {
          problems.push(name + ': actor outside the frame at ' + JSON.stringify(face));
        }
      }
    }
    if (!seen || Math.abs(seen.x) > FRAMES_SUBJECT || Math.abs(seen.y) > FRAMES_SUBJECT) {
      problems.push(`${name}: no subject in frame (${seen ? `at (${seen.x.toFixed(2)}, ${seen.y.toFixed(2)})`
        : 'behind the camera'})`);
    }
    if (quick) continue;
    const moment = await lab.screen(`view-${name}`,
      [`${name} at ${tourTime().toFixed(1)} s: "${captionAt(tourTime()).text}"`]);
    const light = await lightOf(moment.tiles[0].png);
    if (light.mean < DARK_MEAN || light.black > BLACK_SHARE) {
      problems.push(`${name}: near black (mean ${light.mean.toFixed(0)}, ${(light.black * 100).toFixed(0)}% under 10)`);
    }
    lines.push(`${name.padEnd(14)} subject at ${seen ? `(${seen.x.toFixed(2)}, ${seen.y.toFixed(2)})`
      : 'behind'}, light ${light.mean.toFixed(0)}`);
    moments.push(moment);
    // (the same frame with the grass kept as the level keeps it: what the flight showed before the tour lifted it)
    setGrassFarSeen(false);
    moments.push(await lab.screen(`saving-${name}`, [`${name}: the level\'s own grass reach, as it was`]));
    setGrassFarSeen(true);
  }
  return { lines, problems, moments };
}

/** The caption inside the window and clear of Skip, on this screen. */
async function fits(lab: Lab): Promise<Found> {
  const problems: string[] = [];
  const longest = CLIPS.flatMap((c) => c.text.split(/(?<=[.!?])\s+/).map((s) => ({ s, c }))).sort((a,
    b) => b.s.length - a.s.length)[0];
  await at(lab, longest.c.start + longest.c.length * 0.1);
  await lab.step(READ_FRAMES);
  const caption = document.querySelector<HTMLElement>('#tour .tour-caption')!;
  const a = boxOf(caption);
  checkPrompt(tourPrompt(), a, problems);
  if (!a.width || a.x < 0 || a.y < 0 || a.right > innerWidth + 0.5 || a.bottom > innerHeight + 0.5)
    problems.push('The caption is missing or outside the window');
  return { lines: [`at ${innerWidth}x${innerHeight}: caption ${a.width.toFixed(0)}x${a.height.toFixed(
    0)} beside Skip`], problems };
}

/** The tour played on the fixed clock a frame at a time (30 a second), the camera read at every one: from the
 * game's own view
 *  before it begins, through every cue and the title's hold, to the game's view after it ends. Held to
  * `FLIGHT_LIMITS` for
 *  each shot, including its first and last frames. `plant` turns the view 25 degrees for one frame in the middle
  * (the canary's snap). */
async function flight(lab: Lab, plant: false | 'snap' | 'hitch' | 'hidden' | 'sun', night
  = false): Promise<Found & { moments: Pictured[] }> {
  const samples: FlightSample[] = [];
  const moments: Pictured[] = [];
  const cold = !isWarm('rooms') || !isWarm('heroes');
  const framesMs = new Map<string, number>();
  const slowAt = new Map<string, string>();
  let lastWords = '';
  const captionFrames: number[] = [];
  const otherFrames: number[] = [];
  const allFrames: number[] = [];
  const heroHidden: string[] = [], heroInShot: string[] = [];
  const heroWasShown = G.player.obj.visible;
  const stopOf = (t: number): string => CLIPS.findLast(c => c.start <= t)?.id ?? 'open';
  const coldProblems: string[] = [];
  const entered = new Set<string>();
  let nightLost = false;
  // The time of day stands still: the sun, and so every shadow, is where the player left it.
  const sun = G.scene.children.find(child => child instanceof DirectionalLight)!;
  const sunAt = sun.position.clone();
  let sunMoved = '';
  const dir = new Vec3();
  const take = (t: number, stop: string): FlightSample => {
    G.camera.updateMatrixWorld();
    G.camera.getWorldDirection(dir);
    const sample: FlightSample = { t, pos: [G.camera.position.x, G.camera.position.y, G.camera.position.z],
      dir: [dir.x, dir.y, dir.z], fov: G.camera.fov, stop };
    samples.push(sample);
    return sample;
  };
  // (the camera at rest first, as the tour waits for it: from a view still easing in, it would end somewhere else)
  for (let i = 0; i < 600 && !cameraSettled(); i++) {
    await lab.step(1);
    if (cold) await window.__labClock.realFrame();
  }
  await lab.step(READ_FRAMES);
  take(-SAMPLE, 'in');
  if (!startTour({ silent: true, manual: true })) return { lines: [],
    problems: ['the tour would not begin for the flight'], moments };
  await waitForTour(lab, () => {
    // The lobby camera can still settle behind the loading bar. Compare with its last real frame.
    samples.length = 0;
    take(-SAMPLE, 'in');
  });
  if (!isWarm('heroes') || !isWarm('rooms')) coldProblems.push('Tour started before its cast was ready');
  const levels = new Set([qualityLevel()]);
  // The manual clock starts after presentation just as playback does. Keep the first draw timed separately.
  const opening = window.__labClock.realNow();
  await lab.step(1);
  if (cold) await window.__labClock.realFrame();
  const openingMs = window.__labClock.realNow() - opening;
  if (tourTime() !== 0) coldProblems.push('The tour moved before presenting its opening view');
  take(0, 'in');
  const label = (t: number): string => {
    const glides = tourGlides();
    if (t < glides.in) return 'glide-in';
    if (t > TOUR_LENGTH + TOUR.endHold - glides.out) return 'glide-out';
    return stopOf(t);
  };
  const middle = Math.floor(TOUR_LENGTH / 2);
  let steps = 0;
  let before = window.__labClock.realNow();
  while (tourOn() && steps++ < 4000) {
    tourAdvance(SAMPLE);
    await lab.step(1);
    // waitForTour has already yielded through the cold builds. Only the game clock drives this flight.
    if (!tourOn()) break;
    levels.add(qualityLevel());
    const t = tourTime();
    const here = stopOf(t);
    if (night && G.arena.village.night < 0.95) nightLost = true;
    if (plant === 'sun' && Math.abs(t - TOUR_LENGTH / 2) < SAMPLE / 2) sunAt.x += 1;
    // (out of doors: a room has its own light)
    if (G.arena.shownGroup() === G.arena.groupOf('village')
      && sunAt.distanceTo(sun.position) > 0.5) sunMoved ||= `${here} at ${t.toFixed(2)} s`;
    // Reproduce the pop-in when the camera returns to a hidden hero.
    if (plant === 'hidden' && here === 'close') G.player.show(false);
    if (t >= CUTS[0] && t < CUTS.at(-1)!) {
      if (G.player.obj.visible) heroInShot.push(`${here} at ${t.toFixed(1)} s`);
    } else if (heroWasShown && !G.player.obj.visible) heroHidden.push(`${here} at ${t.toFixed(1)} s`);
    if (plant === 'hitch' && here === 'home') {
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
    if (now - before > (framesMs.get(stop) ?? 0)) slowAt.set(stop, `at ${t.toFixed(2)} s, room ${G.arena.room
      ?? 'none'}`);
    framesMs.set(stop, Math.max(framesMs.get(stop) ?? 0, now - before));
    allFrames.push(now - before);

    before = now;
    if (G.arena.room) entered.add(G.arena.room);
    const expected = t >= 7.95 && t < 12.1 ? builtRoom('home').group : G.arena.groupOf('village');
    if (!expected.visible || expected !== G.arena.shownGroup()) entered.add('wrong scene');
    const sample = take(t, stop);
    if (plant === 'snap' && Math.abs(t - middle) < SAMPLE / 2) {
      const turn = 25 * Math.PI / 180;
      sample.dir = [sample.dir[0] * Math.cos(turn) + sample.dir[2] * Math.sin(turn), sample.dir[1],
        sample.dir[2] * Math.cos(turn) - sample.dir[0] * Math.sin(turn)];
    }
  }
  for (let i = 0; i < 6; i++) {
    await lab.step(1);
    take(TOUR_LENGTH + TOUR.endHold + i * SAMPLE, 'out');
  }
  const readings = readFlight(samples, SAMPLE, CUTS);
  const lines = [`booted ${cold ? 'cold' : 'warm'}, rooms entered: ${[...entered].join(', ') || 'none'}`,
    `opening frame before narration: ${openingMs.toFixed(0)} ms`,
    `frames a caption changed in: ${captionFrames.length}, ${Math.max(0,
      ...captionFrames).toFixed(0)} ms at most (the others ${Math.max(0,
        ...otherFrames).toFixed(0)}, the usual ${median(otherFrames).toFixed(0)})`,
    'frames (worst of each cue, ms): ' + [...framesMs].sort().map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', '),
    'flight (worst per cue: view turn deg/s, its change deg/s^2, jerk deg/s^3, camera m/s, lens deg/s; limits '
    + Object.values(FLIGHT_LIMITS).join('/') + ')'];
  for (const [stop, r] of [...readings].sort((a, b) => a[0].localeCompare(b[0]))) {
    lines.push(`  ${stop.padEnd(16)} ${r.turn.toFixed(1).padStart(6)} ${r.accel.toFixed(0).padStart(6)} ${
      r.jerk.toFixed(0).padStart(7)} ${r.speed.toFixed(2).padStart(6)} ${r.lens.toFixed(1).padStart(6)}`);
  }
  const problems = flightProblems(readings).concat(coldProblems);
  lines.push('Quality from takeoff through the return: ' + [...levels].join(', '));
  if (levels.size > 1) problems.push('Graphics quality changed during the flight');
  if (night) {
    if (nightLost) problems.push('Night lighting lost during flight');
  }
  if (sunMoved) problems.push(`the time of day moved during the tour (${sunMoved})`);
  if (grassFarSeen()) problems.push('the grass saving was left lifted after the tour ended');
  if (heroHidden.length) problems.push(`the hero disappeared for ${heroHidden.length} frames (${heroHidden[0]})`);
  if (heroInShot.length) problems.push(`hero in ${heroInShot.length} landmark frames (${heroInShot[0]})`);
  if (!G.player.obj.visible && heroWasShown) problems.push('the hero was not shown again after the tour');
  // (a PC loaded by others slows every frame alike: a hitch is a frame over the limit and well over the run's usual)
  const usual = [...allFrames].sort((a, b) => a - b)[Math.floor(allFrames.length / 2)] ?? 0;
  const slowest = Math.max(FRAME_MOST_MS, usual * 4);
  for (const [stop,
    ms] of framesMs) if (ms > slowest) problems.push(`${stop}: a frame of ${ms.toFixed(0)} ms ${slowAt.get(
      stop)} (most ${slowest.toFixed(0)}, the usual ${usual.toFixed(0)})`);
  if (entered.size) problems.push('The flight entered a separate room');
  return { lines, problems, moments };
}

/** The game as it is before and after a tour: what a tour must leave alone. */
function snapshot(): { hero: Vec3; camera: Vec3; menu: boolean; idle: boolean } {
  return { hero: G.player.pos.clone(), camera: G.camera.position.clone(), menu: G.menuOpen, idle: G.player.idle };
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
  const saved = volumeSettings().music;
  const checkMusic = async (where: string, slider: number, factor: number): Promise<void> => {
    if (!await audioRanFor(factor === 1 ? 0.7 : 0.2)) throw new Error('Tour music clock stopped');
    const gain = (musicOutput() as GainNode | null)?.gain.value;
    const expected = slider ** 2 * factor;
    if (gain === undefined || Math.abs(gain - expected) > 0.005 || volumeSettings().music !== slider) {
      problems.push(`Music ${where}: expected ${expected} at slider ${slider}, got ${gain}`);
    }
    lines.push(`Music ${where}: ${gain?.toFixed(3)} at slider ${slider}`);
  };
  try {
    setVolumes({ music: 0.8 });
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
    if (level < -60 || tourTime() < 0.1
      || seenOf(button)) problems.push('Start did not play the narrator and release the camera');
    const opening = fallback ? [voiceUrl] : tourChunks.urls.slice(0, 3);
    if (log.bytes.size !== opening.length || opening.some((url) => !log.bytes.has(hrefOf(url)))) {
      problems.push('unexpected opening narration downloads: ' + [...log.bytes.keys()].join(', '));
    }
    lines.push(`narrator after blocked autoplay: ${level.toFixed(1)} dB RMS, ${log.total()} bytes (${
      log.bytes.size} files)`);
    await checkMusic('during narration', 0.8, TOUR_MUSIC);
    setVolumes({ music: 0.6 });
    await checkMusic('after adjusting the slider', 0.6, TOUR_MUSIC);
    if (tourVoiceGain()?.gain.value !== TOUR.voiceGain) problems.push('Tour narrator gain changed');
    skipTour();
    await checkMusic('after Skip', 0.6, 1);
    await lab.step(READ_FRAMES);
    // The closing line straddles a join. Only the chunks from the seek onward are needed.
    const seek = TOUR_LENGTH - 1.5;
    if (!startTour({ at: seek })) problems.push('could not replay the last phrase');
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
      const { rate, chunks } = tourChunks.manifest;
      const closing = fallback ? 0 : chunks.filter(([, end]) => end > seek * rate).length;
      if (log.counts.size !== opening.length + closing || [...log.counts.values()].some((n) => n !== 1)) {
        problems.push('replaying the last phrase fetched extra narration');
      }
      await checkMusic('during the title', 0.6, TOUR_MUSIC);
      for (let i = 0; i < 120 && tourOn(); i++) {
        await realWait(40);
        await lab.step(3);
      }
      if (tourOn()) problems.push('The narrated tour did not finish');
      await checkMusic('after the title', 0.6, 1);
    }
  } finally {
    log.remove();
    await ctx.resume();
    ears.remove();
    skipTour();
    setVolumes({ music: saved });
    await lab.step(READ_FRAMES);
  }
  return { lines, problems };
}

/** Play the end of a line, cross its music-only interval, and listen to the next line on the real audio clock. */
async function resumedVoice(lab: Lab): Promise<Found> {
  const problems: string[] = [];
  const lines: string[] = [];
  for (const [index, next] of CLIPS.entries()) {
    const previous = CLIPS[index - 1];
    if (!previous) continue;
    const end = previous.start + previous.length;
    if (!startTour({ at: end - 0.3 })) throw new Error('Cannot check ' + next.id);
    const ears = new Ears();
    try {
      ears.follow([{ id: 'line', output: tourVoiceGain() }]);
      for (let i = 0; i < 100 && tourTime() < end + 0.35; i++) {
        await realWait(30);
        await lab.step(3);
      }
      if (tourTime() < end + 0.35) problems.push(previous.id + ': did not finish');
      let level = -200;
      for (let i = 0; i < 90 && tourTime() < next.start + 0.65; i++) {
        await realWait(30);
        await lab.step(3);
        if (tourTime() > next.start) level = Math.max(level, ears.levels().get('line') ?? -200);
      }
      if (level < -60 || tourTime() < next.start + 0.6) problems.push(next.id + ': no voice after travel');
      lines.push(next.id + ' resumed at ' + level.toFixed(1) + ' dB RMS');
      if (next.id === 'campfire') {
        const frames = new Set<number>();
        let roster = false;
        for (let i = 0; i < 180 && tourTime() < battleAt + 1.5; i++) {
          await realWait(30);
          await lab.step(2);
          if (!inset?.rect) continue;
          if (tourTime() < battleAt && inset.frame === -1) roster = true;
          if (inset.frame >= 0) frames.add(inset.frame);
        }
        lines.push('Campfire on the voice clock: roster ' + roster + ', ' + frames.size
          + ' different frames in battle');
        if (!roster || frames.size < 10) problems.push('Missing party roster or stalled battle during narration');
      }
    } finally {
      ears.remove();
      skipTour();
      await lab.step(READ_FRAMES);
      if (inset) problems.push('Co-op picture survived Skip');
    }
  }
  return { lines, problems };
}

/** The tour ended (skipped at `when`): the hero where he stood, the camera back where the game puts it, the page's
 *  panels back, the sound let go. */
async function skipAt(lab: Lab, when: number, first: boolean, leaveGrass = false): Promise<Found> {
  const before = snapshot();
  const problems: string[] = [];
  // Seek the tour clock directly. Stepping the game for a minute doesn't advance the browser's audio clock.
  if (!startTour({ manual: true, first, at: when })) return { lines: [],
    problems: [`skip at ${when}: the tour wouldn't begin`] };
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
  if (!G.arena.groupOf('village').visible) problems.push(`${where}: village not restored`);
  if (!tourSkipped()) problems.push(`${where}: not marked skipped`);
  if (tourSoundHeld()) problems.push(`${where}: the sound is still held`);
  if (document.body.classList.contains('tour')) problems.push(`${where}: the page is still hiding its panels`);
  if (!grassBefore) problems.push(`${where}: the grass saving was not lifted for the flight`);
  if (grassFarSeen()) problems.push(`${where}: the grass saving was left lifted after the tour`);
  if (G.arena.village.night > 0.01) problems.push(`${where}: lighting left active`);
  for (const resident of residents()) {
    if (!resident?.root.parent || resident.root.parent === G.scene) problems.push(where + ': villager left outside');
  }
  if (heroesStanding().length === 3) problems.push(where + ': display row still on the dais');
  if (G.menuOpen !== before.menu) problems.push(`${where}: the game's menu state changed`);
  if (G.player.idle !== before.idle) problems.push(`${where}: the hero's movement lock changed`);
  if (G.player.pos.distanceTo(before.hero) > 0.01) problems.push(`${where}: the hero moved ${
    G.player.pos.distanceTo(before.hero).toFixed(2)} m`);
  await lab.step(30);
  const back = G.camera.position.distanceTo(before.camera);
  if (back > 1.5) problems.push(`${where}: the camera is ${back.toFixed(1)} m from where it was`);
  return { lines: [`${where}: camera ${back.toFixed(2)} m from where it was, the sound ${held
    ? 'held then let go' : 'none'}`], problems };
}

function residents() {
  return [builtRoom('library').folk?.(), builtRoom('merchant').odo?.(), builtRoom('tavern').keeper?.()];
}

/** Two who walk the village stood in the way of a shot: gone from its picture till the cut, then there again.
 *  One over by the bridge, too far to walk into it, stays. */
async function passersBy(lab: Lab): Promise<Found> {
  const problems: string[] = [];
  const village = G.arena.groupOf('village');
  const stood = ([x, z]: readonly [number, number], out: number): Mesh => {
    const body = new Mesh(shapes.cylinder(0.2, 0.2, 1.7, 8), new UnlitMaterial({ color: 0x808080 }));
    body.position.set(x - out, G.arena.groundHeight(x - out, z) + 0.85, z);
    village.add(body);
    onTheMove(body);
    return body;
  };
  const near = [{ body: stood(GREETING, 0.5), t: 20 }, { body: stood(CAMPFIRE, 1.7), t: 25 }];
  const far = stood(GREETING, 12);
  try {
    if (!startTour({ manual: true, silent: true })) return { lines: [],
      problems: ['passers-by: the tour would not begin'] };
    await waitForTour(lab);
    for (const { body, t } of near) {
      await at(lab, t);
      if (body.visible) problems.push(`passers-by: one stands in the shot at ${t} s`);
      if (t < CUTS[3] && !far.visible) problems.push('passers-by: one far down the road was hidden too');
    }
    await at(lab, CUTS[4] + 0.2);
    if (near.some(({ body }) => !body.visible)) problems.push('passers-by: one is still hidden after the cut');
  } finally {
    skipTour();
    for (const body of [far, ...near.map(n => n.body)]) body.removeFromParent();
    await lab.step(READ_FRAMES);
  }
  return { lines: ['passers-by: kept out of the greeting and the campfire, back after the cut'], problems };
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
  // (it leaves once its level is read and all of it is built, so Skip waits for it: skipped before it had begun, it was
  // never shown and so never marked seen)
  if (started) await waitForTour(lab);
  await lab.step(READ_FRAMES);
  skipTour();
  await lab.step(READ_FRAMES);
  if (!tourSeen()) problems.push('the tour is not marked seen after it was shown');
  tourOnFirstVisit(true);
  if (tourPending()) problems.push('the tour is pending again after it was seen');
  if (tourIfPending(true)) problems.push('the tour showed twice');
  return { lines: [`first visit: pending, began after the hero, marked seen (${readCookie(
    TOUR.cookie)}), not again`], problems };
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
    // (the replay's stops go on being built after its Skip; a flight moved by the lab waits for them all)
    for (let i = 0; i < 600 && tourPreparing(); i++) {
      await realWait(50);
      await lab.step(1);
    }
    if (!startTour({ silent: true, manual: true })) {
      result.problems.push('Could not restart the tour in the yard');
      return result;
    }
    await lab.step(1);
    if (barRoot()?.seen) result.problems.push('The yard bar covered the opening frame');
    // From the yard the hero's camera cannot see the fire. The tour camera can.
    await at(lab, 23.5);
    const motion = await fireMotion(lab, 'campfire');
    result.lines.push(...motion.lines);
    result.problems.push(...motion.problems);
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

/** Replay from the near side of the live fire, where the hero used to block the party shot. */
async function campfireReplay(lab: Lab, moments: Pictured[], quick: boolean): Promise<Found> {
  const { hero } = snapshot();
  const facing = G.player.facing;
  const [x, z] = CAMPFIRE;
  const problems: string[] = [];
  try {
    lab.player.place(new Vec3(x + 0.6, G.arena.groundHeight(x + 0.6, z - 1.4), z - 1.4), 0);
    await lab.step(SETTLE);
    await lab.until(cameraSettled, 600, 'camera still moving beside the campfire');
    if (!G.player.obj.visible || Math.hypot(G.player.pos.x - x, G.player.pos.z - z) > 2.5) {
      throw new Error('No visible hero beside the campfire before replay');
    }
    if (!startTour({ silent: true, manual: true })) throw new Error('Campfire replay did not start');
    await waitForTour(lab);
    await at(lab, 24.2);
    if (G.player.obj.visible) problems.push('The hero blocked the campfire during replay');
    if (!quick) moments.push(await lab.screen('campfire-replay', ['Replay from beside the campfire']));
    skipTour();
    await lab.step(READ_FRAMES);
    if (!G.player.obj.visible) problems.push('The hero stayed hidden after skipping at the campfire');
    return { lines: ['Campfire replay checked before the flight, during the party shot and after Skip'], problems };
  } finally {
    if (tourOn()) skipTour();
    lab.player.place(hero, facing);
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
  await lab.clickOn(button);
  await lab.step(READ_FRAMES);
  await waitForTour(lab);
  // The loading promise can resolve between frames. Read the first frame the tour draws.
  await lab.step(1);
  if (!document.getElementById('pause')?.classList.contains('hidden')) problems.push(
    'the pause menu stayed open under the tour');
  if (barRoot()?.seen) problems.push('The yard bar was visible during pause-menu replay');
  skipTour();
  if (!document.getElementById('pause')?.classList.contains('hidden')) await lab.press('Escape');
  await lab.step(READ_FRAMES);
  if (G.menuOpen) problems.push('the game is left in its menu state');
  if (G.player.pos.distanceTo(before.hero) > 0.01) problems.push('the hero moved');
  if (!tourAllowed()) problems.push('the tour cannot begin again after a replay');
  const facing = G.player.facing;
  await lab.step(15, () => ({ keys: ['d'] }));
  if (G.player.pos.distanceTo(before.hero) < 0.1) problems.push('could not walk after skipping the replay');
  lab.player.place(before.hero, facing);
  await lab.step(SETTLE);
  return { lines: ['replay from the pause menu: begun, the pause menu closed, left no state'], problems };
}

async function waitForTour(lab: Lab, waiting?: () => void): Promise<void> {
  for (let i = 0; i < 1800 && !tourOn(); i++) {
    await lab.step(1);
    await window.__labClock.realFrame();
    if (!tourOn()) waiting?.();
  }
  if (!tourOn()) throw new Error('Tour never started');
}

/** The whole tour: every program compiled meanwhile, and the tour running by its own clock for a few seconds. */
async function programs(lab: Lab): Promise<Found> {
  const compiled = programsCompiledInGame();
  const late = PIPELINES.late;
  startTour({ silent: true, manual: true });
  for (const key of flightKeys().flat()) await at(lab, key.t);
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
async function closingWind(lab: Lab, quick: boolean, problems: string[], lines: string[],
  moments: Pictured[]): Promise<void> {
  await windOn(lab, true);
  try {
    if (!startTour({ silent: true, manual: true })) {
      problems.push('Could not start the closing shot');
      return;
    }
    await at(lab, TOUR_LENGTH - 1);
    if (!quick) moments.push(await lab.screen('title', ['The title during the last line']));
    const title = boxOf(document.querySelector('#tour .tour-title')!);
    const caption = document.querySelector('#tour .tour-caption')!;
    if (!title.height || title.x < 0 || title.y < 0 || title.x + title.width > innerWidth + 0.5
      || title.y + title.height > boxOf(caption).y) problems.push(
        'The closing title is clipped or overlaps the last line');
    await at(lab, TOUR_LENGTH + 1);
    if (!quick) moments.push(await lab.screen('title-hold', ['The title after the last word']));
    if (seenOf(caption)) problems.push('An empty caption bar remains under the title');
    let flakes = 0;
    const previous = WIND_WATCH.drawn;
    WIND_WATCH.drawn = (canvas) => {
      if (!canvas.classList.contains('tour-wind') || flakes
        || getComputedStyle(canvas).visibility !== 'visible') return;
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

/** A night flight stays dark in solo and at the host's hour in a party. */
async function nightTour(lab: Lab): Promise<Report> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  const original = role.current;
  const check = async (name: string): Promise<void> => {
    await lab.step(READ_FRAMES);
    const shot = await lab.screen(name);
    const { mean } = await lightOf(shot.tiles[0].png);
    lines.push(`${name}: light ${mean.toFixed(1)}, night ${G.arena.village.night.toFixed(2)}`);
    moments.push(shot);
  };
  try {
    await lab.until(cameraSettled, 600, 'night camera still moving');
    await check('night-before');
    if (G.arena.village.night < 0.95) problems.push('Did not start at night');
    if (!startTour({ manual: true, silent: true })) throw new Error('Night tour failed to start');
    await waitForTour(lab);
    for (const t of [0, 0.5, 1, 2, 3, 38, 39, 40, 41, 42, 43, 44, 44.6]) {
      tourSeek(t);
      await check('night-' + t);
      if (G.arena.village.night < 0.95) problems.push('Night lighting changed at ' + t);
    }
    tourAdvance(0.1);
    await check('night-return');
    if (tourOn() || G.arena.village.night < 0.95) problems.push('Did not return to night');
    const flown = await flight(lab, false, true);
    lines.push(...flown.lines);
    problems.push(...flown.problems);
    role.current = 'host';
    if (!startTour({ manual: true, silent: true })) throw new Error('Night party tour failed to start');
    await waitForTour(lab);
    const party = await pictures(lab, false);
    lines.push(...party.lines);
    problems.push(...party.problems);
    moments.push(...party.moments);
    if (G.arena.village.night < 0.95) problems.push('Party hour changed');
    skipTour();
    await check('night-skip');
    if (G.arena.village.night < 0.95) problems.push('Did not keep night after Skip');
  } finally {
    skipTour();
    role.current = original;
  }
  return { text: lines.join('\n'), problems, moments };
}

/** `lab villagetour`: see the module's head. */
export async function villagetour(lab: Lab, options: VillageTourOptions): Promise<Report> {
  holdHour(options.night ? 23 : HOUR);
  await lab.step(READ_FRAMES);
  // Use the fountain start for the opening still and film. The yard replay covers a distant start.
  const { at: [x, z], facing } = START_SPOTS[0];
  lab.player.place(new Vec3(x, G.arena.groundHeight(x, z), z), facing);
  faceCamera(facing);
  settleCamera(lab.player.pos);
  await lab.step(READ_FRAMES);
  if (options.film || options.grass) {
    const { captureTour } = await import('./tourCapture');
    return captureTour(lab, !!options.grass);
  }
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  const take = (found: Found): void => {
    lines.push(...found.lines);
    problems.push(...found.problems);
  };
  // (a check with its canary planted must see the fault: each its own line)
  const canaries: { name: string; ran: () => Promise<Found> | Found }[] = [
    { name: 'a whip in the path', ran: () => smooth(true) },
    { name: 'a frozen campfire', ran: () => frozenCampfire(lab) },
    { name: 'Odo waving without a hand', ran: () => missingWave(lab) },
    { name: 'late arrival at the landmarks', ran: () => spokenCues(4) },
    { name: 'the hero missing on the return', ran: async () => { const found = await flight(lab, 'hidden');
      await lab.step(READ_FRAMES);
      return found; } },
    { name: 'a cut in speech', ran: () => clipsRead(0.21) },
    { name: 'a sun that moves', ran: async () => { const found = await flight(lab, 'sun');
      await lab.step(READ_FRAMES);
      return found; } },
    { name: 'two surfaces in one plane', ran: async () => {
      startTour({ silent: true, manual: true });
      await waitForTour(lab);
      const found = await zfighting(lab, true);
      skipTour();
      await lab.step(READ_FRAMES);
      return found;
    } },
    { name: 'a snap in the view', ran: async () => { const found = await flight(lab, 'snap');
      await lab.step(READ_FRAMES);
      return found; } },
    { name: 'a 150 ms task over the Homestead', ran: async () => { const found = await flight(lab, 'hitch');
      await lab.step(READ_FRAMES);
      return found; } },
    { name: 'the grass saving left lifted after a skip', ran: () => skipAt(lab, 8, false, true) },
  ];
  if (options.canary) {
    for (const canary of canaries) {
      const found = await canary.ran();
      if (!found.problems.length) problems.push(`canary missed: ${canary.name}`);
      else lines.push(`canary caught: ${canary.name} (${found.problems[0]})`);
    }
    return { text: lines.join('\n'), problems };
  }
  // Fly and measure the regular route. The lab boots with reduced motion enabled.
  await lab.reduceMotion(false);
  if (options.night) return nightTour(lab);
  if (options.zfight) {
    await lab.until(cameraSettled, 600, 'camera still moving');
    if (!startTour({ silent: true, manual: true })) throw new Error('Tour failed to start');
    await waitForTour(lab);
    const fought = await zfighting(lab);
    skipTour();
    return { text: fought.lines.join('\n'), problems: fought.problems, moments: fought.moments };
  }
  if (options.views) {
    await lab.until(cameraSettled, 600, 'camera still moving');
    if (!startTour({ silent: true, manual: true })) throw new Error('Tour failed to start');
    await waitForTour(lab);
    take(smooth(false));
    take(clearance());
    take(spokenCues());
    const shown = await pictures(lab, false);
    take(shown);
    // Review what fills the screen *between* spoken cues, too.
    for (let second = 0; second <= TOUR_LENGTH; second++) {
      await at(lab, second);
      shown.moments.push(await lab.screen('travel-' + String(second).padStart(2, '0')));
    }
    skipTour();
    return { text: lines.join('\n'), problems, moments: shown.moments };
  }
  const flown = await flight(lab, false);
  take(flown);
  moments.push(...flown.moments);
  await lab.step(READ_FRAMES);
  // Let the first trip release its rooms normally. The Settings replay loads them again
  // asynchronously. Keep that set for the repeated seeks, as on the lab's warm boot.
  const pinned = roomsPinned();
  pinRooms(true);
  try {
    await checkReplays();
  } finally {
    pinRooms(pinned);
  }
  return { text: lines.join('\n'), problems, moments };

  async function checkReplays(): Promise<void> {
    take(await heldQuality(lab));
    take(await yardReplay(lab, moments, !!options.quick));
    take(await campfireReplay(lab, moments, !!options.quick));
    take(await clipsRead(0));
    take(await narration(lab, moments, !!options.quick));
    take(await resumedVoice(lab));
    take(smooth(false));
    take(clearance());
    take(spokenCues());
    take(await throughTheEyes(lab));
    take(captions());
    if (!startTour({ silent: true, manual: true })) problems.push('the tour would not begin in the village');
    else {
      const shown = await pictures(lab, !!options.quick);
      take(shown);
      moments.push(...shown.moments);
      take(await fits(lab));
      await lab.reduceMotion(true);
      take(smooth(false));
      take(clearance());
      // Check the reduced-motion title before replaying with motion enabled.
      await at(lab, TOUR_LENGTH + TOUR.windAfter + 1.2);
      if (seenOf(document.querySelector('#tour .tour-title')!)) problems.push('The reduced-motion title stayed up');
      skipTour();
      await lab.step(READ_FRAMES);
      await closingWind(lab, !!options.quick, problems, lines, moments);
    }
    for (const when of [0, 8, 15, 20, 26, TOUR_LENGTH - 1]) take(await skipAt(lab, when, false));
    take(await passersBy(lab));
    take(await firstVisit(lab));
    take(await programs(lab));
  }
}

/** The middle of a list of numbers (0 for none). */
function median(values: number[]): number {
  return [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
}
