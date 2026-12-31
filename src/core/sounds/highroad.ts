// Short overlapping voices, never a permanent loop. A room change,
// suspended tab or skipped scene leaves nothing playing unattended.
import { audioContext, blowAt, glide, guard, swellAt, thump, voice } from '../audio';
import { birds } from './birds';
import { consignment } from './consignment';
import { donkeyMix, Hoofbeats, roadsideMix } from './roadMix';
import { G } from '../../state';
import { hourNow } from '../../game/clock';

type Observer = (name: string, play: () => void) => void;
function roadClock(on?: Observer) {
  return { on, nextWash: 0, nextCall: 0, teams: new WeakMap<object, { feet: Hoofbeats; next: number }>() };
}
let clock = roadClock();

/** The lab films one game frame at a time. Hand it the exact requests
 * for replay on its offline mixer, without advancing live cooldowns. */
export function observeHighroad(on: Observer): () => void {
  const previous = clock;
  clock = roadClock(on);
  return () => { clock = previous; };
}

function emit(name: string, play: () => void) {
  if (clock.on) clock.on(name, play);
  else play();
}

function seconds() {
  if (clock.on) return G.time;
  const c = audioContext();
  return c?.state === 'running' ? c.currentTime : -1;
}

const reward = guard(() => {
  const v = voice(0, 0.22);
  // Small cast bells. Keep the brighter partials short so the last
  // strike rings clear over the hooves when the reward appears.
  for (const [at, hz, decay, pan] of [[0, 587.33, 0.71, -0.16], [0.135, 740, 0.78, 0.14],
    [0.30, 880, 0.93, -0.08], [0.54, 1174.66, 1.35, 0.06]]) {
    const lane = v.lane(1, pan);
    v.osc('sine', hz, blowAt(v, at, 0.092, decay, lane, 0.008));
    v.osc('sine', hz * 0.5, blowAt(v, at, 0.061, decay * 0.88, lane, 0.012));
    v.osc('sine', hz * 2.012, blowAt(v, at, 0.023, 0.38, lane));
    v.osc('sine', hz * 2.74, blowAt(v, at, 0.011, 0.19, lane));
  }
  v.start();
  v.stopAt(v.t + 1.93);
}, 'cue');

export function wagonRewardSound() { emit('reward', reward); }

const wings = guard((gain: number, pan: number) => {
  const v = voice(0, 0.05), out = v.lane(gain, pan);
  const wing = glide(v, 'bandpass', 1.05, [[0, 470], [0.21, 1420], [0.64, 670]]);
  v.loop(wing);
  for (const at of [0, 0.18, 0.37]) {
    wing.connect(swellAt(v, at, at + 0.042, 0.124 * (1 - at), 0.21, out));
  }
  v.start();
  v.stopAt(v.t + 0.7);
}, 'detail');

export function ravenLift(x: number, z: number) {
  if (G.paused || !G.player || seconds() < 0) return;
  const dx = x - G.player.pos.x, dz = z - G.player.pos.z;
  const right = G.camera.matrixWorld.elements;
  const { gain, pan } = donkeyMix(Math.hypot(dx, dz), dx * right[0] + dz * right[2]);
  if (gain > 0.01) emit('wings', () => wings(gain, pan));
}

const wash = guard((water: number, trees: number, pan: number) => {
  const v = voice(0, 0.04);
  // A low continuous current and higher, wandering fizz over the stones.
  // The same breeze moves through the canopy farther from the bridge.
  function layer(level: number, hz: number, to: number, side: number) {
    if (level < 0.0005) return;
    const band = glide(v, 'bandpass', 0.79, [[0, hz], [1.05, to], [2, hz * 0.86]]);
    v.loop(band);
    const air = v.lane(0, side);
    air.gain.setValueAtTime(0, v.t);
    air.gain.linearRampToValueAtTime(level, v.t + 0.42);
    air.gain.setValueAtTime(level, v.t + 0.99);
    air.gain.linearRampToValueAtTime(0, v.t + 1.58);
    band.connect(air);
  }
  layer(water * 0.101, 310, 370, pan - 0.21);
  layer(water * 0.036, 1530, 1200 + 660 * Math.random(), pan + 0.31);
  layer(trees * 0.041, 615, 710 + Math.random() * 540, 0.36 * Math.sin(v.t * 0.41));
  if (water > 0.3) {
    const pool = glide(v, 'bandpass', 4, [[0, 580], [0.31, 1020], [0.64, 635]]);
    v.loop(pool);
    pool.connect(swellAt(v, 0.06, 0.25, water * 0.073, 0.48, v.lane(1, pan)));
  }
  v.start();
  v.stopAt(v.t + 1.62);
}, 'detail');

export function hearHighroad(inCastle: boolean, x: number, z: number) {
  const now = seconds();
  if (G.paused || now < clock.nextWash) return;
  clock.nextWash = now + 1.06;
  const { water, trees, dx, along } = roadsideMix(inCastle, x, z);
  if (Math.max(water, trees) < 0.025) return;
  const right = G.camera.matrixWorld.elements;
  const pan = -0.59 * (dx * right[0] + along * right[2]) / Math.max(4, Math.hypot(dx, along));
  emit(water > trees ? 'river' : 'wind', () => wash(water, trees, pan));
  if (trees > 0.3 && now >= clock.nextCall) {
    const hour = hourNow(), night = hour < 5 || hour >= 20;
    if (night) emit('owl', () => birds.barnOwl(trees * 0.39));
    else emit('birds', () => birds.blueTit(trees * 0.54));
    clock.nextCall = now + (night ? 15 : 7) + Math.random() * 8;
  }
}

const clop = guard((gain: number, pan: number, stone: boolean, hind: boolean) => {
  const v = voice(0, stone ? 0.095 : 0.023);
  const out = v.lane(gain, pan);
  const pitch = (hind ? 0.93 : 1.05) * (0.95 + 0.1 * Math.random());
  thump(v, 0, 488 * pitch, 144 * pitch, 0.086, 0.092, out);
  thump(v, 0.022, 920 * pitch, 290 * pitch, stone ? 0.058 : 0.027, 0.062, out);
  const shoe = v.sweep('bandpass', stone ? 2950 : 1360, 540, 0.1, 1.25);
  v.loop(shoe);
  shoe.connect(v.hit(stone ? 0.094 : 0.056, 0.098, out));
  v.start();
  v.stopAt(v.t + 0.17);
}, 'detail');

const snort = guard((gain: number, pan: number) => {
  const v = voice(0, 0.06), out = v.lane(gain, pan);
  const nose = glide(v, 'bandpass', 1.7, [[0, 380], [0.11, 1270], [0.53, 340]]);
  v.loop(nose);
  const lip = v.c.createGain();
  lip.gain.value = 0.69;
  v.lfo(23, 0.31, lip.gain);
  nose.connect(lip).connect(swellAt(v, 0, 0.089, 0.24, 0.6, out));
  const grunt = v.osc('triangle', 174, swellAt(v, 0.05, 0.12, 0.039, 0.32, out));
  grunt.frequency.exponentialRampToValueAtTime(111, v.t + 0.45);
  v.start();
  v.stopAt(v.t + 0.75);
}, 'detail');

/** One listener per team. Watch the same feet as the animation, even as
 * it slows at the gate or finishes planting after the merchant stops. */
export function donkeySounds(room: 'wagon' | 'castle' | null, villageOffset?: { x: number; z: number }) {
  const key = {};
  return (legs: readonly { step: number; hind: boolean }[], at: { x: number; z: number }, fresh: boolean) => {
    let team = clock.teams.get(key);
    if (!team) clock.teams.set(key, team = { feet: new Hoofbeats(), next: 0 });
    const down = team.feet.landings(legs, fresh);
    if (fresh || G.paused || !G.player || !G.arena) return;
    // Before the hero crosses the threshold the cart is already moving
    // in the adjacent road group. Listen in village coordinates there.
    const offset = !G.arena.room && room === 'wagon' ? villageOffset : undefined;
    if (!offset && G.arena.room !== room) return;
    const now = seconds();
    if (now < 0) return;
    if (!team.next) team.next = now + 3.7;
    if (!down && now < team.next) return;
    const dx = at.x + (offset?.x ?? 0) - G.player.pos.x;
    const dz = at.z + (offset?.z ?? 0) - G.player.pos.z;
    const right = G.camera.matrixWorld.elements;
    const { gain, pan } = donkeyMix(Math.hypot(dx, dz), dx * right[0] + dz * right[2]);
    if (gain < 0.01) return;
    const stone = room === 'castle' || at.z > 141;
    for (let i = 0; i < legs.length; i++) {
      if (!(down & (1 << i))) continue;
      const hind = legs[i].hind;
      emit('clop', () => clop(gain, pan, stone, hind));
    }
    if (now >= team.next) {
      emit('snort', () => snort(gain, pan));
      team.next = now + 13 + 11 * Math.random();
    }
  };
}

const latch = guard((gain: number, pan: number, opening: boolean) => {
  const v = voice(0, .065), out = v.lane(gain, pan);
  const rub = glide(v, 'bandpass', 8, [[0, 340], [.13, 506], [.5, 295]]);
  v.loop(rub);
  rub.connect(swellAt(v, .01, .034, .16, .34, out));
  const hit = opening ? .01 : .42;
  thump(v, hit, 570, 162, .096, .093, out);
  thump(v, hit + .05, 1780, 730, .035, .045, out);
  v.start();
  v.stopAt(v.t + .67);
}, 'detail');

/** Sound at the two sides of the Homestead entrance, never across a room change. */
export function courierDoor(x: number, z: number, opening: boolean) {
  const dx = x - G.player.pos.x, dz = z - G.player.pos.z, right = G.camera.matrixWorld.elements;
  const { gain, pan } = donkeyMix(Math.hypot(dx, dz), dx * right[0] + dz * right[2]);
  if (gain > .01) emit('latch', () => latch(gain, pan, opening));
}

export function parcelLands() { emit('case', consignment.land); }
