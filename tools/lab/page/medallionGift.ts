// The real conversation, the salver in Hollis's hands and the artifact card.
import type { Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { TUNE } from '../../../src/engine/globals';
import { SKIP_HOLD } from '../../../src/ui/holdToSkip';
import { CHALLENGE_IDS } from '../../../src/data/challenges';
import { TRIAL } from '../../../src/data/trials';
import { enterRoom } from '../../../src/game/rooms';
import { recordTrial } from '../../../src/game/trials';
import { challengeEnergyBonus } from '../../../src/game/challengeReward';
import { villageObject } from '../../../src/game/village';
import { talkAnswerable } from '../../../src/ui/screens/talk/talk';
import { artifactOpen, closeArtifact } from '../../../src/ui/screens/artifact/artifact';
import { FILM_SECONDS, handOverOn, lightsAt } from '../../../src/ui/screens/artifact/handOver';
import { hollisHandInTalkMark } from '../../../src/ui/houseMarks';
import { heldMedallionAt } from '../../../src/world/trophies/medallion';
import { shownBox, wordsCut } from '../../../src/ui/kit/press';
import { Vec3, type Mesh, type Node } from './sceneApi.ts';
import { stand, useByE } from './houses';
import { headDrawn } from './headDrawn';
import { HeadRoom } from './headRoom';
import { Lids } from './lids';
import { handPoints } from './scholar';
import { vaultSounds } from '../../../src/core/sounds/vault';
import { VAULT } from '../../../src/data/vault';
import { ledgerScore } from '../../../src/core/ledgerScore';
import { playInto } from '../../../src/core/audio';
import { wavBytes } from './soundMeasure';
import { base64Of } from './sound';
import { drawnCanvas } from './pixels';
import { frameRect, render } from '../../../src/core/renderer';
import { builtRoom } from './roomFrame';
import { wearGrown } from './wearGrown';

/** The subtitles and controls are drawn by the engine. Copy it directly, without asking the browser
 *  to composite and send the whole window through DevTools for every frame. */
function camera(lab: Lab) {
  const canvas = document.createElement('canvas');
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  const context = canvas.getContext('2d', { alpha: false })!;
  return () => {
    const drawing = lab.drawing;
    lab.drawing = true;
    try {
      render();
      const { left, top, width, height } = frameRect();
      context.drawImage(drawnCanvas(), left, top, width, height, 0, 0, innerWidth, innerHeight);
      return canvas.toDataURL('image/jpeg', 0.94).split(',')[1];
    } finally {
      lab.drawing = drawing;
    }
  };
}

/** Check the middle of both movements without the voice, score or end stops masking a silent cue. */
async function vaultTrack() {
  const rate = 44100, offline = new OfflineAudioContext(2, rate * 9, rate);
  const restore = playInto(offline);
  try {
    const fx = vaultSounds();
    for (const t of [VAULT.cover.at, VAULT.dial, VAULT.door.at, VAULT.lift.at]) {
      void offline.suspend(t).then(() => {
        fx.play(t);
        return offline.resume();
      });
    }
    const audio = await offline.startRendering();
    for (const { at, duration } of [VAULT.door, VAULT.lift]) {
      const middle = audio.getChannelData(0).subarray((at + 0.3 * duration) * rate, (at + 0.7 * duration) * rate);
      if (!middle.some(sample => Math.abs(sample) > 0.005)) throw new Error(`silent vault movement at ${at}s`);
    }
    return base64Of(wavBytes([audio.getChannelData(0), audio.getChannelData(1)], rate));
  } finally {
    restore();
  }
}

/** Render the same score and latch cues on the film's clock, independent of capture speed. */
async function soundtrack(count: number) {
  const rate = 44100;
  const offline = new OfflineAudioContext(4, rate * (FILM_SECONDS + 1), rate);
  // Keep the identical dialogue and effects to audition alternate music against the same pictures.
  const music = offline.createChannelSplitter(2), stems = offline.createChannelMerger(4);
  music.connect(stems, 0, 2);
  music.connect(stems, 1, 3);
  stems.connect(offline.destination);
  const restore = playInto(offline);
  try {
    const score = ledgerScore(offline, music);
    await score.ready;
    for (let frame = 1; frame <= FILM_SECONDS * 20; frame++) {
      const t = frame / 20;
      void offline.suspend(t).then(() => {
        if (t === FILM_SECONDS) score.stop();
        else score.play(t, lightsAt(t, count));
        return offline.resume();
      });
    }
    const audio = await offline.startRendering();
    if (score.lightCues !== count) throw new Error(`expected ${count} stone cues, heard ${score.lightCues}`);
    // Sustained strings before the first click distinguish the song from the effects alone.
    const intro = audio.getChannelData(2).subarray(rate * 2, rate * 3);
    if (!intro.some(sample => Math.abs(sample) > 0.005)) throw new Error('missing medallion music');
    const speech = [audio.getChannelData(0), audio.getChannelData(1)];
    if (!speech[0].subarray(rate, rate * 2).some(sample => Math.abs(sample) > 0.01))
      throw new Error('missing Hollis dialogue');
    const mix = speech.map((channel, i) => {
      const song = audio.getChannelData(i + 2);
      return channel.map((sample, j) => sample + song[j]);
    });
    return { score: base64Of(wavBytes(mix, rate)), dialogue: base64Of(wavBytes(speech, rate)) };
  } finally {
    restore();
  }
}

/** the moments his face is on the screen, and of those the silences */
const FACED: readonly string[] = ['forty', 'keeper', 'chuckle', 'chuckleEnd', 'light', 'quiet'];
const SILENT: readonly string[] = ['keeper', 'chuckleEnd', 'quiet'];
/** his face there: how far down his lids are between blinks at most, and how far open his mouth is at most in a silence
 *  and at least in a vowel (a chuckle between the two) */
const FACE = { lids: 0.5, laughing: 0.65, shut: 0.04, open: 0.35 };

/** What is wrong with his face at the moment `name`. */
function faceWrong(
  name: string,
  { open, blink }: { open: number; blink: number },
  blinking: boolean,
  lines: string[]
): string[] {
  const line = `${name}: mouth ${open.toFixed(2)} open, lids ${blink.toFixed(2)} down`,
    wrong: string[] = [];
  lines.push(line);
  const lowest = name.startsWith('chuckle') ? FACE.laughing : FACE.lids;
  if (blink > lowest && !blinking) wrong.push(`${line}: his eyes are nearly shut, and he isn't blinking`);
  if (SILENT.includes(name) ? open > FACE.shut : open < (name === 'chuckle' ? FACE.shut : FACE.open)) {
    wrong.push(`${line}: not the mouth of what he says`);
  }
  return wrong;
}

/** Walk through the real claim, from the hidden vault to the final energy bonus. `finest`: him in all he's drawn in
 *  close to on High, as a film of him should be (else the coarsest, which the lab's pages grow by themselves). */
export async function medallionGift(
  lab: Lab,
  count: number,
  canary: boolean,
  film = false,
  skip = false,
  preview = false,
  finest = false
): Promise<Report & { score?: string; dialogue?: string; vaultFx?: string; frames?: string[] }> {
  if (!Number.isInteger(count) || count < 1 || count > CHALLENGE_IDS.length) {
    throw new Error('Choose a valid number of clears');
  }
  const moments: Pictured[] = [], problems: string[] = [], lines: string[] = [];
  if (!preview) {
    for (const id of CHALLENGE_IDS.slice(0, count)) recordTrial(id, 'crypt', 100, true, TRIAL.gauntlet.waves, 20);
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  await lab.reduceMotion(skip);
  if (!preview) enterRoom('library');
  // A cold boot still has the room to build and Hollis to seat. Give their work browser frames.
  const deadline = window.__labClock.realNow() + 30000;
  while (G.arena.room !== 'library') {
    if (window.__labClock.realNow() >= deadline) throw new Error('library never opened');
    await lab.step(1);
    await window.__labClock.realFrame();
  }
  const room = builtRoom('library'), rounds = room.rounds?.();
  if (rounds) rounds.hold = true;
  // (put on as in the game: as for his picture, he never blinks)
  if (finest) lines.push(await wearGrown(lab, 'hollis', room.folk!()!.worn, problems) ?? 'no head is grown here');
  if (!preview) {
    const him = villageObject('scholar')!;
    await stand(lab, him.stand, Math.atan2(him.at[0] - him.stand[0], him.at[1] - him.stand[1]));
    await useByE(lab, him, problems);
  }
  await lab.until(talkAnswerable, 600, 'Hollis never offered his gift');
  const replies = document.querySelectorAll<HTMLButtonElement>('#talk .tk-reply');
  const take = [...replies].find(button => button.textContent?.includes('Take the medallion'));
  if (!take) throw new Error('No medallion reply');
  await lab.step(40);
  const gift = room.group.getObjectByName('library medallion')!;
  const vault = room.group.getObjectByName('Hollis vault')!;
  const door = vault.getObjectByName('vault door')!;
  const wheel = vault.getObjectByName('vault wheel')!;
  const rails = vault.getObjectByName('vault rails')!;
  const tray = gift.getObjectByName('velvet salver')!;
  const disc = gift.getObjectByName('medallion')!;
  const scholar = room.folk!()!, actor = scholar.root;
  const hands = ['L', 'R'].map(side => actor.getObjectByName('scholar hand' + side)!);
  const eyes: Node[] = [];
  scholar.head.traverse(part => {
    if (part.name === 'eye') eyes.push(part);
    if ((part as Mesh).isMesh && part.castShadow)
      problems.push(`moving head in the room's static shadow: ${part.name}`);
  });
  if (gift.visible || vault.visible) problems.push('vault or gift shown before acceptance');
  const snap = async (name: string) => {
    // Keep the longest subtitles and the reward in high-resolution comparisons. Check every beat below.
    const pixels = innerWidth * innerHeight * devicePixelRatio ** 2;
    if (pixels > 4000000 && !['close', 'blessing', 'card'].includes(name)) return;
    // (his face at the moment it's read: a settled picture steps the scene on, and his lids and lips are elsewhere)
    const label = `gift-${count}-${name}`;
    moments.push(FACED.includes(name) ? await lab.screenNow(label) : await lab.screen(label));
  };
  await snap('offer');
  // (his head is heavy, and what's read of it is his pose: drawn on every frame, the half minute took over five)
  const { drawing } = lab;
  if (!film) lab.drawing = false;
  take.click();
  const start = performance.now();
  // (his face's: the vowel of "forty", the silence after "winters", the chuckle and the silence after it, the "a" of
  // "medallion", the vowel of "light" and the silence after his last word, each heard in his recording)
  const shots = [
    ['forty', 680],
    ['keeper', 1830],
    ['ledger', 2500],
    ['lock', 4100],
    ['twist', 4680],
    ['unlocked', 5170],
    ['pull', 5300],
    ['swing', 5690],
    ['tip', 5900],
    ['vault', 7060],
    ['chuckle', 7440],
    ['chuckleEnd', 8030],
    ['reach', 8900],
    ['medallion', 10610],
    ['palms', 10900],
    ['push', 12300],
    ['dark', 13700],
    ['spark', 14850],
    ['close', 18600],
    ['blessing', 20800],
    ['take', 23160],
    ['extend', 23500],
    ['offered', 24030],
    ['give', 24700],
    ['light', 25330],
    ['quiet', 25800],
  ] as const;
  const overlay = document.getElementById('hollis-scene')!;
  const words = overlay.querySelector('[aria-live]')!;
  const stones = (gift.getObjectByName('medallion lights') as Mesh).geometry;
  const frames: string[] = [];
  const shoot = film ? camera(lab) : null;
  // (the canary never lets him blink)
  const lids = new Lids(() => Math.min(scholar.worn.face.blink, canary ? 0.8 : 1));
  const advance = async (until: number) => {
    if (!shoot) {
      await lab.until(() => {
        const played = performance.now() - start;
        lids.read(played / 1000);
        return played >= until;
      }, 400, 'handover stalled');
      return;
    }
    while (frames.length * 50 < until) {
      await lab.step(frames.length ? 3 : 1);
      frames.push(shoot());
      if (frames.length % 40 === 0) await window.__labProgress?.(`Hollis film ${frames.length} frames`);
    }
  };
  // Measure the hands and tray separately so moving the camera or the prop alone cannot pass.
  const offering = [...hands, tray];
  const before = offering.map(() => new Vec3()), lens = new Vec3();
  let seated = 0;
  const firstStone = new Vec3();
  // (its two shots of his face alone: from the desk on it is his hands and the medallion that are framed)
  const headRoom = new HeadRoom((shape) => Math.max(1, 0.96 / shape));
  for (const [name, time] of shots) {
    await advance(time);
    await window.__labProgress?.(`the medallion: ${name}`);
    if (canary && name === 'close') disc.position.y += 0.04;
    if (canary && name === 'give') gift.position.y += 0.012;
    const target = heldMedallionAt(new Vec3())!;
    const offset = G.camera.position.clone().sub(target);
    if (name === 'spark') firstStone.copy(offset);
    const at = target.project(G.camera);
    if (name === 'close') {
      const travel = offset.distanceTo(firstStone);
      lines.push(`stone arc: ${Math.round(travel * 1000)} mm`);
      if (travel < 0.035 || travel > 0.09 || Math.max(Math.abs(at.x), Math.abs(at.y)) > 0.25)
        problems.push('stone arc missing or off centre');
    }
    tray.updateWorldMatrix(true, false);
    rails.updateWorldMatrix(true, false);
    if (tray.worldToLocal(disc.getWorldPosition(new Vec3())).length() > 1)
      problems.push(`${name}: disc detached from the velvet`);
    // In the tray's frame the feet are 19 mm below the cushion. Check contact on both sides.
    if (name === 'vault' && Math.abs(tray.worldToLocal(rails.getWorldPosition(new Vec3())).y + 19) > 1)
      problems.push('tray off the rails');
    if (time >= 8900) {
      // Read the posed skin under the flat base, independent of the wrist
      // offset used to carry it. Fingers alone must not count as support.
      const skin = handPoints(scholar), toTray = tray.matrixWorld.clone().invert();
      for (const [i, hand] of hands.entries()) {
        const toWrist = hand.matrixWorld.clone().invert();
        const centre = tray.worldToLocal(hand.localToWorld(new Vec3(0, -0.055, 0)));
        let high = -Infinity, pad = -Infinity;
        const local = new Vec3();
        for (const p of skin[i]) {
          local.copy(p).applyMatrix4(toWrist);
          p.applyMatrix4(toTray);
          if (p.x * p.x + p.z * p.z > 82 ** 2) continue;
          high = Math.max(high, p.y);
          if (local.y < -0.03 && local.y > -0.085 && Math.abs(local.x) < 0.03) pad = Math.max(pad, p.y);
        }
        const gap = -19 - pad, through = high + 19;
        const contact = `${name} ${hand.name}: palm gap ${gap.toFixed(1)}, skin through base ${
          through.toFixed(1)
        }, centre ${
          centre.x.toFixed(1)
        }/${
          centre.z.toFixed(1)
        } mm`;
        if (name === 'reach' || name === 'give') lines.push(contact);
        if (gap > 3 || through > 5 || Math.abs(centre.z) > 12 || Math.abs(centre.x) > (name === 'reach' ? 70 : 57))
          problems.push(contact);
      }
    }
    if (canary && name === 'give') gift.position.y -= 0.012;
    if (name === 'take') {
      lens.copy(G.camera.position);
      offering.forEach((part, i) => part.getWorldPosition(before[i]));
    }
    if (time > 23160) {
      const advance = offering.map((part, i) =>
        before[i].distanceTo(lens) - part.getWorldPosition(new Vec3()).distanceTo(lens));
      lines.push(`${name} reach L/R/tray: ${advance.map(d => Math.round(d * 1000)).join('/')} mm`);
      if (lens.distanceTo(G.camera.position) > 0.005) problems.push(`${name}: lens followed the tray`);
      if (advance.some(d => name === 'extend' ? d < 0.06 || d > 0.19 : d < 0.19))
        problems.push(`${name}: both hands must reach out on Take it and hold`);
    }
    if (canary && name === 'close') disc.position.y = 0;
    const lit = stones.drawRange.count * CHALLENGE_IDS.length / stones.attributes.position.count;
    const line = shownBox(words);
    lines.push(`${name}: ${at.x.toFixed(2)}, ${at.y.toFixed(2)} / ${lit} lit`);
    if (wordsCut(words) || !line.width || line.bottom > innerHeight || line.left < 0 || line.right > innerWidth)
      problems.push(`${name}: missing or clipped subtitle`);
    if (G.player.obj.visible || hollisHandInTalkMark()?.label.shown) problems.push(`${name}: hero or prompt in shot`);
    if (!handOverOn() || !vault.visible || !gift.visible || artifactOpen() || challengeEnergyBonus() !== 0)
      problems.push(`${name}: scene missing or reward taken early`);
    if (time >= 7060 && !name.startsWith('chuckle') && (Math.abs(at.x) > 0.9 || Math.abs(at.y) > 0.9))
      problems.push(`${name}: gift out of frame`);
    if (time <= 5170 && door.rotation.x !== 0) problems.push('door opened before the wheel turned');
    if (name === 'lock' && wheel.rotation.y !== 0) problems.push('wheel turned before the grip');
    if (FACED.includes(name)) problems.push(...faceWrong(name, scholar.worn.face, lids.blinking, lines));
    if (['forty', 'keeper', 'chuckle', 'chuckleEnd'].includes(name))
      headRoom.read(headDrawn(scholar.head, scholar.worn), time / 1000);
    if (name === 'chuckle' || name === 'take' || name === 'give') {
      if (eyes.length !== 2) throw new Error('missing eyes');
      for (const eye of eyes) {
        const pos = eye.getWorldPosition(new Vec3());
        const angle = eye.getWorldDirection(new Vec3()).angleTo(G.camera.position.clone().sub(pos));
        pos.project(G.camera);
        if (Math.abs(pos.x) > 0.85 || Math.abs(pos.y) > 0.85) problems.push(`${name}: eyes out of shot`);
        if (name !== 'chuckle' && !(angle < 0.05)) problems.push(`${name}: missed lens by ${angle.toFixed(3)} rad`);
      }
    }
    if (name === 'twist') {
      wheel.updateWorldMatrix(true, false);
      const offset = wheel.worldToLocal(hands[0].localToWorld(new Vec3(0, -0.114, -0.026))).length();
      lines.push(`wheel contact: ${offset.toFixed(1)} mm`);
      if (wheel.rotation.y >= -0.2 || offset > 30) problems.push('wheel missed the turning hand');
    }
    if (name === 'unlocked' && wheel.rotation.y > -1.1) problems.push('wheel did not finish turning');
    if (name === 'pull' || name === 'swing' || name === 'tip') {
      door.updateWorldMatrix(true, false);
      const pull = door.localToWorld(new Vec3(-44, 4, -285));
      const gap = hands[1].localToWorld(new Vec3(0, -0.176, -0.025)).distanceTo(pull) * 1000;
      lines.push(`${name} contact: ${gap.toFixed(1)} mm`);
      if (gap > 30) problems.push(`${name}: missed the brass handle`);
    }
    if (name === 'vault') {
      seated = gift.position.y;
      if (door.rotation.x < 2) problems.push('vault never opened');
    }
    if (name === 'palms' && gift.position.y < seated + 0.14) problems.push('gift never lifted');
    if (name === 'close' && Math.hypot(at.x, at.y) > 0.26) problems.push('close: medallion off centre');
    if (lit !== (time < 14650 ? 0 : name === 'spark' ? 1 : count)) problems.push(`${name}: wrong lights`);
    if (!film) await snap(name);
    // Keep the same pose and lighting while separating the sculpt and the surface maps in the opening close-up. A new
    // frame could move the jaw.
    if (canary && !film && name === 'forty') {
      const { debug, lampShadows, points } = TUNE;
      try {
        TUNE.debug = 2;
        await snap('normals');
        TUNE.debug = 4;
        await snap('plain');
        TUNE.debug = debug;
        TUNE.lampShadows = 0;
        await snap('unshadowed');
        TUNE.points = 0;
        await snap('ambient');
      } finally {
        Object.assign(TUNE, { debug, lampShadows, points });
      }
    }
    if (skip && name === 'vault') {
      await lab.touchDown({ x: innerWidth * 0.6, y: innerHeight * 0.4 });
      await lab.step(25);
      await lab.touchUp();
      await lab.step(1);
      if (!handOverOn() || artifactOpen()) problems.push('short touch skipped the film');
      if (preview) await lab.keyDown('KeyE');
      else await lab.touchDown({ x: innerWidth / 2, y: innerHeight / 2 });
      await lab.step(Math.ceil(SKIP_HOLD * 60) + 2, preview ? () => ({ keys: ['e'] }) : undefined);
      if (preview) await lab.keyUp('KeyE');
      else await lab.touchUp();
      break;
    }
  }
  lab.drawing = drawing;
  headRoom.tell('the medallion', lines, problems);
  if (!film && !skip) lids.tell('the medallion', lines, problems);
  if (film && !skip) await advance(FILM_SECONDS * 1000);
  if (preview) await lab.until(() => !handOverOn(), skip ? 12 : 240, 'replay did not finish');
  else await lab.until(artifactOpen, skip ? 12 : 240, 'no medallion card');
  await lab.step(35);
  if (scholar.worn.face.open > FACE.shut) problems.push('Hollis kept his mouth open after the film');
  if (preview) {
    if (artifactOpen() || challengeEnergyBonus() || G.profile.questChallenges?.done ||
        Object.keys(G.profile.records.trials ?? {}).length) problems.push('replay gave a reward or wrote a clear');
  } else {
    await snap('card');
    if (challengeEnergyBonus() !== count / 100) problems.push('wrong energy bonus');
    closeArtifact();
  }
  await lab.step(4);
  if (vault.visible || gift.visible || !overlay.classList.contains('hidden')) problems.push('scene left behind');
  // (the talk it was asked for in hid him: it's over by the scene's end, so he's back and free to walk)
  if (handOverOn() || !G.player.obj.visible || G.player.idle) problems.push('hero not restored');
  await lab.reduceMotion(reduced);
  const score = film && !skip ? await soundtrack(count) : undefined;
  const vaultFx = score ? await vaultTrack() : undefined;
  return { text: lines.join('\n'), problems, moments, ...score, vaultFx, frames };
}
