// Film the seated hero on the lab clock. Replay the actual sound calls through the
// game's mixer at the frames they fired, independent of GPU readback speed.
import { playInto } from '../../../src/core/audio';
import { CHEERS, GREETINGS, HUMS, NODS, SHAKES, emoteSounds } from '../../../src/core/sounds/emotes';
import { emoteOf } from '../../../src/data/emotes';
import { emoteSpeech } from '../../../src/entities/models/emoteSpeech';
import { toGroup } from '../../../src/entities/models/head';
import { playEmote } from '../../../src/game/emotes';
import { putAway, setTraceConsent, traceConsent } from '../../../src/perf/consent';
import { G } from '../../../src/state';
import { emoteLips } from './emoteLips';
import { grownOn } from '../../../src/entities/models/person/heroHead';
import { filmFrame } from './decorShots';
import type { Lab, Report } from './lab';
import { Quat, Vec3 } from './sceneApi.ts';
import { base64Of } from './sound';
import { wavBytes } from './soundMeasure';
import { part, sitDown } from './uiStates/wordwatch';

const FPS = 30, RATE = 48000;
const gestures = { cheer: CHEERS, think: HUMS, nod: NODS, shake: SHAKES, wave: GREETINGS };
type Cue = { at: number; play: () => void };
type Film = { id: string; frames: string[]; wav: string };

async function mix(cues: Cue[], length: number) {
  const ctx = new OfflineAudioContext(2, length * RATE / FPS, RATE);
  const restore = playInto(ctx);
  try {
    for (const cue of cues) void ctx.suspend(cue.at).then(() => {
      cue.play();
      return ctx.resume();
    });
    const audio = await ctx.startRendering();
    return base64Of(wavBytes([audio.getChannelData(0), audio.getChannelData(1)], RATE));
  } finally {
    restore();
  }
}

/** Film a seated reaction with its sounds on the lab clock. */
export async function reactionFilm(lab: Lab): Promise<Report & { films: Film[]; fps: number }> {
  const films: Film[] = [], problems: string[] = [];
  const sounds = { ...emoteSounds }, drawing = lab.drawing;
  const consent = traceConsent();
  try {
    setTraceConsent('off');
    putAway();
    await lab.reduceMotion(false);
    await lab.step(16);
    sitDown();
    await lab.step(190);
    part('flash').click();
    part('look').click();
    await lab.step(54);
    if (!part('look').classList.contains('active')) throw Error('Room view did not open');
    const { head, root } = G.player.model.joints!;
    /** a second and a half of his face going back to what it was */
    const settle = (): void => { for (let frame = 0; frame < 90; frame++) grownOn(G.player.model)!.frame(1 / 60); };
    const measure = emoteLips(G.player.model);
    const at = head.localToWorld(toGroup(0, 70, 65));
    const from = new Vec3(.06, -.07, 1).applyQuaternion(root.getWorldQuaternion(new Quat()));
    lab.drawing = false;
    for (const id of Object.keys(gestures) as (keyof typeof gestures)[]) {
      const clips = gestures[id];
      await Promise.all(clips.map(clip => clip.want()));
      if (clips.some(clip => !clip.buffer)) throw Error('Missing audio for ' + id);
      const aim = { at, from, distance: id === 'cheer' ? 1.02 : .73, fov: 39 };
      const frames: string[] = [], cues: Cue[] = [];
      let tick = 0;
      emoteSounds.cloth = (...args) => { cues.push({ at: tick / 60, play: () => sounds.cloth(...args) }); };
      emoteSounds[id] = (...args) => { cues.push({ at: tick / 60, play: () => sounds[id](...args) }); };
      if (!playEmote(id)) throw Error('Could not play ' + id);
      let moving = 0, largestGap = 0;
      const opens = id === 'wave' || id === 'cheer';
      const length = Math.ceil((emoteOf(id)!.lasts! + .53) * FPS);
      for (let frame = 0; frame < length; frame++) {
        frames.push(filmFrame(lab, aim, true));
        await lab.step(60 / FPS, () => {
          tick++;
          return {};
        });
        const { moved, open } = measure();
        if (moved > .1 || open > .05) moving++;
        largestGap = Math.max(largestGap, open);
        if (frame % FPS === 0) await window.__labClock.realFrame();
      }
      if (moving < 5 || (opens ? largestGap < .3 : largestGap > .05) || !measure().restored)
        problems.push(id + ' failed to animate and settle (' + moving + ' frames)');
      if (cues.length !== 2) problems.push(id + ' expected one voice and one sleeve');
      films.push({ id, frames, wav: await mix(cues, frames.length) });
      // Also sample every alternate recording on this rig, including a mid-syllable cancellation.
      for (const [take, clip] of clips.entries()) {
        const say = emoteSpeech(G.player.model, clip.buffer!, id, take);
        let counted = 0;
        for (let t = 0; t < clip.buffer!.duration; t += .02) {
          say(t);
          grownOn(G.player.model)!.frame(.02);
          const { moved, open } = measure();
          if (moved > .1 || open > .05) counted++;
        }
        say(clip.buffer!.duration);
        settle();
        if (counted < 5 || !measure().restored) problems.push(id + ' take ' + take + ' did not move and settle');
        say(.14);
        say(-1);
        settle();
        if (!measure().restored) problems.push(id + ' stayed posed after cancellation');
      }
    }
  } finally {
    Object.assign(emoteSounds, sounds);
    setTraceConsent(consent);
    lab.drawing = drawing;
    part('leave').click();
    await lab.reduceMotion(true);
  }
  return { films, fps: FPS, text: 'Seated reactions with audio', problems };
}
