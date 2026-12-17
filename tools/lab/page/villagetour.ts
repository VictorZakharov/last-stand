// Follow the live tour through every frame. Compare the written route with the spoken cues,
// check the pictures, and verify the player's controls, audio, clock and view on return.
import { windOn } from './crest';
import { builtRoom } from './roomFrame';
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
import { readCookie, writeCookie } from '../../../src/core/cookies';
import { programsCompiledInGame } from '../../../src/core/shaders';
import { PIPELINES } from '../../../src/engine/pipelinesAside';
import { Path } from '../../../src/game/tourPath';
import { heroesStanding } from '../../../src/game/hall';
import { HOME_CHEST } from '../../../src/data/houses/home';
import { CAMPFIRE, COTTAGES, YARD_DUMMIES, portalPlace, yardToWorld } from '../../../src/data/village';
import { barRoot } from '../../../src/ui/bottomBar';
import { CLIPS, CUTS, TOUR, TOUR_LENGTH, insideHome } from '../../../src/data/tour';
import { TOUR_SCRIPT } from '../../../src/data/tourScript';
import { pinRooms, roomsPinned } from '../../../src/game/roomsAhead';
import { isWarm } from '../../../src/game/warm';
import { cameraSettled, viewMode } from '../../../src/core/renderer';
import { grassFarSeen, setGrassFarSeen } from '../../../src/world/meadow';
import { checkPrompt, skipByHold } from './sceneHold';
import { tourHour, tourPrompt, tourGlides, flightKeys, captionAt, skipTour, startTour, tourAdvance, tourAllowed, tourIfPending, tourOn,
  tourChunks, tourVoiceGain, tourOnFirstVisit, tourPending, tourSeek, tourSeen, tourSkipped, tourSoundHeld, tourTime } from '../../../src/game/tour';
import { FLIGHT_LIMITS, flightProblems, readFlight, type FlightSample } from './tourFlight';
import voiceUrl from '../../../src/audio/tour/tour-voice.mp3?url';

export interface VillageTourOptions {
  views?: boolean;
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
/** the longest a frame of the flight may take (ms of the browser's own clock): measured across every cue */
const FRAME_MOST_MS = 100;
/** how far a stop's subject may stand from the middle of the frame (a share of its half height, so a phone's narrow
 *  frame holds it too) */
const FRAMES_SUBJECT = 0.85;
/** a picture's mean light (0 to 255) under which it is near black, and the share of its pixels under 10 that is too many */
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
      if (gap < (indoors ? 0.1 : CLEARANCE) && (!was || gap < was.gap)) worst.set(key, { gap, t, at: `camera (${at.x.toFixed(1)}, ${at.y.toFixed(1)}, ${at.z.toFixed(1)})` });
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
  if (fastest > TOUR.fastest) problems.push(`a camera drifts ${fastest.toFixed(1)} m/s (most ${TOUR.fastest}, at ${worst})`);
  if (accel > MOST_ACCEL) problems.push(`a camera's speed changes ${accel.toFixed(1)} m/s^2 (most ${MOST_ACCEL})`);
  if (turn > MOST_TURN) problems.push(`a look turns ${turn.toFixed(2)} rad/s at ${turnAt.toFixed(2)} (most ${MOST_TURN})`);
  if (change > MOST_TURN_CHANGE) problems.push(`a look's turn changes ${change.toFixed(2)} rad/s^2 (most ${MOST_TURN_CHANGE})`);
  return { lines: [`${shots.length} shots, fastest ${fastest.toFixed(1)} m/s, speed changes up to ${accel.toFixed(1)} m/s^2, look turns up to `
    + `${turn.toFixed(2)} rad/s (changing ${change.toFixed(2)} rad/s^2)`], problems };
}

/** Independent listening marks in the packed take. A stale manifest or delayed camera must fail. */
function spokenCues(late = 0): Found {
  const problems: string[] = [];
  const cues = [
    [1, 'open', 'Wardenhollow'], [3.2, 'open', 'peaceful'], [4.9, 'open', 'most part'],
    [7, 'home', 'your home'], [9.3, 'home', 'stash'], [10.8, 'home', 'decorate'],
    [14, 'hall', 'hall of heroes'], [15.6, 'hall', 'Three to choose from.'],
    [17.6, 'villagers', 'Explore'], [18.9, 'villagers', 'villagers'], [20.3, 'villagers', 'talk'],
    [22, 'villagers', 'help'], [24.6, 'thornwood', 'Here is the portal to Thornwood.'],
    [27, 'campfire', 'campfire'], [29.4, 'yard', 'training yard'], [32.6, 'crypt', 'And here is the portal to the Crypt.'],
    [34.4, 'close', 'last stand'],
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
  const expected = [7.95, 12.1, 16.55, 22.85, 25.15, 27.8, 30.4, 32.95];
  if (expected.length !== CUTS.length || expected.some((t, i) => t !== CUTS[i])) problems.push('unexpected cut timing');
  for (const clip of CLIPS) {
    if (!keys.some(key => key.t >= clip.start && key.t + late < clip.start + clip.length)) problems.push(clip.id + ': no landmark during speech');
  }
  for (const [index, id] of [[4, 'thornwood'], [7, 'crypt']] as const) {
    const clip = CLIPS.find(c => c.id === id);
    if (!clip || clip.start !== CUTS[index - 1] || Math.abs(clip.start + clip.length - CUTS[index]) > 0.001) {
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
  if (viewMode() !== 'first') return { lines: [], problems: ['through the eyes: the view would not turn first person'] };
  const shownBefore = G.player.obj.visible;
  if (!startTour({ silent: true, manual: true })) return { lines: [], problems: ['through the eyes: the tour would not begin'] };
  for (const run of CLIPS) {
    await at(lab, run.start + 0.6);
    if (G.player.obj.visible) problems.push(`through the eyes, ${run.id} at ${run.start.toFixed(1)} s: the hero is ${G.player.obj.visible ? 'shown' : 'hidden'}`);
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
  return { lines: ['through the eyes: the hero hidden, and as he was after'], problems };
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
    ['stash', 10.4, new Vec3(HOME_CHEST.x, 0.55, HOME_CHEST.z)],
    ['hall', 13.2, point(-1.5, -30.6, 1.1)],
    ['heroes', 15.6, point(-1.5, -30.6, 1.1)],
    ['villagers', 19.8, point(-10.8, 2.9, 1.1)],
    ['forest', 24.65, gate('forest')],
    ['campfire', 26.6, point(...CAMPFIRE, 1)],
    ['yard', 29.4, point(...YARD_DUMMIES[1], 1.3)],
    ['crypt', 32.7, gate('crypt')],
  ];
  for (const [i, [id, time, target]] of shots.entries()) {
    await at(lab, time);
    const seen = onScreen(lab, target.x, target.y, target.z);
    const name = String(i + 1).padStart(2, '0') + '-' + id;
    if (id === 'stash') {
      const room = builtRoom('home').group;
      const chest = room.getObjectByName('stash chest');
      if (G.arena.shownGroup() !== room || !room.visible || !chest?.visible || G.arena.room) {
        problems.push('Expected the Homestead stash while the hero stays outdoors');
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
      problems.push(`${name}: no subject in frame (${seen ? `at (${seen.x.toFixed(2)}, ${seen.y.toFixed(2)})` : 'behind the camera'})`);
    }
    if (quick) continue;
    const moment = await lab.screen(`view-${name}`, [`${name} at ${tourTime().toFixed(1)} s: "${captionAt(tourTime()).text}"`]);
    const light = await lightOf(moment.tiles[0].png);
    if (light.mean < DARK_MEAN || light.black > BLACK_SHARE) {
      problems.push(`${name}: near black (mean ${light.mean.toFixed(0)}, ${(light.black * 100).toFixed(0)}% under 10)`);
    }
    lines.push(`${name.padEnd(14)} subject at ${seen ? `(${seen.x.toFixed(2)}, ${seen.y.toFixed(2)})` : 'behind'}, light ${light.mean.toFixed(0)}`);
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
 *  before it begins, through every cue and the title's hold, to the game's view after it ends. Held to `FLIGHT_LIMITS` for
 *  each shot, including its first and last frames. `plant` turns the view 25 degrees for one frame in the middle (the canary's snap). */
async function flight(lab: Lab, plant: false | 'snap' | 'hitch' | 'seen'): Promise<Found & { moments: Pictured[] }> {
  const samples: FlightSample[] = [];
  const moments: Pictured[] = [];
  const cold = !isWarm('rooms') || !isWarm('heroes');
  const framesMs = new Map<string, number>();
  const slowAt = new Map<string, string>();
  let lastWords = '';
  const captionFrames: number[] = [];
  const otherFrames: number[] = [];
  const allFrames: number[] = [];
  const heroSeen: string[] = [];
  const heroWasShown = G.player.obj.visible;
  const stopOf = (t: number): string => CLIPS.findLast(c => c.start <= t)?.id ?? 'open';
  const coldProblems: string[] = [];
  const entered = new Set<string>();
  let morning = false, evening = false;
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
  for (let i = 0; i < 600 && !cameraSettled(); i++) { await lab.step(1); if (cold) await window.__labClock.realFrame(); }
  await lab.step(READ_FRAMES);
  take(-SAMPLE, 'in');
  if (!startTour({ silent: true, manual: true })) return { lines: [], problems: ['the tour would not begin for the flight'], moments };
  await waitForTour(lab, () => {
    // The lobby camera can still settle behind the loading bar. Compare with its last real frame.
    samples.length = 0;
    take(-SAMPLE, 'in');
  });
  if (!isWarm('heroes') || !isWarm('rooms')) coldProblems.push('Tour started before its cast was ready');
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
    const t = tourTime();
    const here = stopOf(t);
    if (here === 'open' && G.arena.village.night < 0.05) morning = true;
    if (here === 'campfire' && G.arena.village.night > 0.9 && G.arena.village.lanterns.length) evening = true;
    // The canary puts the player's live body in the shot.
    if (plant === 'seen') G.player.show(true);
    if (G.player.obj.visible) heroSeen.push(`${stopOf(t)} at ${t.toFixed(1)} s`);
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
    if (now - before > (framesMs.get(stop) ?? 0)) slowAt.set(stop, `at ${t.toFixed(2)} s, room ${G.arena.room ?? 'none'}`);
    framesMs.set(stop, Math.max(framesMs.get(stop) ?? 0, now - before));
    allFrames.push(now - before);

    before = now;
    if (G.arena.room) entered.add(G.arena.room);
    const expected = t >= 7.95 && t < 12.1 ? builtRoom('home').group : G.arena.groupOf('village');
    if (!expected.visible || expected !== G.arena.shownGroup()) entered.add('wrong scene');
    const sample = take(t, stop);
    if (plant === 'snap' && Math.abs(t - middle) < SAMPLE / 2) {
      const turn = 25 * Math.PI / 180;
      sample.dir = [sample.dir[0] * Math.cos(turn) + sample.dir[2] * Math.sin(turn), sample.dir[1], sample.dir[2] * Math.cos(turn) - sample.dir[0] * Math.sin(turn)];
    }
  }
  for (let i = 0; i < 6; i++) { await lab.step(1); take(TOUR_LENGTH + TOUR.endHold + i * SAMPLE, 'out'); }
  const readings = readFlight(samples, SAMPLE, CUTS);
  const lines = [`booted ${cold ? 'cold' : 'warm'}, rooms entered: ${[...entered].join(', ') || 'none'}`,
    `opening frame before narration: ${openingMs.toFixed(0)} ms`,
    `frames a caption changed in: ${captionFrames.length}, ${Math.max(0, ...captionFrames).toFixed(0)} ms at most (the others ${Math.max(0, ...otherFrames).toFixed(0)}, the usual ${median(otherFrames).toFixed(0)})`,
    'frames (worst of each cue, ms): ' + [...framesMs].sort().map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', '),
    'flight (worst per cue: view turn deg/s, its change deg/s^2, jerk deg/s^3, camera m/s, lens deg/s; limits '
    + Object.values(FLIGHT_LIMITS).join('/') + ')'];
  for (const [stop, r] of [...readings].sort((a, b) => a[0].localeCompare(b[0]))) {
    lines.push(`  ${stop.padEnd(16)} ${r.turn.toFixed(1).padStart(6)} ${r.accel.toFixed(0).padStart(6)} ${r.jerk.toFixed(0).padStart(7)} ${r.speed.toFixed(2).padStart(6)} ${r.lens.toFixed(1).padStart(6)}`);
  }
  const problems = flightProblems(readings).concat(coldProblems);
  if (!morning || !evening || tourHour(HOUR) !== HOUR) problems.push(`Lighting failed: morning ${morning}, evening ${evening}, restored hour ${tourHour(HOUR)}`);
  if (grassFarSeen()) problems.push('the grass saving was left lifted after the tour ended');
  if (heroSeen.length) problems.push(`the hero's own model was shown at ${heroSeen.length} frames (${heroSeen[0]})`);
  if (!G.player.obj.visible && heroWasShown) problems.push('the hero was not shown again after the tour');
  // (a PC loaded by others slows every frame alike: a hitch is a frame over the limit and well over the run's usual)
  const usual = [...allFrames].sort((a, b) => a - b)[Math.floor(allFrames.length / 2)] ?? 0;
  const slowest = Math.max(FRAME_MOST_MS, usual * 4);
  for (const [stop, ms] of framesMs) if (ms > slowest) problems.push(`${stop}: a frame of ${ms.toFixed(0)} ms ${slowAt.get(stop)} (most ${slowest.toFixed(0)}, the usual ${usual.toFixed(0)})`);
  if (entered.size) problems.push('The flight entered a separate room');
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
    } finally {
      ears.remove();
      skipTour();
      await lab.step(READ_FRAMES);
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
  if (G.player.pos.distanceTo(before.hero) > 0.01) problems.push(`${where}: the hero moved ${G.player.pos.distanceTo(before.hero).toFixed(2)} m`);
  await lab.step(30);
  const back = G.camera.position.distanceTo(before.camera);
  if (back > 1.5) problems.push(`${where}: the camera is ${back.toFixed(1)} m from where it was`);
  return { lines: [`${where}: camera ${back.toFixed(2)} m from where it was, the sound ${held ? 'held then let go' : 'none'}`], problems };
}

function residents() {
  return [builtRoom('library').folk?.(), builtRoom('merchant').odo?.(), builtRoom('tavern').keeper?.()];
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
  await lab.clickOn(button);
  await lab.step(READ_FRAMES);
  await waitForTour(lab);
  // The loading promise can resolve between frames. Read the first frame the tour draws.
  await lab.step(1);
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
    { name: 'late arrival at the landmarks', ran: () => spokenCues(4) },
    { name: 'the hero standing in the village in flight', ran: async () => { const found = await flight(lab, 'seen'); await lab.step(READ_FRAMES); return found; } },
    { name: 'a cut in speech', ran: () => clipsRead(0.21) },
    { name: 'a snap in the view', ran: async () => { const found = await flight(lab, 'snap'); await lab.step(READ_FRAMES); return found; } },
    { name: 'a 150 ms task over the Homestead', ran: async () => { const found = await flight(lab, 'hitch'); await lab.step(READ_FRAMES); return found; } },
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
    take(await yardReplay(lab, moments, !!options.quick));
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
    take(await firstVisit(lab));
    take(await programs(lab));
  }
}

/** The middle of a list of numbers (0 for none). */
function median(values: number[]): number {
  return [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
}
