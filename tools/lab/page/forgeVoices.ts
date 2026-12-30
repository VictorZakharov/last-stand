// Record both sides of the sword delivery. Step the actual round, then replay the calls through the
// game's own effects bus on an offline audio clock. A missing recording must fail even with a caption.
import { forgeDialogue } from '../../../src/audio/forgeRecordings';
import { playInto } from '../../../src/core/audio';
import { stageCamera } from '../../../src/core/renderer';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { FAREWELL, TALK } from '../../../src/world/swordTalk';
import { goInto } from './decorStand';
import type { Lab, Report } from './lab';
import { canvasOf, readOpaque } from './pixels';
import { base64Of } from './sound';
import { wavBytes } from './soundMeasure';

const RATE = 48000, FPS = 30;
type Cue = { frame: number; args: Parameters<typeof forgeDialogue.say> };
type Send = (name: string, index: number, jpeg: string) => Promise<void>;

async function sound(turns: Cue[], frames: number, canary: boolean, problems: string[]): Promise<string> {
  const ctx = new OfflineAudioContext(2, RATE * frames / FPS, RATE);
  const restore = playInto(ctx);
  try {
    await forgeDialogue.warm();
    for (const [i, { frame, args }] of turns.entries()) {
      void ctx.suspend(frame / FPS).then(async () => {
        if (!canary || i !== 1) await forgeDialogue.say(...args);
        await ctx.resume();
      });
    }
    const audio = await ctx.startRendering();
    const channels = [audio.getChannelData(0), audio.getChannelData(1)];
    for (const [i, { frame, args }] of turns.entries()) {
      const next = turns[i + 1]?.frame ?? frames;
      const samples = channels[0].subarray(RATE * frame / FPS, RATE * next / FPS);
      let power = 0;
      for (const v of samples) power += v * v;
      if (!(Math.sqrt(power / samples.length) > .002)) problems.push('Silent recording for ' + args[1]);
    }
    return base64Of(wavBytes(channels, RATE));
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
      const track = await sound(turns, frame, canary, problems);
      if (send && save) await save(name, track);
      summary.push(name + ': ' + frame + ' frames, ' + turns.length + ' voices');
      stageCamera(null, true);
    }
  } finally {
    lab.drawing = drawing;
    forgeDialogue.say = say;
    stageCamera(null, true);
  }
  return { text: summary.join(', '), problems };
}
