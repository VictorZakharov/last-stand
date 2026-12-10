// tools/lab `villagetour`: the village tour (src/game/tour.ts) as a player meets it. Its voice, cut into 13 clips
// (the clips' order, each clip's length against its text, the cuts in near silence); its camera path (each stop's view
// reached as its clip begins, the speed and turn smooth with no whip, a stop this build lacks left out cleanly);
// its pictures (every stop's subject in the frame, nothing near black, the caption inside the window and clear of
// Skip); its life cycle (shown on a first visit once and never again unasked, Skip at any moment putting the camera,
// the sound and the panels back and the hero where he stood, a replay from the pause menu leaving nothing); and the
// programs compiled meanwhile (none). Pictured: a contact sheet, a stop a row, and a strip across the tour.
//
// `--canary` plants a fault in each of the checks that read a path or a timeline, and each must be caught: a key put
// a hundred metres off (a whip), a clip begun two seconds after its camera, and a boundary cut in speech.
import { boxOf, type Lab, type Pictured, type Report } from './lab';
import { G } from '../../../src/state';
import { Vec3 } from './sceneApi.ts';
import { holdHour } from '../../../src/game/clock';
import { readCookie, writeCookie } from '../../../src/core/cookies';
import { programsCompiledInGame } from '../../../src/core/shaders';
import { PIPELINES } from '../../../src/engine/pipelinesAside';
import { Path } from '../../../src/game/tourPath';
import { sceneBounds } from '../../../src/data/houses';
import { COTTAGES } from '../../../src/data/village';
import { CLIPS, SHOTS, TOUR, TOUR_LENGTH, hasRuins } from '../../../src/data/tour';
import { TOUR_SCRIPT } from '../../../src/data/tourScript';
import { buildKeys, captionAt, skipTour, startTour, tourAdvance, tourAllowed, tourIfPending, tourOn,
  holdRoomsOut, tourFade, tourOnFirstVisit, tourPending, tourSeek, tourSeen, tourSkipped, tourSoundHeld, tourTime } from '../../../src/game/tour';
import voiceUrl from '../../../src/audio/tour/tour-voice.mp3?url';

export interface VillageTourOptions {
  /** plant the faults the checks must catch */
  canary?: boolean;
  /** skip the pictures (the measures alone) */
  quick?: boolean;
}

interface Found { lines: string[]; problems: string[] }

/** the hour the tour is pictured at (noon: an hour of the village's own light is the player's) */
const HOUR = 15;
/** how a clip's pace may run (characters of its text a second): the take read about 11 at 0.82 tempo, the close's long hold of the title lower */
const PACE = { least: 7, most: 17 };
/** how loud a cut may be (the peak of the samples within 3 ms of it), and how loud a gap's silence (dBFS) */
const CUT_PEAK = 0.01;
const GAP_RMS_DB = -50;
/** the camera's limits: its speed is `TOUR.fastest`; its acceleration (m/s^2), its look's turn (rad/s) and that turn's
 *  change (rad/s^2) */
const MOST_ACCEL = 40;
/** the nearest the camera may pass what stands in the village (m from its edge), and how far over its top it must be to
 *  pass it nearer */
const CLEARANCE = 1.0;
/** a cottage's roof as a circle (m, at size 1): the eaves' reach and the ridge's height */
const COTTAGE_ROOF_R = 4.2;
const COTTAGE_ROOF_H = 5.6;
const CLEAR_ABOVE = 0.8;
const MOST_TURN = 1.4;
const MOST_TURN_CHANGE = 8;
/** the path sampled this often (s) */
const SAMPLE = 1 / 30;
/** how near its first view a stop's camera must be as its clip begins (m), and how far a stop's subject may stand from
 *  the middle of the frame (a share of its half height, so a phone's narrow frame holds it too) */
const ARRIVES = 0.6;
const FRAMES_SUBJECT = 0.85;
/** a picture's mean light (0 to 255) under which it is near black, and the share of its pixels under 10 that is too many */
const DARK_MEAN = 28;
const BLACK_SHARE = 0.45;
/** a room is lit by its candles and fire: darker than the village by day */
const ROOM_DARK_MEAN = 20;
const ROOM_BLACK_SHARE = 0.6;
/** the least time between two captions (s): none may flash faster than 1.5 times a second */
const CAPTION_EVERY = 0.7;
/** how long (frames) a key or a click takes to be read */
const READ_FRAMES = 3;
/** frames for the engine to draw a page the pause menu has just switched to */
const SETTLE = 12;
/** the strip's pictures: each this many seconds apart */
const STRIP_EVERY = 8;
/** where in its clip a stop is pictured (a share) */
const PICTURED_AT = 0.45;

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
  const context = new OfflineAudioContext(1, 1, 44100);
  const audio = await context.decodeAudioData(data);
  const samples = audio.getChannelData(0);
  const rate = audio.sampleRate;
  const lines: string[] = [];
  const problems: string[] = [];
  if (CLIPS.length !== TOUR_SCRIPT.length || CLIPS.length !== 13) problems.push(`${CLIPS.length} clips, not 13`);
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
  lines.push(`the file: ${audio.duration.toFixed(2)} s, tempo ${TOUR_LENGTH.toFixed(1)} s of tour`);
  return { lines, problems };
}

/** The camera's place at the time `t` of `path`, and the look direction there. */
function sampled(path: Path, t: number): { pos: Vec3; dir: Vec3 } {
  const p = path.at(t);
  const pos = new Vec3(p.pos[0], p.pos[1], p.pos[2]);
  const dir = new Vec3(p.look[0] - p.pos[0], p.look[1] - p.pos[1], p.look[2] - p.pos[2]).normalize();
  return { pos, dir };
}

/** How near the flight outdoors passes what stands in the village: the horizontal gap from the camera to the edge of any
 *  obstacle (a lamp post, a house's circles) it is not clear above, at the path's every 1/30 s outside the rooms.
 *  Under `CLEARANCE` it feels like grazing it. */
function roofsOf(): { x: number; z: number; r: number; h: number }[] {
  // (a cottage's roof, its eaves and ridge, as one circle: the houses' walls are no obstacle of the world's)
  return COTTAGES.filter((c) => !c.wingOf).map((c) => ({ x: c.x, z: c.z, r: COTTAGE_ROOF_R * c.size, h: COTTAGE_ROOF_H * c.size }));
}

function clearance(): Found {
  const { keys, interiors } = buildKeys();
  const path = new Path(keys);
  const problems: string[] = [];
  const worst = new Map<string, { gap: number; t: number; at: string }>();
  for (let t = path.start; t <= path.end; t += SAMPLE) {
    if (interiors.some((scene) => t >= scene.from - 0.5 && t <= scene.to + 0.5)) continue;
    const at = sampled(path, t).pos;
    for (const o of [...G.arena.obstacles, ...roofsOf()]) {
      if (at.y > o.h + CLEAR_ABOVE) continue;
      const gap = Math.hypot(at.x - o.x, at.z - o.z) - o.r;
      const key = `(${o.x.toFixed(1)}, ${o.z.toFixed(1)}) r${o.r.toFixed(1)} h${o.h.toFixed(1)}`;
      const was = worst.get(key);
      if (gap < CLEARANCE && (!was || gap < was.gap)) worst.set(key, { gap, t, at: `camera (${at.x.toFixed(1)}, ${at.y.toFixed(1)}, ${at.z.toFixed(1)})` });
    }
  }
  const lines = [...worst.entries()].sort((a, b) => a[1].gap - b[1].gap).map(([key, w]) =>
    `near ${key}: ${w.gap.toFixed(2)} m at ${w.t.toFixed(1)} s, ${w.at}`);
  for (const line of lines) problems.push(line);
  return { lines: [lines.length ? 'clearance: ' + lines.length + ' things passed under ' + CLEARANCE + ' m' : 'clearance: nothing passed within ' + CLEARANCE + ' m'], problems };
}

/** The path read at 30 a second: its fastest speed, its sharpest acceleration, how fast its look turns and how fast
 *  that changes. `plant` is a key a hundred metres off (the canary's whip). */
function smooth(plant: boolean): Found {
  const { keys } = buildKeys();
  if (plant) {
    const mid = keys[Math.floor(keys.length / 2)];
    keys.splice(Math.floor(keys.length / 2), 0, { ...mid, t: mid.t - 0.2, pos: [mid.pos[0] + 100, mid.pos[1], mid.pos[2]] });
  }
  const path = new Path(keys);
  const seg: string[] = [];
  if (!plant) {
    for (let i = 1; i < keys.length; i++) {
      let v = 0, w = 0, prev = sampled(path, keys[i - 1].t);
      for (let t = keys[i - 1].t + SAMPLE; t <= keys[i].t; t += SAMPLE) {
        const now = sampled(path, t);
        v = Math.max(v, now.pos.distanceTo(prev.pos) / SAMPLE);
        w = Math.max(w, Math.acos(Math.min(1, now.dir.dot(prev.dir))) / SAMPLE);
        prev = now;
      }
      seg.push(`${keys[i - 1].t.toFixed(1)}-${keys[i].t.toFixed(1)}s v${v.toFixed(0)} w${w.toFixed(2)}`);
    }
  }
  const dump = '\nSEG ' + seg.join(' | ');
  
  let fastest = 0, accel = 0, turn = 0, change = 0, at1 = 0, at2 = 0, at3 = 0;
  let before: { pos: Vec3; dir: Vec3 } | null = null;
  let speedBefore = 0, turnBefore = 0;
  for (let t = path.start; t <= path.end; t += SAMPLE) {
    const now = sampled(path, t);
    if (before) {
      const speed = now.pos.distanceTo(before.pos) / SAMPLE;
      const spin = Math.acos(Math.min(1, Math.max(-1, now.dir.dot(before.dir)))) / SAMPLE;
      if (speed > fastest) at1 = t;
      if (spin > turn) at3 = t;
      fastest = Math.max(fastest, speed);
      turn = Math.max(turn, spin);
      if (t > path.start + 2 * SAMPLE) {
        if (Math.abs(speed - speedBefore) / SAMPLE > accel) at2 = t;
        accel = Math.max(accel, Math.abs(speed - speedBefore) / SAMPLE);
        change = Math.max(change, Math.abs(spin - turnBefore) / SAMPLE);
      }
      speedBefore = speed;
      turnBefore = spin;
    }
    before = now;
  }
  const problems: string[] = [];
  if (fastest > TOUR.fastest) problems.push(`the camera flies ${fastest.toFixed(1)} m/s (most ${TOUR.fastest})`);
  if (accel > MOST_ACCEL) problems.push(`the camera's speed changes ${accel.toFixed(1)} m/s^2 (most ${MOST_ACCEL})`);
  if (turn > MOST_TURN) problems.push(`the look turns ${turn.toFixed(2)} rad/s (most ${MOST_TURN})`);
  if (change > MOST_TURN_CHANGE) problems.push(`the look's turn changes ${change.toFixed(2)} rad/s^2 (most ${MOST_TURN_CHANGE})`);
  return { lines: [`the path: ${keys.length} keys over ${path.end.toFixed(1)} s, fastest ${fastest.toFixed(1)} m/s, speed changes up to `
    + `${accel.toFixed(1)} m/s^2, look turns up to ${turn.toFixed(2)} rad/s (changing ${change.toFixed(2)} rad/s^2); worst at ${at1.toFixed(1)}/${at2.toFixed(1)}/${at3.toFixed(1)} s${dump}`], problems };
}

/** Each stop's camera as its clip begins against its first view's place; `late` puts the clock that much behind. */
function arrivals(late: number): Found {
  const { keys, stops } = buildKeys();
  const path = new Path(keys);
  const lines: string[] = [];
  const problems: string[] = [];
  const expected = CLIPS.filter((c) => c.id !== 'ruins' || hasRuins()).map((c) => c.id);
  if (stops.map((s) => s.id).join() !== expected.join()) problems.push(`the stops are ${stops.map((s) => s.id)}, not ${expected}`);
  for (const stop of stops) {
    const shot = SHOTS.find((s) => s.id === stop.id)!;
    if (!shot.views.length) continue;
    const at = path.at(stop.start - late);
    const key = keys.find((k) => Math.abs(k.t - stop.start) < 1e-6)!;
    const off = Math.hypot(at.pos[0] - key.pos[0], at.pos[1] - key.pos[1], at.pos[2] - key.pos[2]);
    if (off > ARRIVES) problems.push(`${stop.id}: ${off.toFixed(2)} m from its first view as its clip begins`);
    lines.push(`${stop.id.padEnd(9)} arrives ${off.toFixed(2)} m off`);
  }
  if (!hasRuins() && stops.some((s) => s.id === 'ruins')) problems.push('the ruins stop is in a build without ruins');
  return { lines: [lines.join('; ')], problems };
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
    if (clip.id === 'ruins' && !hasRuins()) continue;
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

/** The look points of the keys inside a stop's clip. */
function ownLooks(from: number, to: number): number[][] {
  return buildKeys().keys.filter((k) => k.t >= from - 1e-6 && k.t <= to + 1e-6).map((k) => [...k.look]);
}

/** The time of the stop's key nearest `t`: a stop is pictured at a view, not mid-flight between two. */
function settledNear(from: number, to: number, t: number): number {
  const times = buildKeys().keys.map((k) => k.t).filter((k) => k >= from - 1e-6 && k <= to + 1e-6);
  return times.reduce((best, k) => (Math.abs(k - t) < Math.abs(best - t) ? k : best), times[0]);
}

/** The stops and the strip pictured, each stop's subject in its frame and nothing near black. */
async function pictures(lab: Lab, quick: boolean): Promise<Found & { moments: Pictured[] }> {
  const problems: string[] = [];
  const lines: string[] = [];
  const moments: Pictured[] = [];
  const { stops } = buildKeys();
  for (const stop of stops) {
    const clip = CLIPS.find((c) => c.id === stop.id)!;
    await at(lab, settledNear(stop.start, stop.end, clip.start + PICTURED_AT * clip.length));
    const shot = SHOTS.find((s) => s.id === stop.id)!;
    // (the subject is any look point of the stop's own views: the camera sweeps from one to the next)
    const subjects = shot.views.length ? ownLooks(stop.start, stop.end) : [[G.player.pos.x, G.player.pos.y + 1.4, G.player.pos.z]];
    const seens = subjects.map((s) => onScreen(lab, s[0], s[1], s[2]));
    const best = seens.filter((s): s is { x: number; y: number } => !!s)
      .sort((a, b) => Math.max(Math.abs(a.x), Math.abs(a.y)) - Math.max(Math.abs(b.x), Math.abs(b.y)))[0];
    const seen = best ?? null;
    if (!seen || Math.abs(seen.x) > FRAMES_SUBJECT || Math.abs(seen.y) > FRAMES_SUBJECT) {
      problems.push(`${stop.id}: no subject in frame (${seen ? `nearest at (${seen.x.toFixed(2)}, ${seen.y.toFixed(2)})` : 'all behind the camera'})`);
    }
    if (quick) continue;
    const moment = await lab.screen(`stop-${stop.id}`, [`${stop.id} at ${tourTime().toFixed(1)} s: "${captionAt(tourTime()).text}"`]);
    const light = await lightOf(moment.tiles[0].png);
    if (light.mean < DARK_MEAN || light.black > BLACK_SHARE) {
      problems.push(`${stop.id}: near black (mean ${light.mean.toFixed(0)}, ${(light.black * 100).toFixed(0)}% under 10)`);
    }
    lines.push(`${stop.id.padEnd(9)} subject at ${seen ? `(${seen.x.toFixed(2)}, ${seen.y.toFixed(2)})` : 'behind'}, light ${light.mean.toFixed(0)}`);
    moments.push(moment);
  }
  if (!quick) {
    for (let t = 2; t < TOUR_LENGTH + TOUR.endHold; t += STRIP_EVERY) {
      await at(lab, t);
      const moment = await lab.screen(`strip-${String(Math.round(t)).padStart(3, '0')}`, [`the tour at ${t.toFixed(0)} s`]);
      const light = await lightOf(moment.tiles[0].png);
      if ((light.mean < (G.arena.room ? ROOM_DARK_MEAN : DARK_MEAN) || light.black > BLACK_SHARE) && tourFade() === 0) problems.push(`${t.toFixed(0)} s: near black (mean ${light.mean.toFixed(0)})`);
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
  for (const scene of buildKeys().interiors) {
    const bounds = sceneBounds(scene.room);
    for (const [name, t, key] of [['start', scene.from + 0.5, scene.keys[0]], ['end', scene.to - 0.5, scene.keys[scene.keys.length - 1]]] as const) {
      await at(lab, t);
      await lab.step(40);
      const where = `${scene.id} ${name}`;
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
      const moment = await lab.screen(`inside-${scene.id}-${name}`, [`inside ${scene.room} at ${t.toFixed(1)} s`]);
      const light = await lightOf(moment.tiles[0].png);
      if (light.mean < ROOM_DARK_MEAN || light.black > ROOM_BLACK_SHARE) problems.push(`${where}: near black (mean ${light.mean.toFixed(0)})`);
      lines.push(`inside ${scene.room} ${name}: light ${light.mean.toFixed(0)}, subject at (${seen ? seen.x.toFixed(2) + ', ' + seen.y.toFixed(2) : 'behind'})`);
      moments.push(moment);
    }
    await at(lab, scene.to + 1);
    await lab.step(40);
    if (G.arena.room) problems.push(`${scene.id}: still in the ${G.arena.room} room after its cut`);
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
  const skip = document.querySelector<HTMLElement>('#tour .tour-skip')!;
  const a = boxOf(caption);
  const b = boxOf(skip);
  if (!a.width || !b.width) return { lines: ['the caption or Skip is not drawn'], problems: ['the caption or Skip is not drawn'] };
  const inside = a.x >= 0 && a.y >= 0 && a.x + a.width <= innerWidth + 0.5 && a.y + a.height <= innerHeight + 0.5;
  const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
  if (!inside) problems.push(`the caption (${a.x.toFixed(0)},${a.y.toFixed(0)} ${a.width.toFixed(0)}x${a.height.toFixed(0)}) is not inside the ${innerWidth}x${innerHeight} window`);
  if (!apart) problems.push('the caption overlaps Skip');
  if (b.width < 40 || b.height < 24) problems.push(`Skip is ${b.width.toFixed(0)}x${b.height.toFixed(0)} px`);
  return { lines: [`at ${innerWidth}x${innerHeight}: the caption ${a.width.toFixed(0)}x${a.height.toFixed(0)} at (${a.x.toFixed(0)}, ${a.y.toFixed(0)}), Skip ${b.width.toFixed(0)}x${b.height.toFixed(0)}`], problems };
}

/** The game as it is before and after a tour: what a tour must leave alone. */
function snapshot(): { hero: Vec3; camera: Vec3; menu: boolean } {
  return { hero: G.player.pos.clone(), camera: G.camera.position.clone(), menu: G.menuOpen };
}

/** The tour ended (skipped at `when`): the hero where he stood, the camera back where the game puts it, the page's
 *  panels back, the sound let go. */
async function skipAt(lab: Lab, when: number, first: boolean): Promise<Found> {
  const before = snapshot();
  const problems: string[] = [];
  if (!startTour({ silent: false, manual: false, first })) return { lines: [], problems: [`skip at ${when}: the tour wouldn't begin`] };
  await lab.step(Math.round(when * 60) + 1);
  const held = tourSoundHeld();
  await lab.press('Escape');
  await lab.step(READ_FRAMES);
  const where = `skipped at ${when.toFixed(1)} s`;
  if (tourOn()) problems.push(`${where}: the tour goes on`);
  if (!tourSkipped()) problems.push(`${where}: not marked skipped`);
  if (tourSoundHeld()) problems.push(`${where}: the sound is still held`);
  if (document.body.classList.contains('tour')) problems.push(`${where}: the page is still hiding its panels`);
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
  const where = boxOf(button);
  await lab.clickOn(button);
  await lab.step(READ_FRAMES);
  for (let i = 0; i < 30 && !tourOn(); i++) await lab.step(1);
  const hit = document.elementFromPoint(where.x + where.width / 2, where.y + where.height / 2);
  if (!tourOn()) problems.push(`the pause menu's button did not begin the tour (allowed ${tourAllowed()}, mode ${G.mode}, menu ${G.menuOpen}; ${['btn-fullscreen', 'btn-photo', 'btn-village-tour'].map((id) => { const b = boxOf(document.getElementById(id)!); return `${id} ${b.x | 0},${b.y | 0} ${b.width | 0}x${b.height | 0}`; }).join('; ')}; panel ${(() => { const b = boxOf(document.querySelector('#pause .pb-opts:not(.off)') || document.body); return `${b.x | 0},${b.y | 0} ${b.width | 0}x${b.height | 0}`; })()} at that point ${hit?.id || hit?.className || hit?.tagName}; the button drawn at ${where.x | 0},${where.y | 0} ${where.width | 0}x${where.height | 0})`);
  if (!document.getElementById('pause')?.classList.contains('hidden')) problems.push('the pause menu stayed open under the tour');
  skipTour();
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
  const { stops } = buildKeys();
  for (const stop of stops) await at(lab, stop.start + 1);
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

/** `lab villagetour`: see the module's head. */
export async function villagetour(lab: Lab, options: VillageTourOptions): Promise<Report> {
  holdHour(HOUR);
  await lab.step(READ_FRAMES);
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  const take = (found: Found): void => { lines.push(...found.lines); problems.push(...found.problems); };
  // (a check with its canary planted must see the fault: each its own line)
  const canaries: { name: string; ran: () => Promise<Found> | Found }[] = [
    { name: 'a whip in the path', ran: () => smooth(true) },
    { name: 'a clip two seconds behind its camera', ran: () => arrivals(2) },
    { name: 'a cut in speech', ran: () => clipsRead(0.21) },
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
  take(await replay(lab));
  take(await clipsRead(0));
  take(smooth(false));
  take(clearance());
  take(arrivals(0));
  take(captions());
  if (!startTour({ silent: true, manual: true })) problems.push('the tour would not begin in the village');
  else {
    const shown = await pictures(lab, !!options.quick);
    take(shown);
    moments.push(...shown.moments);
    const rooms = await insideRooms(lab, !!options.quick);
    take(rooms);
    moments.push(...rooms.moments);
    take(await fits(lab));
    skipTour();
    await lab.step(READ_FRAMES);
  }
  for (const when of [0, 8, 60]) take(await skipAt(lab, when, false));
  take(await firstVisit(lab));
  take(await programs(lab));
  void tourAdvance;
  return { text: lines.join('\n'), problems, moments };
}
