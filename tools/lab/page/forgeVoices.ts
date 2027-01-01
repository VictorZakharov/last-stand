// Record both sides of the sword delivery. Step the actual round, then replay the calls through the
// game's own effects bus on an offline audio clock. A missing recording must fail even with a caption.
import { forgeLevel } from '../../../src/audio/forgeHearing';
import { forgeDialogue } from '../../../src/audio/forgeRecordings';
import { hush, speaking } from '../../../src/audio/speech';
import { playInto } from '../../../src/core/audio';
import { stageCamera } from '../../../src/core/renderer';
import { cartSounds } from '../../../src/core/sounds/cart';
import { forgeSounds } from '../../../src/core/sounds/forge';
import { forgeToWorld } from '../../../src/data/forge';
import { HALL, TERRACE } from '../../../src/data/village';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { pickupNow } from '../../../src/game/swordPickup';
import { G } from '../../../src/state';
import { MARKS } from '../../../src/world/smithLife';
import { FAREWELL, TALK } from '../../../src/world/swordTalk';
import { goInto, goOut } from './decorStand';
import type { Lab, Report } from './lab';
import { canvasOf, readOpaque } from './pixels';
import { base64Of } from './sound';
import { decibels, loudestOf, mono, peakOf, rms, shareAbove, spectrumOf, wavBytes } from './soundMeasure';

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
        const [who, words, seconds, voice] = args;
        // A quiet but audible first reply used to pass the silence check.
        const quiet = canary && i === 1 && voice;
        await forgeDialogue.say(who, words, seconds, quiet ? { ...voice, volume: voice.volume * .1 } : voice);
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

// Ask the game for the same line from different listening positions without advancing the two speakers.
function listens(lab: Lab, [who, words, seconds, voice]: Cue['args']): Cue[] {
  const heard = pickupNow.heard;
  if (!voice || !heard) throw new Error('No speaker for ' + words);
  const [dx, , dz, rightX, rightZ] = voice.offset;
  const pos = lab.player.pos;
  const saved = pos.clone(), floor = lab.player.obj.position.y;
  const positions = [[0, 1.5], [0, 7.5], [-1.5, 0], [1.5, 0], [0, 25]];
  const samples: Cue[] = [];
  const listen = () => {
    samples.push({ frame: (1 + 3 * samples.length) * FPS, args: [who, words, seconds, heard(who)] });
  };
  try {
    for (const [side, ahead] of positions) {
      pos.x = saved.x + dx - side * rightX - ahead * rightZ;
      pos.z = saved.z + dz - side * rightZ + ahead * rightX;
      listen();
    }
    if (!voice.room) {
      lab.player.obj.position.y = TERRACE.high;
      pos.set(TERRACE.x, TERRACE.high, HALL.door + .25);
      listen();
      pos.z = HALL.inFront - 2;
      listen();
      pos.x += 4; // Closer to the forge through the wall, further via the opening.
      listen();
      pos.set(TERRACE.x, TERRACE.high, HALL.daisZ);
      listen();
    }
    return samples;
  } finally {
    pos.copy(saved);
    lab.player.obj.position.y = floor;
  }
}

function treble(pair: Float32Array[]): number {
  return shareAbove(spectrumOf(mono(pair), RATE), 2000);
}

async function checkSpace(
  name: string, samples: Cue[], canary: boolean, problems: string[], summary: string[],
): Promise<void> {
  if (!samples.length) throw new Error('Missing listening positions at ' + name);
  // Plant the old fault by leaving the listener beside the smith.
  if (canary) samples[1].args[3] = samples[0].args[3];
  const audio = await sound(samples, samples.at(-1)!.frame + 3 * FPS, false);
  const ears = samples.map(({ frame }) =>
    audio.map(channel => channel.subarray(frame * RATE / FPS, (frame / FPS + 2.5) * RATE)));
  const [near, far, left, right, beyond, porch, hall, side, dais] = ears;
  if (ears.slice(0, 4).some(pair => !(peakOf(pair).peak > .002))) problems.push(name + ' missing a nearby reply');
  const difference = (a: Float32Array, b: Float32Array) => decibels(rms(a)) - decibels(rms(b));
  const drop = difference(near[0], far[0]);
  const pan = Math.min(difference(left[0], left[1]), difference(right[1], right[0]));
  // A centred mono speaker reaches both ears equally. Only the shop walls add stereo returns.
  const reflections = difference(near[0].map((sample, i) => sample - near[1][i]), near[0]);
  if (canary ? Math.abs(drop) > .1 : drop < 6) problems.push(name + ' distance drop ' + drop.toFixed(1) + ' dB');
  if (pan < 6) problems.push(name + ' lost the speaker’s direction');
  if (name === 'meet' ? reflections > -60 : reflections < -40) problems.push(name + ' wrong room reflections');
  if (peakOf(beyond).peak !== 0) problems.push(name + ' heard beyond the cutoff');
  summary.push(name + ' 1.5 to 7.5 m drop ' + drop.toFixed(1) + ' dB, pan ' + pan.toFixed(1)
    + ' dB, stereo returns ' + reflections.toFixed(1) + ' dB');
  if (name !== 'meet') return;
  const inside = difference(mono(porch), mono(hall)), wall = difference(mono(hall), mono(side));
  const high = treble(hall) / treble(porch);
  if (!(inside > 3 && wall > 1 && rms(mono(side)) > .00001 && high < .5)) {
    problems.push('Expected a muffled voice fading away from the Hall door');
  }
  if (peakOf(dais).peak !== 0) problems.push('Forge still audible at the dais');
  summary.push('Hall entry drop ' + inside.toFixed(1) + ' dB, side wall another ' + wall.toFixed(1)
    + ' dB, treble share ' + (100 * high).toFixed(1) + '% of porch');
}

// Test the anvil's real range as well as the doorway filter. The usual outdoor gate alone
// would silence the hammer less than a metre inside the Hall.
async function work(lab: Lab, z: number): Promise<{ level: number; audio: Float32Array[] }> {
  const pos = lab.player.pos, saved = pos.clone(), floor = lab.player.obj.position.y;
  const ctx = new OfflineAudioContext(2, RATE * 2, RATE);
  const restore = playInto(ctx);
  try {
    lab.player.obj.position.y = TERRACE.high;
    pos.set(TERRACE.x, TERRACE.high, z);
    const [x, at] = forgeToWorld(MARKS.anvil.x, MARKS.anvil.z);
    const level = forgeLevel(x - pos.x, at - pos.z, 21);
    forgeSounds.blow(level, .5);
    const audio = await ctx.startRendering();
    return { level, audio: [audio.getChannelData(0), audio.getChannelData(1)] };
  } finally {
    pos.copy(saved);
    lab.player.obj.position.y = floor;
    restore();
  }
}

function picture(): string {
  const canvas = canvasOf(readOpaque({ left: 0, top: 0, width: innerWidth, height: innerHeight }));
  return canvas.toDataURL('image/jpeg', .94).split(',')[1];
}

// The selection screen replaces the village even though the hero's last outdoor position is still nearby.
async function checkSelection(cue: Cue, problems: string[]): Promise<void> {
  const ctx = new OfflineAudioContext(2, RATE, RATE);
  const restore = playInto(ctx);
  try {
    await forgeDialogue.say(...cue.args);
    if (!forgeDialogue.active) throw new Error('No line playing before hero selection');
    forgeSounds.quench(1);
    cartSounds.clink(1);
    G.arena.showHall(true);
    if (!G.arena.hallShown || forgeDialogue.active || !pickupNow.heard
      || pickupNow.heard('odo') || pickupNow.heard('smith')) problems.push('Forge heard during hero selection');
    const audio = await ctx.startRendering();
    if (peakOf([audio.getChannelData(0), audio.getChannelData(1)]).peak) problems.push('Selection leaked forge sound');
  } finally {
    G.arena.showHall(false);
    forgeDialogue.stop();
    restore();
  }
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
      let positions: Cue[] = [];
      let frame = 0;
      forgeDialogue.say = async (...args) => {
        turns.push({ frame, args });
        if (args[0] === 'smith' && !positions.length) positions = listens(lab, args);
      };
      for (; frame < 600 && smith.doing === doing; frame++) {
        lab.drawing = false;
        await lab.step(1);
        lab.drawing = !!send;
        await lab.step(1);
        if (send) await send(name, frame, picture());
      }
      forgeDialogue.say = say;
      const script = meet ? TALK : FAREWELL;
      if (turns.length !== script.length || turns.some(({ args: [who, line, , voice] }, i) =>
        who !== script[i].who || line !== script[i].line || !voice || voice.room !== (meet ? null : 'merchant'))) {
        problems.push(name + ' missed a line: ' + JSON.stringify(turns));
      }
      const channels = await sound(turns, frame, false);
      const { peak, broken } = peakOf(channels);
      if (broken || peak >= 1) problems.push(name + ' has invalid or clipped audio');
      // The two men stand a metre apart. Compare the takes at equal distance, keeping the scene's acoustics.
      const centred: Cue[] = turns.map(({ frame, args: [who, words, seconds, voice] }) => ({
        frame, args: [who, words, seconds, voice && { ...voice, offset: [0, 0, -1.5, 1, 0] }],
      }));
      const mix = mono(await sound(centred, frame, canary));
      const levels: number[] = [];
      for (const [i, cue] of turns.entries()) {
        const next = turns[i + 1]?.frame ?? frame;
        const samples = mix.subarray(RATE * cue.frame / FPS, RATE * next / FPS);
        const [who, words] = cue.args;
        const actual = channels[0].subarray(RATE * cue.frame / FPS, RATE * next / FPS);
        if (!(rms(actual) > .002)) problems.push('Silent recording for ' + words);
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
      const readings = levels.map(level => level.toFixed(1)).join('/');
      summary.push(name + ': ' + frame + ' frames, ' + readings + ' dB RMS at 1.5 m');
      stageCamera(null, true);
      await checkSpace(name, positions, canary, problems, summary);
      if (meet) {
        const porch = await work(lab, HALL.door + .25), hall = await work(lab, HALL.inFront - 2);
        const dais = await work(lab, HALL.daisZ);
        const high = treble(hall.audio) / treble(porch.audio);
        if (!(porch.level > hall.level && hall.level > 0 && rms(mono(hall.audio)) > .000001 && high < .5)) {
          problems.push('Missing muffled hammer in the Hall');
        }
        if (dais.level || peakOf(dais.audio).peak) problems.push('Hammer audible at the dais');
        summary.push('hammer gain ' + porch.level.toFixed(4) + ' to ' + hall.level.toFixed(4)
          + ', treble share ' + (100 * high).toFixed(1) + '% of porch');
        await checkSelection(turns[0], problems);
      } else {
        await goOut(lab);
        if (speaking() || !pickupNow.heard || pickupNow.heard('odo') || pickupNow.heard('smith')) {
          problems.push('Could not confirm a silent shop from outside');
        }
      }
    }
  } finally {
    lab.drawing = drawing;
    forgeDialogue.say = say;
    stageCamera(null, true);
  }
  return { text: summary.join(', '), problems };
}
