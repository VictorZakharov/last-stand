// Record both sides of the sword delivery. Step the actual round, then replay the calls through the
// game's own effects bus on an offline audio clock. A missing recording must fail even with a caption.
import { forgeDialogue } from '../../../src/audio/forgeRecordings';
import { hush } from '../../../src/audio/speech';
import { playInto } from '../../../src/core/audio';
import { stageCamera } from '../../../src/core/renderer';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { FAREWELL, TALK } from '../../../src/world/swordTalk';
import { goInto } from './decorStand';
import type { Lab, Report } from './lab';
import { canvasOf, readOpaque } from './pixels';
import { base64Of } from './sound';
import { loudestOf, peakOf, rms, wavBytes } from './soundMeasure';

const RATE = 48000, FPS = 30;
type Cue = { frame: number; args: Parameters<typeof forgeDialogue.say> };
type Send = (name: string, index: number, jpeg: string) => Promise<void>;

async function sound(turns: Cue[], frames: number, canary: boolean): Promise<Float32Array[]> {
  const ctx = new OfflineAudioContext(2, RATE * frames / FPS, RATE);
  const restore = playInto(ctx);
  try {
    await forgeDialogue.warm();
    for (const [i, { frame, args }] of turns.entries()) {
      void ctx.suspend(frame / FPS).then(async () => {
        const [who, words, seconds, volume] = args;
        // A quiet but audible first reply used to pass the silence check.
        await forgeDialogue.say(who, words, seconds, canary && i === 1 ? volume * .1 : volume);
        await ctx.resume();
      });
    }
    const audio = await ctx.startRendering();
    return [audio.getChannelData(0), audio.getChannelData(1)];
  } finally {
    forgeDialogue.stop();
    restore();
  }
}

function picture(): string {
  const canvas = canvasOf(readOpaque({ left: 0, top: 0, width: innerWidth, height: innerHeight }));
  return canvas.toDataURL('image/jpeg', .94).split(',')[1];
}

/** Hear the actual deliveries at the anvil and inside the shop. */
export async function forgeVoices(
  lab: Lab, smith: { doing: string }, seek: (doing: string) => void, canary: boolean, send?: Send,
): Promise<Report> {
  const save = (window as Window & { __forgeSound?: (name: string, data: string) => Promise<void> }).__forgeSound;
  const drawing = lab.drawing, say = forgeDialogue.say;
  const problems: string[] = [], summary: string[] = [];
  try {
    for (const name of ['meet', 'farewell']) {
      const meet = name === 'meet', doing = meet ? 'talk' : 'goodbye';
      lab.drawing = false;
      if (!meet) {
        // Odo unlocks the door once he returns. Unloading starts before his walk has finished.
        seek('unload');
        seek('carry');
        lab.drawing = true;
        await goInto(lab, 'merchant');
        // We skip the unloading in game time. The real-time greeting would still mute the farewell.
        hush('shop');
        lab.drawing = false;
      }
      seek(doing);
      const look = meet ? new Vec3(14.48, 1.18, -16.72) : new Vec3(-1.95, 1.18, .84);
      const offset = meet ? new Vec3(2.55, .47, .98) : new Vec3(2.57, .46, .42);
      stageCamera({ pos: look.clone().add(offset), look, fov: 46, glide: Infinity }, true);
      const turns: Cue[] = [];
      let frame = 0;
      forgeDialogue.say = async (...args) => { turns.push({ frame, args }); };
      for (; frame < 600 && smith.doing === doing; frame++) {
        lab.drawing = false;
        await lab.step(1);
        lab.drawing = !!send;
        await lab.step(1);
        if (send) await send(name, frame, picture());
      }
      forgeDialogue.say = say;
      const script = meet ? TALK : FAREWELL;
      if (turns.length !== script.length || turns.some(({ args: [who, line, , gain] }, i) =>
        who !== script[i].who || line !== script[i].line || !(gain > 0))) {
        problems.push(name + ' missed a line: ' + JSON.stringify(turns));
      }
      const channels = await sound(turns, frame, canary);
      const { peak, broken } = peakOf(channels);
      if (broken || peak >= 1) problems.push(name + ' has invalid or clipped audio');
      const levels: number[] = [];
      for (const [i, cue] of turns.entries()) {
        const next = turns[i + 1]?.frame ?? frame;
        const samples = channels[0].subarray(RATE * cue.frame / FPS, RATE * next / FPS);
        const [who, words] = cue.args;
        if (!(rms(samples) > .002)) problems.push('Silent recording for ' + words);
        // Compare speech without counting the pauses between lines against short answers like “Aye”.
        const level = loudestOf(samples, RATE, .4);
        if (who === 'smith') {
          const gap = level - levels[i - 1];
          if (canary && i === 1) {
            if (!(gap < -4)) problems.push('Missed the quiet reply in ' + name);
          } else if (Math.abs(gap) > 4) problems.push(words + ' differs from Odo by ' + gap.toFixed(1) + ' dB');
        }
        levels.push(level);
      }
      if (send && save) await save(name, base64Of(wavBytes(channels, RATE)));
      summary.push(name + ': ' + frame + ' frames, ' + levels.map(level => level.toFixed(1)).join('/') + ' dB RMS');
      stageCamera(null, true);
    }
  } finally {
    lab.drawing = drawing;
    forgeDialogue.say = say;
    stageCamera(null, true);
  }
  return { text: summary.join(', '), problems };
}
