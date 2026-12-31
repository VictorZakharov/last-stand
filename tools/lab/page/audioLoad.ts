import { audioContext, effectsOutput, sfx } from '../../../src/core/audio';
import { musicShown } from '../../../src/core/music';
import { particles } from '../../../src/fx/particles';
import { G } from '../../../src/state';
import { tapAudio } from './audioLoadTap';
import { realWait, type Lab, type Report } from './lab';
import { Ears } from './musicTap';
import { Color } from './sceneApi';

const FRAME_MS = 50;
const STRESS_FRAMES = 40;
const PARTICLES_PER_FRAME = 120;
const PARTICLE_COLOR = new Color(0x8baeee);
const SILENCE_DB = -90;

/** Feed burst requests in the same task as a rendered frame, as co-op and hit processing can do. */
function drawParticles(): void {
  const { x, y, z } = G.player.pos;
  for (let i = 0; i < PARTICLES_PER_FRAME; i++) {
    particles.glow.spawn({
      x: x + Math.random() * 12 - 6, y: y + Math.random() * 3, z: z + Math.random() * 12 - 6,
      size: 0.25, life: 0.8, color: PARTICLE_COLOR,
    });
  }
}

/** Check the audio graph under load. */
export async function checkAudioLoad(lab: Lab): Promise<Report> {
  const ctx = audioContext();
  if (!ctx) throw new Error('lab: the game has no audio context');
  await lab.press('KeyJ');
  for (let attempt = 0; ctx.state !== 'running' && attempt < 20; attempt++) await realWait(FRAME_MS);
  if (ctx.state !== 'running') throw new Error('lab: live audio did not unlock');
  const ears = new Ears(), effects = new Ears();
  const clock = window.__labClock;
  const originalFrame = clock.frame, wasDrawing = lab.drawing;
  let endLance: (() => void) | undefined;
  let tap: ReturnType<typeof tapAudio> | undefined;
  try {
    // Give the lobby track time to decode and begin. Judge samples on its actual output node.
    let music = false;
    for (let attempt = 0; !music && attempt < 60; attempt++) {
      await lab.step(8);
      ears.follow(musicShown());
      await realWait(FRAME_MS);
      music = [...ears.levels().values()].some((level) => level > SILENCE_DB);
    }
    if (!music) throw new Error('lab: no audible lobby track before load');

    tap = tapAudio(ctx);
    endLance = sfx.lance();
    if (!endLance) throw new Error('lab: the held Void Lance did not start');
    // Keep the same drone alive across Escape. Read the effects mix after
    // the hall, leaving time for the fade and a fresh analyser window.
    effects.follow([
      { id: 'combat', output: effectsOutput('combat') },
      { id: 'effects', output: effectsOutput('effects') },
    ]);
    const level = (id = 'combat') => effects.levels().get(id) ?? -200;
    await realWait(350);
    const before = level();
    await lab.step(1, () => ({ keys: ['escape'] }));
    if (!G.paused) throw new Error('lab: Escape did not pause the held lance');
    await lab.step(1);
    await realWait(350);
    const paused = level(), menu = level('effects');
    const musicInPause = [...ears.levels().values()].some((db) => db > SILENCE_DB);
    const beforeClick = tap.started;
    sfx.click();
    const clicked = tap.started > beforeClick;
    await realWait(70);
    const click = level('effects');
    await lab.step(1, () => ({ keys: ['escape'] }));
    if (G.paused) throw new Error('lab: Escape did not resume the held lance');
    await realWait(350);
    const resumed = level();

    lab.drawing = true;
    clock.frame = FRAME_MS;
    let heardFrames = 0, skippedImpacts = 0, peakParticles = 0;
    let hurtSources = 0;
    for (let frame = 0; frame < STRESS_FRAMES; frame++) {
      const began = clock.realNow();
      // Let a few impacts through before the overlapping spell bursts begin.
      if (frame > 0 && frame % 4 === 0) sfx.nova();
      const beforeImpact = tap.started;
      sfx.boltBurst(true);
      if (tap.started === beforeImpact) skippedImpacts++;
      if (frame === 14) {
        const beforeHurt = tap.started;
        sfx.hurt();
        hurtSources = tap.started - beforeHurt;
      }
      drawParticles();
      await lab.step(1);
      peakParticles = Math.max(peakParticles, particles.glow.count);
      await realWait(Math.max(0, FRAME_MS - (clock.realNow() - began)));
      if ([...ears.levels().values()].some((level) => level > SILENCE_DB)) heardFrames++;
    }
    endLance();
    endLance = undefined;
    await realWait(1500);
    const feedback = tap.feedback;
    const beforeRecovery = tap.started;
    sfx.boltBurst(true);
    const recovered = tap.started > beforeRecovery;
    const problems: string[] = [];
    if (before <= SILENCE_DB || resumed <= SILENCE_DB) problems.push('the lance was silent outside pause');
    if (paused > SILENCE_DB) problems.push('the held lance leaked into pause');
    if (!clicked || click <= SILENCE_DB || !musicInPause) problems.push('pause silenced the UI click or the music');
    if (peakParticles < PARTICLES_PER_FRAME * 2) problems.push('the particle fixture never accumulated');
    if (tap.peak < 40 || tap.peak > 120) problems.push(`unexpected overlapping sources: ${tap.peak}`);
    if (skippedImpacts === 0 || skippedImpacts === STRESS_FRAMES) problems.push('the detail limit was not exercised');
    if (hurtSources !== 2) problems.push('the hurt cue lost a layer under load');
    if (heardFrames !== STRESS_FRAMES) problems.push('the music output went silent during the fixture');
    if (feedback !== 0) problems.push(`${feedback} finished flangers stayed connected`);
    if (!recovered) problems.push('an impact did not play after the overlapping sounds ended');
    return {
      text: [
        `held lance before / paused / resumed: ${
          [before, paused, resumed].map(db => db.toFixed(1)).join(' / ')
        } dB, mix ${
          menu.toFixed(1)
        }, click ${
          click.toFixed(1)
        } dB`,
        `20 FPS fixture, ${peakParticles} peak particles, ${tap.peak} peak overlapping audio sources`,
        `${skippedImpacts}/${STRESS_FRAMES} redundant bursts skipped, hurt cue kept ${hurtSources}/2 sources`,
        `music output active on ${heardFrames}/${STRESS_FRAMES} samples, ${feedback} flangers left after release`,
        `impact after the load: ${recovered ? 'played' : 'missing'}`,
      ].join('\n'),
      problems,
    };
  } finally {
    endLance?.();
    tap?.remove();
    effects.remove();
    ears.remove();
    clock.frame = originalFrame;
    lab.drawing = wasDrawing;
  }
}
