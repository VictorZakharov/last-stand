// Meet Bertram by E. Watch the real talk card and the staged camera, including both ways of skipping.
import { boxOf, realWait, type Lab, type Pictured, type Report } from './lab';
import { bertramVoice, welcomeLab } from '../../../src/audio/bertramVoice';
import { canvasOf, readOpaque } from './pixels';
import { stand, useByE, viewAs } from './houses';
import { builtRoom } from './roomFrame';
import { toVillage } from './village';
import { touchMode } from './uiTouch';
import { G } from '../../../src/state';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { eyesOf } from '../../../src/entities/models/readPose';
import { BREW_IDS, BREWS, KEEPER_WELCOME } from '../../../src/data/tavern';
import { cameraStaged, faceCamera } from '../../../src/core/renderer';
import { enterRoom } from '../../../src/game/rooms';
import { villageObject } from '../../../src/game/village';
import { drawNow } from './light';
import { checkPrompt, skipByHold } from './sceneHold';
import { headDrawn } from './headDrawn';
import { HeadRoom } from './headRoom';
import { closeTalk, welcomePrompt as skip, talkAnswerable, talkOpen } from '../../../src/ui/screens/talk/talk';

/** How the greeting's lens widens on a narrow screen
 * (src/ui/screens/talk/keeperWelcome.ts), where the commit has it. */
interface Greeting { GREETING_WIDE?: { least: number } }
const GREETING = import.meta.glob<Greeting>('../../../src/ui/screens/talk/keeperWelcome.ts', { eager: true });
const GREETING_WIDE = Object.values(GREETING)[0]?.GREETING_WIDE;

/** how far his mouth is open now, and what it is at least as he speaks and at most as he's silent (`Expression` in
 *  entities/models/person/worn.ts) */
const mouth = (): number => builtRoom('tavern').keeper?.()?.worn.face.open ?? 0;
const MOUTH = { speaks: 0.1, silent: 0.05 };
const caption = () => document.querySelector('#talk .tk-caption div')?.textContent;

/** the frames he's given to finish the task he's on and be sweeping, and then to come to the bar from it */
const SWEEPS_WITHIN = 3600;
const COMES_WITHIN = 900;
/** the frames the talk's camera is given to fly back to the hero as it's left, at 30 a second (its way back takes
 *  0.9 s, `FLIGHT` in src/game/talkCam.ts): E names nothing before it's there, and at 0.8 s the return visit never
 *  opened */
const BACK_FRAMES = 45;

/** What Bertram is doing now: his step's name, and whether he's walking to it. */
function keeperDoing(): { step: string; walking: boolean } {
  const tavern = builtRoom('tavern').tavern?.();
  if (!tavern) throw new Error('Missing tavern');
  return tavern.doing();
}

/**
 * Bertram at the broom as the guest comes in: the longest he takes to reach the bar, his broom put back first. The
 * greeting's looks are judged at the bar, and a fixed wait met him there or still on his way with the broom, by how
 * far his day had gone while the page booted.
 */
async function setSweeping(lab: Lab): Promise<void> {
  builtRoom('tavern').tavern!()!.setTask('sweep');
  await lab.until(() => keeperDoing().step === 'sweep', SWEEPS_WITHIN, 'Bertram never swept');
}

/** Waits for Bertram at the bar, and says how long he took from the guest's coming. */
async function awaitKeeper(lab: Lab, since: number): Promise<string> {
  const atBar = () => keeperDoing().step === 'attend' && !keeperDoing().walking;
  if (!atBar()) await lab.until(atBar, COMES_WITHIN, 'Bertram never came to the bar');
  return `from his sweeping to the bar in ${(G.time - since).toFixed(1)} s`;
}

// Read the drawn eyes, independent of the target passed to the pose. The guest is hidden during the shot.
function guestEyes(): Vec3 {
  const eyes = eyesOf(G.player.model.joints!.head);
  if (eyes.length !== 2) throw new Error('Missing hero eyes');
  return eyes[0].getWorldPosition(new Vec3()).lerp(eyes[1].getWorldPosition(new Vec3()), 0.5);
}

function keeperEyes() {
  const keeper = builtRoom('tavern').keeper?.();
  if (!keeper) throw new Error('Missing keeper');
  const eyes = eyesOf(keeper.joints.head);
  if (eyes.length !== 2) throw new Error('Missing keeper eyes');
  return eyes;
}

function checkGaze(guest: Vec3, when: string, problems: string[], lines: string[], contact = false): void {
  const errors = keeperEyes().map(eye => {
    const from = eye.getWorldPosition(new Vec3());
    const aim = eye.getWorldDirection(new Vec3());
    const degrees = (point: Vec3) => aim.angleTo(point.clone().sub(from)) * 180 / Math.PI;
    return { guest: degrees(guest), lens: degrees(G.camera.position) };
  });
  const miss = Math.max(...errors.map(error => error.guest));
  const lens = Math.max(...errors.map(error => error.lens));
  const report = `${when}: gaze ${miss.toFixed(1)}° off guest, ${lens.toFixed(1)}° from lens`;
  lines.push(report);
  if (!errors.every(e => contact ? e.lens < 3 && e.guest > 8 : e.guest < 3 && e.lens > 8)) problems.push(report);
}

function checkCard(when: string, problems: string[]): void {
  const drinks = document.querySelector('#talk .tk-replies')?.textContent ?? '';
  if (!talkAnswerable() || skip() || mouth() > MOUTH.silent || !cameraStaged() || !G.player.idle || !G.talkEye
    || !BREW_IDS.every(id => drinks.includes(BREWS[id].def.name))) {
    problems.push(`${when}: missing drinks or the talk's camera`);
  }
}

/** The talk left: the camera given back away from the greeting's shot at `eye`, and the hero seen and his own again. */
function checkReturned(eye: Vec3, problems: string[]): void {
  const held = [
    talkOpen() && 'the talk still up',
    cameraStaged() && 'the camera still staged',
    eye.distanceTo(G.camera.position) < 0.1 && 'the camera still at the greeting',
    G.talkEye && 'he still looks for it',
    G.player.idle && 'the hero held still',
    !G.player.obj.visible && 'the hero unseen',
  ].filter(Boolean);
  if (held.length) problems.push(`Never returned to play: ${held.join(', ')}`);
}

/** The caption and the skip's prompt as drawn now, inside the window and clear of each other. */
function checkCaption(lab: Lab, problems: string[]): void {
  drawNow(lab);
  const text = boxOf(document.querySelector('#talk .tk-caption')!);
  checkPrompt(skip(), text, problems);
  if (text.width <= 0 || text.left < 0 || text.right > innerWidth || text.bottom > innerHeight)
    problems.push('Greeting caption outside the window');
}

/** Full scene, repeat visit and skips. The canary forgets the visit just before reopening the card. */
export async function meetKeeper(lab: Lab, options: { canary: boolean; film: boolean }): Promise<Report> {
  const problems: string[] = [];
  const moments: Pictured[] = [];
  const lines: string[] = [];
  const send = (window as Window & {
    __keeperFrame?: (index: number, jpeg: string) => Promise<void>;
  }).__keeperFrame;
  if (options.film && !send) throw new Error('Missing film writer');
  const area = { left: 0, top: 0, width: innerWidth, height: innerHeight };
  let index = 0;
  async function record(): Promise<void> {
    if (!send) return;
    const jpeg = canvasOf(readOpaque(area)).toDataURL('image/jpeg', 0.93);
    await send(index++, jpeg.slice(jpeg.indexOf(',') + 1));
  }
  await toVillage(lab);
  if (send) document.getElementById('dev-tab')?.classList.add('hidden');
  await viewAs(lab, 'third');
  enterRoom('tavern');
  await lab.until(() => G.arena.room === 'tavern', 600, 'tavern never opened');
  const keeper = villageObject('keeper')!;
  await setSweeping(lab);
  const came = G.time;
  await stand(lab, keeper.stand, Math.PI / 2);
  faceCamera(Math.PI / 2);
  await lab.step(160);
  lines.push(await awaitKeeper(lab, came));
  await lab.reduceMotion(false);
  // (the scene is half a minute, and what's read of it is his pose and the card: only a film draws every frame, a
  // caption and a picture their own. Drawn whole, its work on the page passed two minutes on a lent laptop at full
  // load)
  lab.drawing = !!send;
  delete G.profile.talk?.keeper;
  await lab.step(8);
  const place = G.player.pos.clone();
  const guest = guestEyes();
  welcomeLab.fixed = true;
  await useByE(lab, keeper, problems);
  const start = G.time;
  if (!talkOpen() || !cameraStaged() || !skip()) throw new Error('First conversation missed the welcome');
  const eye = G.camera.position.clone();
  const screen = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
  let seen = 0;
  const poses = [[0.56, true], [1.85, false], [3.5, true], [4.4, false], [16.68, true], [20.4, false]] as const;
  let pose = 0;
  const headRoom = new HeadRoom((shape) => Math.max(1, (GREETING_WIDE?.least ?? 0) / shape));
  let frame = 0;
  while (G.time - start < KEEPER_WELCOME.end + 1.4) {
    await record();
    // (his three brews are shown by themselves in the middle of it, 8.35 to 14.84 s: the lens is on the mugs)
    const t = G.time - start;
    if (frame++ % 5 === 0 && cameraStaged() && (t < 8.3 || t > 14.9)) {
      const him = builtRoom('tavern').keeper!()!;
      headRoom.read(headDrawn(him.joints.head, him.worn), t);
    }
    if (pose < poses.length && G.time - start >= poses[pose][0]) {
      const [at, speaking] = poses[pose++];
      const open = mouth(), read = `${at} s: his mouth ${open.toFixed(2)} open`;
      lines.push(read);
      if (speaking ? open < MOUTH.speaks : open > MOUTH.silent)
        problems.push(`${read}, ${speaking ? 'speaking' : 'silent'}`);
    }
    const cue = KEEPER_WELCOME.lines[seen];
    if (cue && G.time - start >= cue.at + 0.65) {
      if (caption() !== cue.words || !cameraStaged() || talkAnswerable()) problems.push(`Bad cue ${seen}`);
      checkCaption(lab, problems);
      if ([0, 1, 2, 8].includes(seen)) checkGaze(guest, `cue ${seen}`, problems, lines, seen !== 2);
      if (options.canary && seen === 2) {
        const eyes = keeperEyes();
        const turns = eyes.map(eye => eye.quaternion.clone());
        const faults: string[] = [];
        for (const eye of eyes) eye.lookAt(G.camera.position);
        checkGaze(guest, 'looking at the lens', faults, []);
        eyes.forEach((eye, index) => eye.quaternion.copy(turns[index]));
        if (!faults.length) problems.push('Looking at the camera went undetected');
        else lines.push('Caught the look at the camera');
      }
      lines.push(`${(G.time - start).toFixed(2)} s  ${caption()}`);
      if (!send) moments.push(await lab.screen(`cue-${seen}`));
      seen++;
      if (!send && seen === KEEPER_WELCOME.lines.length) {
        const sizes = [[1024, 700], [1920, 1080], [844, 390], [1180, 820], [820, 1180], [384, 832], [360, 740]];
        for (const [width, height] of sizes) {
          await lab.showOn({ width, height, ratio: 1 });
          await lab.step(4);
          checkCaption(lab, problems);
        }
        await lab.showOn(screen);
      }
    }
    await lab.step(2);
  }
  if (seen !== KEEPER_WELCOME.lines.length || G.player.pos.distanceTo(place) > 0.02) {
    problems.push('Missing cue or hero moved during the welcome');
  }
  headRoom.tell('the greeting', lines, problems);
  checkCard('natural finish', problems);
  if (!send) moments.push(await lab.screen('drinks'));
  await lab.step(1, () => ({ keys: ['escape'] }));
  for (let frame = 0; frame < BACK_FRAMES; frame++) {
    await lab.step(2);
    await record();
  }
  checkReturned(eye, problems);
  if (!send) {
    // Keep the same light and poses as the return shot, close enough to see the ear roots and collars.
    const head = builtRoom('tavern').keeper!()!.joints.head;
    const at = head.localToWorld(new Vec3(0, 0.055, 0));
    moments.push(lab.picture('keeper', ['left', 'right', 'back'], [], { at, distance: 0.51 }));
    moments.push(lab.picture('guest', ['back', 'right'], [], { focus: 'head', distance: 0.48 }));
  }
  if (send) lines.push(`${index} frames at 30 fps`);
  if (options.canary) delete G.profile.talk?.keeper;
  await useByE(lab, keeper, problems);
  if (options.canary) {
    if (!cameraStaged() || talkAnswerable()) problems.push('Forgotten visit went undetected');
    else lines.push('Caught the repeated greeting');
  } else checkCard('return', problems);
  closeTalk();
  welcomeLab.fixed = false;
  await lab.press('KeyJ');
  const voice = bertramVoice();
  for (let i = 0; i < 60 && voice.time(0) < 0.08; i++) await realWait(20);
  if (voice.time(0) < 0.08) problems.push('Voice failed to decode or play');
  else lines.push('Voice playback advanced independently of the game clock');
  voice.stop();
  welcomeLab.fixed = true;
  await lab.reduceMotion(true);
  await viewAs(lab, 'first');
  for (const by of ['E', 'touch']) {
    const offset = by === 'E' ? -0.62 : 0.62;
    const facing = Math.atan2(1.7, -offset);
    faceCamera(facing);
    await stand(lab, [keeper.stand[0], keeper.stand[1] + offset], facing);
    delete G.profile.talk?.keeper;
    await lab.step(4);
    const visitor = guestEyes();
    if (Math.abs(visitor.z - guest.z - offset) > 0.2) problems.push(`Missed side stand for ${by}`);
    await useByE(lab, keeper, problems);
    if (!skip() || !cameraStaged()) throw new Error(`No greeting for ${by}`);
    const startEye = G.camera.position.clone();
    await lab.step(80);
    checkGaze(visitor, `greeting from ${offset} m`, problems, lines, true);
    await lab.step(250);
    checkGaze(visitor, `drink offer from ${offset} m`, problems, lines);
    if (!send) moments.push(await lab.screen(offset < 0 ? 'left' : 'right'));
    if (G.camera.position.distanceTo(startEye) > 0.001) problems.push('Reduced motion moved the opening shot');
    if (by === 'touch') await touchMode(lab);
    await skipByHold(lab, skip, by === 'touch', problems);
    await lab.step(5);
    checkCard(by, problems);
    closeTalk();
  }
  welcomeLab.fixed = false;
  lines.push('Checked return, first-person reduced motion, E and touch holds');
  return { text: lines.join('\n'), problems, moments };
}
