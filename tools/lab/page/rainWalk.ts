// Leave the Hall of Heroes through its real door. Record each foot plant and the weather
// the player actually heard, then play those alone into the matching stereo track.
import { playInto } from '../../../src/core/audio';
import { footstep, type BootSound } from '../../../src/core/sounds/footsteps';
import { rainSound } from '../../../src/core/sounds/rain';
import { HALL, TERRACE } from '../../../src/data/village';
import { lookOf } from '../../../src/engine/custom';
import { G } from '../../../src/state';
import type { RainWalk } from '../../../src/world/rainWalk';
import { frameDrawn } from './clipFrame';
import type { Lab, Pictured, Report } from './lab';
import { Mesh, Vec3 } from './sceneApi.ts';
import { base64Of } from './sound';
import { decibels, loudestOf, mono, peakOf, rms, wavBytes } from './soundMeasure';
import { standAt } from './villageShots';

const FPS = 30, RATE = 48000;
interface Frame { cover: number; inside: number; step?: BootSound }

async function listen(frames: Frame[], porch: number, lines: string[], problems: string[]) {
  // Wait for the rain and its hall return to die away before checking for a dry stomp.
  const start = 3, end = start + frames.length / FPS;
  const test = Math.ceil(end) + 4;
  const clock = new OfflineAudioContext(2, (test + 6) * RATE, RATE);
  const restore = playInto(clock);
  try {
    const hear = rainSound();
    const play = ({ cover, inside, step }: Frame) => {
      hear(1, cover, inside);
      if (step) footstep(step);
    };
    play(frames[0]);
    const at = (time: number, fn: () => void) => {
      void clock.suspend(time).then(() => {
        fn();
        return clock.resume();
      });
    };
    frames.forEach((frame, i) => at(start + i / FPS, () => play(frame)));
    at(end, () => hear(0));
    for (let i = 0; i < 15; i++) at(test + i * 0.4, () => {
      footstep({ side: i % 2 ? 1 : -1, force: 1, wet: i >= 5 ? 1 : 0, pool: i >= 10 ? 1 : 0 });
    });
    const audio = await clock.startRendering();
    const full = [audio.getChannelData(0), audio.getChannelData(1)];
    const channels = full.map(c => c.subarray(start * RATE, Math.round(end * RATE)));
    const mixed = mono(channels);
    const room = (until: number) => decibels(rms(mixed, (until - 12) * RATE / FPS, until * RATE / FPS));
    const indoors = room(28), roof = room(porch), outside = room(frames.length);
    lines.push('Hall, portico, square (dB) ' + [indoors, roof, outside].map(x => x.toFixed(1)).join(', '));
    if (!(indoors > -58 && roof > indoors + 3 && Math.abs(roof - outside) < 5)) {
      problems.push('The portico should sound closer to the square than to the hall');
    }
    const isolated = mono(full.map(c => c.subarray(test * RATE)));
    const boots = [0, 2, 4].map(t => decibels(rms(isolated, t * RATE, (t + 2) * RATE)));
    lines.push('Dry, damp and splashing boots alone (dB) ' + boots.map(x => x.toFixed(1)).join(', '));
    if (boots[0] > -110) problems.push('Rain added a footstep on dry ground');
    if (!(boots[1] > -68 && boots[1] < -51)) problems.push('Damp scuff is silent or too loud');
    if (!(boots[2] > boots[1] + 3 && boots[2] < -40)) problems.push('Splash is missing or too loud');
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

/** Follow the local hero from the Hall into the square, with the clip's stereo track and checks. */
export async function rainWalk(lab: Lab, film: boolean, clear: () => void): Promise<Report & { audio: string }> {
  const moments: Pictured[] = [], problems: string[] = [], lines: string[] = [], frames: Frame[] = [];
  const hero = G.player;
  await standAt(lab, TERRACE.x, HALL.inFront - 5, 0, 18.5);
  await lab.settle(360);
  const mesh = G.arena.shownGroup().getObjectByName('passing shower');
  const mix = mesh?.userData.rainWalk as RainWalk | undefined;
  if (!mix || !(mesh instanceof Mesh) || !mesh.visible || Array.isArray(mesh.material)) {
    throw new Error('Missing downpour in the village');
  }
  const shower = lookOf(mesh.material);
  const beads = new Float32Array(12);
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
        shower?.numbers(beads);
        const hit = [4, 8].some(i => beads[i + 3] > 0 && beads[i + 2] < 0.06
          && Math.hypot(beads[i] - hero.pos.x, beads[i + 1] - hero.pos.z) < 1.6);
        if (!hit) problems.push('Splash heard without spray near the foot');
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
      G.camera.position.set(x - 1.86, 0.7, z - 0.56);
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
    const porch = frames.length;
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
    // Walk back over the same puddles after switching to Clear. Keep this check out of the clip.
    clear();
    await lab.settle(40);
    let drySteps = 0;
    last = mix.lastStep;
    hero.walkTo = new Vec3(TERRACE.x, 0, -5.7);
    for (let i = 0; i < 90 && drySteps < 5; i++) {
      await lab.step(2);
      const step = mix.lastStep;
      if (!step || step === last) continue;
      last = step;
      if (step.wet || step.pool || mesh.visible) problems.push('Still stepping in water on clear, dry paving');
      drySteps++;
    }
    hero.walkTo = null;
    lines.push('Clear weather foot contacts ' + drySteps);
    if (drySteps < 5) problems.push('Did not walk back over dry paving');
    const audio = await listen(frames, porch, lines, problems);
    return { moments, problems, audio, text: lines.join('\n') };
  } finally {
    hero.walkTo = null;
    hero.walkShare = share;
  }
}
