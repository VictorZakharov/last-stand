// Leave the Hall of Heroes through its real door. Record each foot plant and the weather
// the player actually heard, then play those alone into the matching stereo track.
import { playInto } from '../../../src/core/audio';
import { footstep, type BootSound } from '../../../src/core/sounds/footsteps';
import { rainSound } from '../../../src/core/sounds/rain';
import { HALL, TERRACE } from '../../../src/data/village';
import { G } from '../../../src/state';
import type { RainWalk } from '../../../src/world/rainWalk';
import { frameDrawn } from './clipFrame';
import type { Lab, Pictured, Report } from './lab';
import { Vec3 } from './sceneApi.ts';
import { base64Of } from './sound';
import { decibels, loudestOf, mono, peakOf, wavBytes } from './soundMeasure';
import { standAt } from './villageShots';

const FPS = 30, RATE = 48000;
interface Frame { cover: number; inside: number; step?: BootSound }

async function listen(frames: Frame[], lines: string[], problems: string[]) {
  const clock = new OfflineAudioContext(2, frames.length * RATE / FPS, RATE);
  const restore = playInto(clock);
  try {
    const hear = rainSound();
    const play = ({ cover, inside, step }: Frame) => {
      hear(1, cover, inside);
      if (step) footstep(step);
    };
    play(frames[0]);
    for (let i = 1; i < frames.length; i++) {
      void clock.suspend(i / FPS).then(() => {
        play(frames[i]);
        return clock.resume();
      });
    }
    const audio = await clock.startRendering();
    const channels = [audio.getChannelData(0), audio.getChannelData(1)];
    const mixed = mono(channels);
    const { peak: amplitude, broken } = peakOf(channels);
    const peak = decibels(amplitude);
    const level = loudestOf(mixed, RATE, 0.25);
    lines.push('Walk peak ' + peak.toFixed(1) + ' dB, loudest quarter second ' + level.toFixed(1) + ' dB');
    if (broken || !(peak < -5 && level > -48)) problems.push('Walk silent or too loud');
    return base64Of(wavBytes(channels, RATE));
  } finally {
    restore();
  }
}

export async function rainWalk(lab: Lab, film: boolean): Promise<Report & { audio: string }> {
  const moments: Pictured[] = [], problems: string[] = [], lines: string[] = [], frames: Frame[] = [];
  const hero = G.player;
  await standAt(lab, TERRACE.x, HALL.inFront - 5, 0, 18.5);
  await lab.settle(360);
  const mesh = G.arena.shownGroup().getObjectByName('passing shower');
  const mix = mesh?.userData.rainWalk as RainWalk | undefined;
  if (!mix || !mesh?.visible) throw new Error('Missing downpour in the village');
  let last = mix.lastStep, maxJump = 0, splashes = 0, wet = 0, dry = 0, point = 0;
  let close = false, splashShot = -1;
  const frame = async (still = false) => {
    await lab.step(2);
    const { cover, inside, lastStep } = mix;
    const previous = frames.at(-1);
    if (previous) maxJump = Math.max(maxJump, Math.abs(inside - previous.inside), Math.abs(cover - previous.cover));
    const step = lastStep === last ? undefined : lastStep;
    if (step) {
      if (still) problems.push('A planted foot repeated while standing');
      if (step.pool > 0.25) {
        splashes++;
        if (splashShot < 0 && close) splashShot = frames.length + 4;
      } else if (step.wet) wet++;
      else dry++;
      lines.push('  ' + (frames.length / FPS).toFixed(2) + 's at z ' + hero.pos.z.toFixed(2)
        + ' wet ' + step.wet.toFixed(2) + ' water ' + step.pool.toFixed(2));
    }
    last = lastStep;
    frames.push({ cover, inside, step });
    if (close) {
      const { x, z } = hero.pos;
      G.camera.position.set(x + 1.07, 0.86, z - 1.64);
      G.camera.lookAt(new Vec3(x, 0.43, z + 0.28));
      G.camera.updateMatrixWorld(true);
    }
    const at = frames.length;
    if (film || at === 15 || at === point || at === splashShot) {
      moments.push(frameDrawn(lab, 'rainwalk-' + at, 720));
    }
  };
  const pause = async (n: number) => {
    point = frames.length + Math.floor(n / 2);
    for (let i = 0; i < n; i++) await frame(i > 9);
    lines.push('  z ' + hero.pos.z.toFixed(2) + ' roof ' + mix.cover.toFixed(2) + ' inside ' + mix.inside.toFixed(2));
  };
  const walk = async (x: number, z: number) => {
    hero.walkTo = new Vec3(x, 0, z);
    for (let i = 0; hero.walkTo && i < 150; i++) {
      await frame();
      if (Math.hypot(hero.pos.x - x, hero.pos.z - z) < 0.08) break;
    }
    hero.walkTo = null;
    if (Math.hypot(hero.pos.x - x, hero.pos.z - z) > 0.52) throw new Error('Did not reach ' + x + ', ' + z);
  };
  const share = hero.walkShare;
  try {
    hero.walkShare = 0.62;
    await pause(34);
    if (mix.inside < 0.95) problems.push('No enclosure inside the hall');
    await walk(TERRACE.x, HALL.beamZ);
    await pause(48);
    if (mix.inside > 0.01 || mix.cover < 0.38) problems.push('Portico missing or mistaken for a closed room');
    await walk(TERRACE.x, -5.7);
    await pause(16);
    if (mix.inside || mix.cover > 0.12) problems.push('Still sheltered in the square');
    close = true;
    await walk(-3.9, 4.5);
    await pause(27);
    lines.push('Dry ' + dry + ', damp ' + wet + ', splashes ' + splashes + ', biggest change ' + maxJump.toFixed(3));
    if (!dry || !wet || !splashes) problems.push('Expected dry, damp and splashing footfalls');
    if (maxJump > 0.2) problems.push('Abrupt change of shelter');
    const audio = await listen(frames, lines, problems);
    return { moments, problems, audio, text: lines.join('\n') };
  } finally {
    hero.walkTo = null;
    hero.walkShare = share;
  }
}
