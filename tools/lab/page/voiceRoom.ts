import { VoiceRoom } from '../../../src/audio/voiceRoom';
import { spaceAt, type VoiceSpace } from '../../../src/audio/voiceSpace';
import { CELLAR_ROOMS } from '../../../src/data/castleCellars';
import { HIGH_ROOMS } from '../../../src/data/castleHigh';
import { floorOf, KEEP_ROOMS } from '../../../src/data/castleRooms';
import type { PlanRoom } from '../../../src/data/castlePlans';
import type { RoomId } from '../../../src/data/houses';

/** how long after a click its ring in a castle's room must have died away (s), and how far under the click it must be
 *  by then (dB): a hall furnished as the keep's is rings under a second */
const DIED = { by: 0.55, under: 38 };
/** a canary's: a floor of the keep rung as one box, as it was */
const WHOLE_FLOOR: VoiceSpace = { id: 'whole floor', across: 32, along: 24, high: 8.4, decay: 6.6, wet: 0.18 };

/** How far a click's ring is under it, from `DIED.by` on (dB), heard from 1.5 m in `space`. */
async function ringLeft(room: RoomId, space: VoiceSpace): Promise<number> {
  const rate = 48000;
  const ctx = new OfflineAudioContext(2, rate * 2, rate);
  const heard = new VoiceRoom(room, space, ctx.destination);
  const source = ctx.createBufferSource();
  source.buffer = ctx.createBuffer(1, 48, rate);
  source.buffer.getChannelData(0)[0] = 0.5;
  source.connect(heard.input);
  heard.place(-1.5, 0, 0, 1, 0, true);
  source.start();
  const rendered = await ctx.startRendering();
  let [click, ring] = [0, 0];
  for (const ear of [0, 1]) {
    rendered.getChannelData(ear).forEach((sample, at) => {
      if (at < rate * 0.008) click += sample ** 2;
      if (at > rate * DIED.by) ring += sample ** 2;
    });
  }
  return 10 * Math.log10(click / Math.max(ring, 1e-12));
}

/** Every room of the castle's floors: a voice in its middle rings in that room alone, and is soon still. */
export async function checkCastleVoices(lines: string[], problems: string[], canary: boolean): Promise<void> {
  const floors: [RoomId, PlanRoom[]][] = [
    ['castleKeep', Object.values(KEEP_ROOMS)],
    ['castleHigh', Object.values(HIGH_ROOMS)],
    ['castleCellars', Object.values(CELLAR_ROOMS)],
  ];
  for (const [place, rooms] of floors) {
    const read: string[] = [];
    for (const one of rooms) {
      const [x, z] = [(one.west + one.east) / 2, (one.north + one.south) / 2];
      const floor = place === 'castleKeep' ? floorOf(one as (typeof KEEP_ROOMS)[keyof typeof KEEP_ROOMS]) : 0;
      const own = spaceAt(place, x, z, floor);
      if (!own || own.id !== one.id) {
        problems.push(`${place}: a voice in the ${one.id} rings in ${own ? own.id : 'no room'}`);
        continue;
      }
      const under = await ringLeft(place, canary ? WHOLE_FLOOR : own);
      read.push(`${one.id} ${own.decay.toFixed(2)} s, ${under.toFixed(0)} dB`);
      const rings = under < DIED.under;
      if (rings && !canary) problems.push(`${place}: a voice in the ${one.id} still rings ${under.toFixed(
        0)} dB under`);
      if (canary && !rings) problems.push(`canary: missed the ${one.id} ringing as the whole floor`);
    }
    lines.push(`${place}'s voices, how long each room rings and what's left ${DIED.by} s on: ${read.join('; ')}`);
  }
}

// Three identical clicks in one stream. Turn the camera round for the second, back away for
// the third and close the door during its decay. Read the rendered samples in both ears.
export async function checkVoiceRooms(lines: string[], problems: string[], canary: boolean): Promise<void> {
  const rate = 48000;
  for (const room of ['merchant', 'tavern', 'library'] as const) {
    const ctx = new OfflineAudioContext(2, rate * 2, rate);
    const space = new VoiceRoom(room, spaceAt(room, 0, 0, 0) ?? null, ctx.destination);
    const source = ctx.createBufferSource();
    const clicks = ctx.createBuffer(1, rate * 1.25, rate);
    for (const ms of [0, 600, 1200]) clicks.getChannelData(0)[ms * 48] = 0.5;
    source.buffer = clicks;
    const bypass = canary && room !== 'library';
    source.connect(bypass ? ctx.destination : space.input);
    space.place(-1.5, 0, 0, 1, 0, true);
    source.start();
    const turn = ctx.suspend(0.3), move = ctx.suspend(0.9), leave = ctx.suspend(1.25);
    const result = ctx.startRendering();
    await turn;
    space.place(-1.5, 0, 0, -1, 0, false);
    await ctx.resume();
    await move;
    space.place(-7.5, 0, 0, -1, 0, false);
    await ctx.resume();
    await leave;
    if (!canary) space.disconnect();
    await ctx.resume();
    const buffer = await result;
    function energy(from: number, to: number, ears = [0, 1]): number {
      let sum = 0;
      for (const ear of ears) {
        const samples = buffer.getChannelData(ear);
        for (let i = from * 48; i < to * 48; i++) sum += samples[i] ** 2;
      }
      return sum;
    }
    const db = (a: number, b: number) => 10 * Math.log10(a / b);
    const left = db(energy(0, 8, [0]), energy(0, 8, [1]));
    const right = db(energy(600, 608, [1]), energy(600, 608, [0]));
    const drop = db(energy(600, 648), energy(1200, 1248));
    const tail = db(energy(8, 250), energy(0, 8));
    const outside = energy(1260, 2000);
    lines.push(`${room}: left ${left.toFixed(1)} / right ${right.toFixed(1)} dB, drop ${drop.toFixed(
      1)} dB, reflections ${tail.toFixed(1)} dB, outside ${outside}`);
    for (const [name, pass] of Object.entries({
      bearing: left > 6 && right > 6, distance: drop > 8, reflections: tail > -30 && tail < -12,
    })) {
      if (bypass && pass) problems.push('canary: missed bypassed ' + name + ' in ' + room);
      if (!canary && !pass) problems.push(room + ': voice ' + name);
    }
    if (!canary && outside !== 0) problems.push(room + ': audible reflections outside');
    if (canary && !bypass && !(outside > 0)) problems.push('canary: missed the library echo outside');
  }
}
