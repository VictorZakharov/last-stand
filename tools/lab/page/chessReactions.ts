// Play the six buttons at the tavern board. GPU readback can take longer than
// a syllable, so queue the game's cues on the same clock that poses the hero.
import { playInto } from '../../../src/core/audio';
import { showPanels } from '../../../src/core/renderer';
import { CHEERS, CLAPS, GREETINGS, HUMS, NODS, SHAKES, emoteSounds } from '../../../src/core/sounds/emotes';
import { emoteOf } from '../../../src/data/emotes';
import { toGroup } from '../../../src/entities/models/head';
import { emotePlaying } from '../../../src/game/emotes';
import { G } from '../../../src/state';
import { filmFrame } from './decorShots';
import { emoteLips } from './emoteLips';
import type { Lab } from './lab';
import { Quat, Vec3 } from './sceneApi';
import { base64Of } from './sound';
import { wavBytes } from './soundMeasure';
import { closeChess, sitAtBoard } from './uiStates/chess';

const FPS = 30, RATE = 48000;
const clips = { wave: GREETINGS, cheer: CHEERS, clap: CLAPS, think: HUMS, nod: NODS, shake: SHAKES };
const button = (selector: string) => document.querySelector<HTMLButtonElement>('#chess ' + selector)!;
type Cue = { tick: number; play: () => void };

async function mix(cues: Cue[], frames: number) {
  const ctx = new OfflineAudioContext(2, frames * RATE / FPS, RATE);
  const restore = playInto(ctx);
  try {
    for (const { tick, play } of cues) void ctx.suspend(tick / 60).then(() => {
      play();
      return ctx.resume();
    });
    const audio = await ctx.startRendering();
    return base64Of(wavBytes([audio.getChannelData(0), audio.getChannelData(1)], RATE));
  } finally {
    restore();
  }
}

export async function reactionsAtBoard(lab: Lab, options: { film: boolean; canary: boolean }) {
  const sounds = { ...emoteSounds }, drawing = lab.drawing;
  const cues: Cue[] = [], frames: string[] = [], readings: string[] = [], problems: string[] = [];
  await sitAtBoard(lab);
  try {
    await lab.step(30);
    button('[data-view="room"]').click();
    await lab.step(140);
    if (!button('[data-view="room"]').classList.contains('on')) throw Error('Missing Room view');
    const { head, root } = G.player.model.joints!;
    const measure = emoteLips(head);
    const at = head.localToWorld(toGroup(0, 70, 65));
    const from = new Vec3(.09, -.06, 1).applyQuaternion(root.getWorldQuaternion(new Quat()));
    lab.drawing = false;
    showPanels(false);
    let tick = 0;
    for (const id of Object.keys(clips) as (keyof typeof clips)[]) {
      await Promise.all(clips[id].map(clip => clip.want()));
      if (clips[id].some(clip => !clip.buffer)) throw Error('Missing audio for ' + id);
      const heard: number[] = [], start = tick;
      emoteSounds.cloth = (...args) => { cues.push({ tick, play: () => sounds.cloth(...args) }); };
      emoteSounds[id] = (near, take) => {
        if (options.canary && id === 'clap' && take === 2) return;
        if (id === 'clap' && Math.abs((tick - start) / 60 - (.54 + .4 * (take ?? 0))) > 1 / 60)
          problems.push('Clap missed palm contact at frame ' + (tick - start));
        heard.push(take ?? -1);
        cues.push({ tick, play: () => sounds[id](near, take) });
      };
      button('.ch-react').click();
      button('[data-emote="' + id + '"]').click();
      if (emotePlaying() !== id) throw Error('Picker missed ' + id);
      const raised = id === 'cheer' || id === 'wave';
      const aim = { at: at.clone(), from, distance: raised ? 1.49 : id === 'clap' ? 1.18 : .73, fov: 39 };
      if (id === 'clap') aim.at.y -= .09;
      if (id === 'wave') aim.at.x -= .12 * from.z;
      let moving = 0, gap = 0;
      const length = Math.ceil((emoteOf(id)!.lasts! + .55) * FPS);
      for (let frame = 0; frame < length; frame++) {
        if (options.film) frames.push(filmFrame(lab, aim, true));
        await lab.step(60 / FPS, () => { tick++; return {}; });
        const lips = measure();
        if (lips.travel > .3) moving++;
        gap = Math.max(gap, lips.gap);
        if (frame % FPS === 0) await window.__labClock.realFrame();
      }
      const opens = id === 'wave' || id === 'cheer';
      if ((id === 'clap' ? moving !== 0 : moving < 5) || (opens ? gap < 2 : gap > .01) || !measure().restored)
        problems.push(id + ' lips did not move or settle as expected');
      const expected = id === 'clap' ? '0,1,2,3,4,5,6' : '0';
      const missing = heard.join() !== expected;
      if (id === 'clap' && options.canary) {
        if (!missing || heard.join() !== '0,1,3,4,5,6') problems.push('Missed a dropped clap');
      } else if (missing) problems.push(id + ' played ' + heard.join() + ', expected ' + expected);
      readings.push(id + ': ' + heard.length + (heard.length === 1 ? ' cue, ' : ' cues, ') +
        moving + ' moving frames, ' + gap.toFixed(1) + ' mm gap');
    }
    const film = options.film && { frames, fps: FPS, wav: await mix(cues, frames.length) };
    return { text: readings.join('\n'), problems, film };
  } finally {
    Object.assign(emoteSounds, sounds);
    showPanels(true);
    lab.drawing = drawing;
    await closeChess(lab);
  }
}
