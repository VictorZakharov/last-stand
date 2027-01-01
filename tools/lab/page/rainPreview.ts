// The weather slider on the lab clock, shared by the film and its soundtrack.
import { HALL, TERRACE, yardToWorld } from '../../../src/data/village';
import { YARD_DRESSING } from '../../../src/data/yardDressing';
import { lookOf } from '../../../src/engine/custom';
import { G } from '../../../src/state';
import { heldVoices } from '../../../src/core/audio';
import { holdHour } from '../../../src/game/clock';
import { grownOn } from '../../../src/entities/models/person/heroHead';
import { goInto } from './roomsEntered';
import { frameDrawn } from './clipFrame';
import { tileOf } from './hallGlow';
import type { Lab, Pictured } from './lab';
import { drawFrame, drawNow } from './light';
import { DataTexture, Mesh, Vec3 } from './sceneApi.ts';

// The same lab can load an older game without rain on the other side of an A/B.
const weather = Object.values(import.meta.glob<typeof import('../../../src/world/villageWeather')>(
  '../../../src/world/villageWeather.ts', { eager: true }))[0];
const audio = Object.values(import.meta.glob<typeof import('../../../src/core/sounds/rain')>(
  '../../../src/core/sounds/rain.ts', { eager: true }))[0];

/** Tests of direct sunlight need a clear sky even at hours which happen to be rainy on Auto. */
export function clearSky() {
  const previous = weather?.heldWeather();
  weather?.holdWeather(weather.WEATHER.findIndex(stop => stop.label === 'Clear'));
  return () => weather?.holdWeather(previous);
}

/** Inspect the map bound for drawing, including the barrel opening and the roof over the hall. */
export function rainContacts(lines: string[], problems: string[]) {
  const mesh = G.arena.shownGroup().getObjectByName('passing shower');
  if (!(mesh instanceof Mesh) || Array.isArray(mesh.material)) throw new Error('Missing rain mesh');
  const map = lookOf(mesh.material)?.maps?.[0];
  if (!(map instanceof DataTexture) || !(map.image.data instanceof Uint8Array)) throw new Error('Missing rain map');
  const { width, data } = map.image;
  const sample = (x: number, z: number) => {
    const cell = (n: number) => Math.floor((n / 96 + 0.5) * width);
    const k = (cell(z) * width + cell(x)) * 4;
    return { cm: data[k] + data[k + 1] * 256, water: data[k + 3] };
  };
  const [x, z] = YARD_DRESSING.water;
  const lid = sample(...yardToWorld(x - 0.15, z));
  const mouth = sample(...yardToWorld(x + 0.17, z));
  const table = sample(...yardToWorld(...YARD_DRESSING.table.at));
  const basin = sample(1.45, 0.6);
  const roof = sample(TERRACE.x, (HALL.wall + HALL.door) / 2);
  if (roof.cm < 500) problems.push('Rain reached the hall through its roof at ' + roof.cm + ' cm');
  lines.push('Rain contact in cm, lid ' + lid.cm + ', table ' + table.cm + ', fountain ' + basin.cm);
  if (lid.cm < 84 || lid.water || mouth.water !== 128) problems.push('Rain missed the lid or the barrel opening');
  if (table.cm < 77 || table.cm > 92) problems.push('Rain missed the mending table');
  if (basin.water !== 255 || basin.cm !== 57) problems.push('Rain missed the fountain water');
}

/** A glancing view along the square toward the two lamps on the hall steps. */
export function wetSquare() {
  G.camera.position.set(4.1, 0.94, 4.8);
  G.camera.lookAt(new Vec3(2.8, 0.28, -0.3));
  G.camera.updateMatrixWorld(true);
}

/** The same overcast close-up when the downpour starts and after the hair has soaked through. */
export function rainHair(lab: Lab, moments: Pictured[], label: string) {
  const head = grownOn(G.player.model)!;
  const centre = G.player.model.joints!.head.getWorldPosition(new Vec3());
  centre.y += 0.13;
  const near = G.camera.near;
  G.camera.near = 0.045;
  G.camera.updateProjectionMatrix();
  G.camera.position.copy(centre).add(new Vec3(0.55, 0.2, -0.21));
  G.camera.lookAt(centre);
  G.camera.updateMatrixWorld(true);
  try {
    head.seenFrom(0.62);
    drawNow(lab);
    moments.push({ label: 'hair-' + label, tiles: [tileOf(label, drawFrame(lab))], notes: [] });
  } finally {
    G.camera.near = near;
    G.camera.updateProjectionMatrix();
  }
  return head.expression.wetHair ?? 0;
}

/** Check actual door travel as well as the sound mix. Other voices in the room cancel out. */
export async function rainAtHome(lab: Lab, choose: (index: number) => void, lines: string[], problems: string[]) {
  const wet = () => grownOn(G.player.model)?.expression.wetHair ?? 0;
  const before = wet();
  await goInto(lab, 'home');
  try {
    await lab.settle(80);
    const inside = wet(), rainy = heldVoices();
    if (!(inside > 0 && inside < before)) problems.push('Hair did not dry gradually in the Homestead');
    if (G.arena.rainAt(G.player.pos.x, G.player.pos.z)) problems.push('Rain fell through the Homestead roof');
    choose(1);
    await lab.step(3);
    const clear = heldVoices();
    choose(5);
    await lab.step(3);
    if (rainy !== clear + 1 || heldVoices() !== rainy) problems.push('Rain inaudible in the Homestead');
    lines.push('Homestead rain voices ' + (rainy - clear) + ', hair ' + before.toFixed(2) + ' to ' + inside.toFixed(2));
  } finally {
    await goInto(lab, undefined);
  }
  if (G.arena.room) problems.push('Did not leave the Homestead');
}

/** Fixed close-ups of the half-open barrel and the paving facing the eastern bench. */
export function rainCamera(view: 'barrel' | 'bench') {
  if (view === 'barrel') {
    const [x, z] = yardToWorld(3.82, -5.92);
    const [tx, tz] = yardToWorld(2.94, -6.95);
    G.camera.position.set(x, 1.8, z);
    G.camera.lookAt(new Vec3(tx, 0.68, tz));
  } else {
    G.camera.position.set(3.6, 1.38, 4.6);
    G.camera.lookAt(new Vec3(6.9, 0.23, 1.53));
  }
  G.camera.updateMatrixWorld(true);
}

/** Seconds from the first frame and the stop to select at that time. */
export const RAIN_PREVIEW = [
  { at: 0, index: 1 },
  { at: 0.5, index: 3 },
  { at: 3, index: 4 },
  { at: 6, index: 5 },
  { at: 9.5, index: 1 },
] as const;

const SHELTER = [{ at: 11, index: 5 }, { at: 13, index: 5 }, { at: 16, index: 1 }] as const;

/** A second shot, the same continuing shower heard inside and out. The cut skips loading the room. */
export async function shelterFilm(lab: Lab, choose: (index: number) => void, moments: Pictured[]) {
  holdHour(0);
  await goInto(lab, 'home');
  await lab.settle(45);
  for (const [i, stop] of SHELTER.entries()) {
    choose(stop.index);
    if (i === 1) {
      await goInto(lab, undefined);
      await lab.settle(280);
    }
    const until = SHELTER[i + 1]?.at ?? 17.5;
    for (let frame = stop.at * 30; frame < until * 30; frame++) {
      await lab.step(2);
      if (i > 0) rainCamera('bench');
      moments.push(frameDrawn(lab, 'shelter-' + frame, 720));
    }
  }
}

/** Play the continuous voice through the slider changes, then start a second shower under cover. */
export async function rainPreview(context: OfflineAudioContext): Promise<void> {
  const listen = audio.rainSound();
  const timeline = [...RAIN_PREVIEW, ...SHELTER];
  for (const { at, index } of timeline) {
    if (at === 0) continue;
    void context.suspend(at).then(() => {
      listen(weather.WEATHER[index].sky?.rain ?? 0, at === 11 ? 1 : 0);
      return context.resume();
    });
  }
}
