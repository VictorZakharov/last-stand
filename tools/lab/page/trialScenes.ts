// `lab trialscenes`: the Trials' two scenes built on the Hollis key and the win (`src/game/keyScene.ts`,
// `src/game/victoryScene.ts`), each played as a player plays it and read frame by frame.
// The key scene: the quest taken up by Hollis's reply in the library with the scene not yet seen: the card closes, the
// key shows within its window, its captions come in turn, the page's panels are hidden and the skip prompt shown, the
// camera is smooth (`cutsceneCamera.ts`: no sudden turn or pan), it ends by itself at its length with the panels back,
// the hero free and the quest taken; skipped by E held it ends within the hold; once seen, a second hero (his quest
// forgotten) is handed the key by the talk as before, with no scene; forgotten, it plays again.
// The victory scene: the trial begun and won; the scene follows the win,
// its captions (the skill's own line among them),
// the camera smooth, the Deep's way out reading Ascend, the way back after it; skipped by E held it ends and the way
// back begins. Each is pictured at its shots. `--canary` leaves the cuts unmarked: both must be caught.
import { HeadRoom } from './headRoom';
import type { Lab, Pictured, Report } from './lab';
import { intoChamber } from './intoChamber';
import { cameraCanary, cameraFrames, cameraMotion, cameraSaid, cameraWrong, type CameraMotion } from './cutsceneCamera';
import { holdToSkip } from './sceneSkip';
import { backInChamber, begun, hiddenNow, kept, standBefore, type Seen } from './trialFight';
import { toVillage } from './village';
import { G } from '../../../src/state';
import { drawnCanvas } from './pixels';
import { frameRect, lookBy, settleCamera, viewPitch } from '../../../src/core/renderer';
import { Mesh, Vec3, type Node } from '../../../src/engine/api';
import { libraryHearths, scholarTalk } from '../../../src/world/houses/library';
import { CAMERA } from '../../../src/data/balance';
import { TRIALS_WAVE } from '../../../src/data/sunkenTrials';
import { villageObject } from '../../../src/game/village';
import { intoRoomNow, leaveRoom } from '../../../src/game/rooms';
import { acceptTrials, trialsOf } from '../../../src/game/trialsQuest';
import { discovered, forgetDiscovered } from '../../../src/game/discovered';
import {
  KEY_SCENE, holdKeyScene, keySceneAt, keyScenePlaying, keySceneShot, keyShown, CAPTIONS as KEY_CAPTIONS,
} from '../../../src/game/keyScene';
import { VICTORY, holdVictory, victoryCaptions, victoryPlaying } from '../../../src/game/victoryScene';
import { SCALING } from '../../../src/data/enemies';
import { makeItem } from '../../../src/loot/items';
import type { Enemy } from '../../../src/entities/enemy';
import { winTrialNow, trialUnderway, trialWave } from '../../../src/game/trialFight';
import { captionSaid } from '../../../src/ui/sceneCaption';
import { openTalk, closeTalk, talkNode, talkOpen } from '../../../src/ui/screens/talk/talk';
import { trialsOpen } from '../../../src/ui/screens/trials/trials';
import { wayStep } from '../../../src/game/trialRise';
import { viewSettled } from '../../../src/core/renderer';
import { goAsLoadedWith } from '../../../src/game/pr1286Go';
import { PIPELINES } from '../../../src/engine/pipelinesAside';
import { nextSkillEarned, skillEarnedOpen } from '../../../src/ui/screens/skillEarned/skillEarned';
import { builtRoom } from './roomFrame';
import { trialEyes, type EyeScene } from './trialEyes';

/** `lab trialscenes`' options */
export interface TrialScenesOptions {
  gift?: boolean;
  key?: boolean;
  eyes?: EyeScene;
  canary: boolean;
  stall: boolean;
  film: boolean;
}

/** the longest a frame may take at a cut or anywhere in a scene (ms), by the browser's own clock */
const FRAME_MOST = 100;
/** the stall the `--stall` canary puts into one frame (ms) */
const STALL = 150;
const realNow = (): number => window.__labClock.realNow();

const MOST = 1700, SETTLE = 30;
/** the key scene's shots pictured (s) and the victory's */
const KEY_PICTURES = [1.5, 1.7, 1.9, 2.4, 4.4, 5, 6.3, 7.4, 8.0, 8.7, 11.4, 13.2, 13.9, 16.0, 18.3, 21.0],
  VICTORY_PICTURES = [1.95, 3.6, 4.84, 5.88, 7.3, 9.15];

/** Measure the nearest metal along the fingers from the wrist. Include the
 * compass points beyond the rim, but skip the glow's billboard. */
function keyPastWrist(hand: Node): number {
  const key = G.scene.getObjectByName('key scene key');
  if (!key?.visible) throw new Error('Missing Sunken Key on the open palm');
  key.updateWorldMatrix(true, true);
  const wrist = hand.getWorldPosition(new Vec3());
  const along = new Vec3(0, -1, 0).transformDirection(hand.matrixWorld);
  const point = new Vec3();
  let gap = Infinity;
  for (const part of key.children) {
    if (!(part instanceof Mesh)) continue;
    const pos = part.geometry.attributes.position;
    if (pos.count <= 6) continue;
    for (let i = 0; i < pos.count; i++) {
      point.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(part.matrixWorld);
      gap = Math.min(gap, point.sub(wrist).dot(along));
    }
  }
  return gap;
}

/** Hollis's card opened, and the reply that takes the Trials clicked, as a player clicks it. */
function takeTheKey(): void {
  closeTalk();
  openTalk('scholar');
  const reply = (words: RegExp): HTMLButtonElement | undefined =>
    [...document.querySelectorAll<HTMLButtonElement>('#talk .tk-reply')].find((b) => words.test(b.textContent ?? ''));
  // (his hub, the ruins behind the hall, then the reply that takes the key)
  reply(/ruins behind/)?.click();
  reply(/down there/)?.click();
  reply(/And the key/)?.click();
  const take = reply(/go down/);
  if (!take) throw new Error(`lab: trialscenes: Hollis offers no way to take the key (at "${talkNode()}")`);
  take.click();
}

/** The quest as it stands before the key: the wave reached, nothing taken, nothing discovered, in the library. */
async function inLibrary(lab: Lab): Promise<void> {
  G.profile.records.bestWave = TRIALS_WAVE;
  Object.assign(trialsOf(), { started: false, found: false, touched: false, done: false, key: false, open: false });
  forgetDiscovered();
  if (G.arena.room !== 'library') intoRoomNow('library');
  await lab.step(SETTLE * 3);
}

/** Frames of a scene read, and what was seen along them. */
interface Played {
  motion: CameraMotion; said: Set<string>; keyFrames: number; hidden: boolean; seconds: number;
  /** the longest frame (ms) and its time in the scene (s), and the pipelines first asked for meanwhile */
  slowest: number; slowestAt: number; late: number;
}

/** The stall `--stall` puts in one frame: the browser's thread held. */
let stalling = false;

/** `playing` read frame by frame till its scene and the glide back are over. */
async function read(lab: Lab, playing: () => boolean, keyOf: () => boolean, how = { keys: kept }): Promise<Played> {
  const said = new Set<string>();
  let keyFrames = 0, hidden = false, slowest = 0, slowestAt = 0, last = realNow(), count = 0;
  const late0 = PIPELINES.late;
  const frames = await cameraFrames(
    lab,
    () => {
      const now = realNow();
      if (stalling && count === 300)
        while (realNow() - now < STALL) {
          /* held */
        }
      const took = realNow() - last;
      if (count > 0 && took > slowest) {
        slowest = took;
        slowestAt = count / 60;
      }
      count++;
      const line = captionSaid();
      if (line) said.add(line);
      if (keyOf()) keyFrames++;
      if (playing()) hidden ||= hiddenNow().length > 0;
      last = realNow();
      return playing() || !viewSettled();
    },
    MOST,
    how
  );
  return {
    motion: cameraMotion(frames),
    said,
    keyFrames,
    hidden,
    seconds: frames.length / 60,
    slowest,
    slowestAt,
    late: PIPELINES.late - late0,
  };
}

/** What a scene's frames cost: none over `FRAME_MOST`, no pipeline first asked for while it played. */
function frameLine(name: string, play: Played, problems: string[]): string {
  if (play.slowest > FRAME_MOST)
    problems.push(
      `${name}: a frame took ${play.slowest.toFixed(0)} ms at ${play.slowestAt.toFixed(1)} s (over ${FRAME_MOST})`
    );
  if (play.late > 0) problems.push(`${name}: ${play.late} pipeline(s) first asked for while it played (late)`);
  return `  frames: the longest ${play.slowest.toFixed(0)} ms (at ${play.slowestAt.toFixed(1)} s), ${
    play.late
  } late pipelines`;
}

/** The key scene's captions all seen, in a list of what was said. */
const unseen = (said: Set<string>, lines: readonly { text: string }[]): string[] =>
  lines.map(l => l.text).filter(t => !said.has(t));

/** how the key scene's lens widens on a narrow screen, where the commit has it */
const KEY_WIDE = Object.values(
  import.meta.glob<{ KEY_WIDE?: { least: number } }>('../../../src/game/keyScene.ts', { eager: true }),
)[0]?.KEY_WIDE;
/** the key scene's shots framed on Hollis's face: drawing the key, catching the hero's look, and the two of them */
const FACE_SHOTS = [0, 1, 7];

/** his mouth (`Expression` in entities/models/person/worn.ts): which of his face's moves rounds it, how far open it is
 *  in a vowel and in a laugh at least and in a silence at most, and how round for a "you" */
const MOUTH = { rounds: 8, open: 0.3, laughs: 0.05, shut: 0.05, round: 0.2 };

async function keyScene(lab: Lab, seen: Seen, canary: boolean, stall: boolean): Promise<void> {
  const { lines, problems } = seen;
  await inLibrary(lab);
  const baseHidden = hiddenNow().length;
  const scholar = G.arena.rooms.library?.folk?.();
  const head = scholar?.head;
  const cache = libraryHearths.get(builtRoom('library').group);
  const said = scholar?.worn.face;
  const lateBefore = PIPELINES.late;
  takeTheKey();
  // Sample the live cut, before a held picture could hide a blend from his desk.
  const hands = scholar?.hands.map(h => h.vis) ?? [];
  const start = hands.map(h => h.getWorldPosition(new Vec3()));
  const ready = () => cache?.plain.visible && cache.plain.scale.x === 1 && scholarTalk.atFire;
  const drift = hands.map(() => 0);
  let keyReady = !!ready(), frames = 0;
  const headRoom = new HeadRoom((shape) => Math.max(1, (KEY_WIDE?.least ?? 0) / shape));
  await lab.step(1);
  if (!keyScenePlaying()) {
    problems.push("key: Hollis's reply began no scene");
    return;
  }
  if (talkOpen()) problems.push('key: the card stayed up under the scene');
  stalling = stall;
  const play = await read(lab, keyScenePlaying, () => {
    // (the shots of his face: in the rest the lens is on the key, the mantel or his hands)
    const shot = keySceneShot();
    if (shot !== null && FACE_SHOTS.includes(shot) && frames % 5 === 0) headRoom.read(head!, keySceneAt() ?? 0);
    // His deliberate lift begins at 0.23 s. Both wrists should already be in place.
    if (frames++ < 11) {
      keyReady &&= !!ready();
      hands.forEach((h, i) => { drift[i] = Math.max(drift[i], h.getWorldPosition(new Vec3()).distanceTo(start[i])); });
    }
    return keyShown();
  }, { keys: () => ({ keys: [] }) });
  stalling = false;
  headRoom.tell('the key scene', lines, problems);
  lines.push(
    `  opening wrist drift L/R ${drift.map(d => (d * 1000).toFixed(1)).join('/')} mm, iron key ready: ${keyReady}`
  );
  if (!keyReady || hands.length !== 2 || Math.max(...drift) > 0.02)
    problems.push('key: Hollis or the iron key settled into place after the cut');
  if (stall) {
    lines.push(
      `canary: a ${STALL} ms stall ${play.slowest > FRAME_MOST ? 'seen' : 'missed'} (${play.slowest.toFixed(0)} ms)`
    );
    if (play.slowest <= FRAME_MOST) problems.push("canary: the key scene's stall went unseen");
    await holdToSkip(lab, keyScenePlaying);
    await lab.step(150);
    return;
  }
  lines.push(`key scene: ${play.seconds.toFixed(1)} s; ${cameraSaid(play.motion)}`);
  const wrong = cameraWrong('key scene', play.motion);
  if (canary) {
    seen.lines.push(`canary: unmarked cuts ${wrong.length ? `caught (${wrong.length})` : 'missed'}`);
    if (!wrong.length) problems.push("canary: the key scene's unmarked cuts went unseen");
    return;
  }
  problems.push(...wrong);
  play.late = PIPELINES.late - lateBefore;
  lines.push(frameLine('key', play, problems));
  if (Math.abs(play.seconds - KEY_SCENE.for) > 4)
    problems.push(`key: it ran ${play.seconds.toFixed(1)} s, not about ${KEY_SCENE.for}`);
  const missing = unseen(play.said, KEY_CAPTIONS);
  if (missing.length) problems.push(`key: captions never shown: ${missing.join(' | ')}`);
  if (play.keyFrames < 120) problems.push(`key: the key was drawn ${play.keyFrames} frames only`);
  if (!play.hidden) problems.push('key: the page\'s panels stayed in view');
  if (hiddenNow().length > baseHidden) problems.push('key: the panels are still hidden after it');
  if (captionSaid()) problems.push('key: a caption is still up after it');
  if (G.player.seized) problems.push('key: the hero is still held after it');
  if (!trialsOf().started || !trialsOf().key) problems.push('key: the quest was not taken up');
  if (!discovered('key')) problems.push('key: the scene was not marked seen');
  lines.push(
    `  captions ${play.said.size}/${KEY_CAPTIONS.length}, key drawn ${play.keyFrames} frames, quest taken: ` +
    `${trialsOf().started}`
  );
  if (!said || said.open > MOUTH.shut) problems.push('key: no scholar, or his mouth left open');
  // Read his mouth at the first vowel, rounded "you", and the pause.
  // A still face and a mouth left moving in silence must both fail.
  // (pictured at its shots, the clock held)
  if (!cache || cache.plain.visible || scholarTalk.atFire) problems.push('key: hearth not reset after handoff');
  const shut = cache?.slab.position.clone();
  await inLibrary(lab);
  takeTheKey();
  await lab.step(2);
  for (const t of KEY_PICTURES) {
    holdKeyScene(t);
    await lab.step(34);
    if (cache && shut) {
      if (t === 13.2 || t === 13.9 || t === 18.3) {
        const hand = t === 18.3 ? G.player.model.hands!.R : builtRoom('library').folk!()!.hands[1];
        const gap = keyPastWrist(hand.vis);
        lines.push(`  Sunken Key at ${t}s: nearest point ${(gap * 1000).toFixed(1)} mm past wrist`);
        if (!(gap > 0.016 && gap < 0.05)) problems.push(`key: compass rose outside the palm at ${t}s`);
      }
      if (t === 1.7) {
        if (G.camera.position.y < G.player.model.height * 0.9) problems.push('key: opening camera below eye level');
        const hero = G.player.model.hands!;
        const tips = [hero.L, hero.R].map(h => {
          const index = h.f[0];
          return index.j[2].localToWorld(new Vec3(0, -index.len[2], 0)).project(G.camera);
        });
        // Hollis holds the ring (the origin). The free teeth are 111 mm along the shaft.
        const key = cache.plain.localToWorld(new Vec3(0.111, -0.01, 0)).project(G.camera);
        const gap = Math.hypot((tips[1].x - key.x) * G.camera.aspect, tips[1].y - key.y) / 2;
        lines.push(`  reach: right index to key ${(100 * gap).toFixed(1)}% of frame height`);
        if (
          !tips.every(v => Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) < 1) ||
          tips[0].x >= tips[1].x ||
          gap > 0.2
        )
          problems.push('key: hero did not reach for the iron key with both hands in view');
      }
      if (t === 1.9 && G.player.model.root.position.length() > 0.1)
        problems.push('key: hero still at the camera after the cut');
      if (t <= 8.7) {
        const hand = builtRoom('library').folk!()!.hands[1];
        const bow = hand.vis.worldToLocal(cache.plain.getWorldPosition(new Vec3()));
        const gap = bow.distanceTo(new Vec3(0.029, -0.103, -0.023));
        if (t >= 7.4) lines.push(`  key bow at ${t}s: ${(gap * 1000).toFixed(1)} mm from grip`);
        if (gap > 0.018) problems.push(`key: bow left the grip at ${t}s`);
      }
      if (t < 8.8 && (!cache.plain.visible || keyShown() || cache.slab.position.x !== shut.x))
        problems.push('key: wrong key or open stone before the turn');
      if (t === 8.7 && Math.abs(cache.latch.rotation.z) < 1.5) problems.push('key: plain key failed to turn');
      if (t === 11.4 && (!keyShown() || cache.slab.position.x - shut.x < 0.46))
        problems.push('key: hidden compartment stayed shut');
      if (t > 14.3 && (cache.plain.visible || scholarTalk.atFire || !cache.slab.position.equals(shut)))
        problems.push('key: hearth left open');
    }
    if (said && (t === 1.9 || t === 2.4 || t === 4.4 || t === 5)) {
      const { open, moves } = said, round = moves[MOUTH.rounds];
      lines.push(`  Hollis at ${t}s: mouth ${open.toFixed(2)} open, ${round.toFixed(2)} round`);
      if (t === 1.9 && open < MOUTH.open) problems.push('key: mouth never opened for Oh');
      if (t === 2.4 && round < MOUTH.round) problems.push('key: no rounding for you');
      // (half a second said nothing: before the chuckle it's a quarter, and his mouth is on its way to it)
      if (t === 5 && open > MOUTH.shut) problems.push('key: lips still moving during pause');
      if (t === 4.4 && open < MOUTH.laughs) problems.push('key: no mouth movement during the chuckle');
    }
    seen.moments.push(await lab.screen(`key-scene-${t.toFixed(1)}`, [`the key scene at ${t.toFixed(1)} s`]));
    if (t !== 11.4 && t !== KEY_PICTURES.at(-1)) continue;
    holdKeyScene(null);
    const skip = await holdToSkip(lab, keyScenePlaying);
    if (cache && shut && (cache.plain.visible || !cache.slab.position.equals(shut) || scholarTalk.atFire))
      problems.push('key: skip left the cache open');
    if (!skip.ended) problems.push('key: E held did not end it');
    await lab.step(120);
    if (said && said.open > MOUTH.shut) problems.push('key: his mouth left open on skip');
    if (t === 11.4) {
      await inLibrary(lab);
      takeTheKey();
      await lab.step(2);
    }
  }
  // (skipped by E held)
  await inLibrary(lab);
  takeTheKey();
  // The hold completes during the reach, before the cut to Hollis.
  await lab.step(30);
  const skip = await holdToSkip(lab, keyScenePlaying);
  if (G.player.model.root.position.length() > 0.1)
    problems.push('key: hero stayed at the camera after skipping the reach');
  lines.push(`  skipped by E held: ${skip.frames} frames, prompt ${skip.promptShown ? 'shown' : 'never shown'}`);
  if (!skip.ended) problems.push('key: E held did not skip it');
  if (!skip.promptShown) problems.push('key: no skip prompt was drawn');
  if (!trialsOf().started) problems.push('key: skipped, the quest was not taken');
  await lab.step(150);
  // (once for the player: another hero is handed the key by the talk, with no scene)
  Object.assign(trialsOf(), { started: false, key: false });
  takeTheKey();
  await lab.step(30);
  const again = keyScenePlaying();
  lines.push(
    `  a second hero: ${again ? 'the scene played again' : 'no scene, handed the key by the talk'} (node ${talkNode()})`
  );
  if (again) problems.push("key: it played again for the player's second hero");
  if (!trialsOf().started) problems.push('key: the second hero was not handed the key');
  closeTalk();
  // (forgotten, it plays again)
  forgetDiscovered('key');
  Object.assign(trialsOf(), { started: false, key: false });
  takeTheKey();
  await lab.step(30);
  if (!keyScenePlaying()) problems.push('key: forgotten, it did not play again');
  await holdToSkip(lab, keyScenePlaying);
  await lab.step(150);
  acceptTrials();
}

async function victory(lab: Lab, seen: Seen, canary: boolean, stall: boolean): Promise<void> {
  const { lines, problems } = seen;
  if (G.arena.room) leaveRoom(true);
  await lab.step(SETTLE * 2);
  await toVillage(lab);
  await intoChamber(lab);
  if (!await begun(lab, seen)) return;
  const lateBefore = PIPELINES.late;
  if (!winTrialNow()) {
    problems.push('victory: the fight could not be won');
    return;
  }
  await lab.step(SETTLE * 4, kept);
  const out = villageObject('trialsDeepOut');
  const started = victoryPlaying();
  const grant = victoryCaptions()[0]?.text;
  const verbWas = out?.verb;
  if (!started) {
    problems.push('victory: no scene followed the win');
    return;
  }
  stalling = stall;
  const play = await read(lab, () => victoryPlaying(), () => false, { keys: kept });
  stalling = false;
  if (stall) {
    lines.push(
      `canary: a ${STALL} ms stall ${play.slowest > FRAME_MOST ? 'seen' : 'missed'} (${play.slowest.toFixed(0)} ms)`
    );
    if (play.slowest <= FRAME_MOST) problems.push("canary: the victory scene's stall went unseen");
    return;
  }
  lines.push(`victory scene: ${play.seconds.toFixed(1)} s from its start; ${cameraSaid(play.motion)}`);
  const wrong = cameraWrong('victory scene', play.motion);
  if (canary) {
    lines.push(`canary: unmarked cuts ${wrong.length ? `caught (${wrong.length})` : 'missed'}`);
    if (!wrong.length) problems.push("canary: the victory scene's unmarked cuts went unseen");
    return;
  }
  problems.push(...wrong);
  play.late = PIPELINES.late - lateBefore;
  lines.push(frameLine('victory', play, problems));
  if (verbWas !== 'Ascend') problems.push(`victory: the Deep's way out reads "${verbWas}", not Ascend`);
  if (!play.hidden) problems.push('victory: the page\'s panels stayed in view');
  const lacking = !grant || !play.said.has(grant) ? ['the skill caption was never shown'] : [];
  problems.push(...lacking.map((m) => `victory: ${m}`));
  lines.push(`  captions seen: ${[...play.said].join(' | ')}`);
  await lab.until(() => G.arena.room === 'trials' && !wayStep(), 900, 'victory: the way back never finished', kept);
  await backInChamber(lab, seen, 'victory, the way back');

  // (pictured at its shots, then skipped by E held in a trial of its own)
  for (const t of VICTORY_PICTURES) {
    await putAwayEarned(lab);
    if (!await begun(lab, seen)) break;
    winTrialNow();
    await lab.step(SETTLE * 4, kept);
    await lab.until(() => victoryPlaying(), 400, 'victory: the scene never began', kept);
    holdVictory(t);
    await lab.step(24);
    seen.moments.push(await lab.screen(`victory-scene-${t.toFixed(1)}`, [`the victory scene at ${t.toFixed(1)} s`]));
    holdVictory(null);
    const skip = await holdToSkip(lab, () => victoryPlaying(), kept);
    if (!skip.ended) problems.push('victory: E held did not skip it');
    if (t === VICTORY_PICTURES[0])
      lines.push(
        `  skipped by E held: ${skip.frames} frames, prompt ${skip.promptShown ? 'shown' : 'never shown'}`
      );
    await lab.step(SETTLE, kept);
    if (!trialUnderway() && G.arena.room !== 'trials')
      problems.push('victory: skipped, the way back did not begin');
    await lab.until(
      () => G.arena.room === 'trials' && !wayStep(),
      900,
      'victory skipped: the way back never finished',
      kept
    );
    await backInChamber(lab, seen, 'victory skipped, the way back');
  }
}

/** The skill earned's card (it shows a moment after he's back) read through and put away, as a player does. */
async function putAwayEarned(lab: Lab): Promise<void> {
  await lab.step(100, kept);
  for (let n = 0; n < 3 && skillEarnedOpen(); n++) {
    nextSkillEarned();
    await lab.step(10, kept);
  }
}

/** The preview's shortcuts as its page runs them (`?pr1130Trials&go=key`, `go=win`): each plays its scene by itself. */
async function seeds(lab: Lab, seen: Seen): Promise<void> {
  const { lines, problems } = seen;
  history.replaceState(null, '', '?pr1130Trials');
  try {
    if (G.arena.room) leaveRoom(true);
    await toVillage(lab);
    goAsLoadedWith('key');
    await lab
      .until(() => keyScenePlaying(), 1500, 'seed key: no scene came', kept)
      .catch((e: Error) => {
        problems.push(String(e.message));
      });
    lines.push(`seed ?go=key: ${keyScenePlaying() ? `the scene plays in ${String(G.arena.room)}` : 'no scene'}`);
    if (keyScenePlaying() && G.arena.room !== 'library') problems.push('seed key: it played outside the library');
    await holdToSkip(lab, keyScenePlaying);
    await lab.step(150);
    if (G.arena.room) leaveRoom(true);
    await toVillage(lab);
    goAsLoadedWith('win');
    await lab
      .until(() => victoryPlaying(), 2400, 'seed win: no victory scene came', kept)
      .catch((e: Error) => {
        problems.push(String(e.message));
      });
    lines.push(`seed ?go=win: ${victoryPlaying() ? 'the victory scene plays' : 'no scene'}`);
    await holdToSkip(lab, () => victoryPlaying(), kept);
    await lab
      .until(() => G.arena.room === 'trials' && !wayStep(), 900, 'seed win: the way back never finished', kept)
      .catch(() => {});
  } finally {
    goAsLoadedWith(null);
    history.replaceState(null, '', location.pathname);
  }
}

/** a film's highlight of each scene (s into it), its frames a quarter of the clock's sixty a second apart */
const FILM = { key: [10.2, 14.2], victory: [0, VICTORY.for], every: 4 };

/** One scene's highlight filmed as it plays, a screen every `FILM.every` frames from `from` to `to` s. */
async function filmHighlight(lab: Lab, name: 'key' | 'victory', seen: Seen): Promise<void> {
  const [from, to] = FILM[name];
  const playing = name === 'key' ? keyScenePlaying : victoryPlaying;
  const keys = name === 'key' ? () => ({ keys: [] as string[] }) : kept;
  await lab.step(Math.round(from * 60), keys);
  for (let n = 0; playing() && from + (n * FILM.every) / 60 <= to; n++) {
    seen.moments.push(await lab.screen(`${name}-${String(n).padStart(3, '0')}`));
    await lab.step(FILM.every, keys);
  }
}

/** The whole library scene. Read the game canvas in the task that drew it,
 * including its captions. The browser screenshot path can advance the clock
 * while it waits for fonts and would put the recording out of sync. */
async function filmKey(lab: Lab, seen: Seen): Promise<void> {
  await inLibrary(lab);
  await document.fonts.ready;
  takeTheKey();
  const canvas = document.createElement('canvas');
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  const ctx = canvas.getContext('2d', { alpha: false })!;
  const frames = Math.round((KEY_SCENE.for + KEY_SCENE.back) * 30), drawing = lab.drawing;
  const said = new Set<string>();
  try {
    for (let i = 0; i < frames; i++) {
      lab.drawing = true;
      await lab.step(1);
      if (i < KEY_SCENE.for * 30 && !keyScenePlaying())
        throw new Error(`Hollis scene ended at frame ${i} of ${frames}`);
      const { left, top, width, height } = frameRect();
      ctx.drawImage(drawnCanvas(), left, top, width, height, 0, 0, canvas.width, canvas.height);
      const png = canvas.toDataURL('image/jpeg', 0.93);
      seen.moments.push({
        label: `key-${i}`,
        notes: [],
        tiles: [{ view: 'screen', png, width: canvas.width, height: canvas.height }],
      });
      said.add(captionSaid());
      lab.drawing = false;
      await lab.step(1);
      if (i % 30 === 0) {
        await window.__labClock.realFrame();
        if (i % 150 === 0) await window.__labProgress?.(`Hollis frame ${i + 1} of ${frames}`);
      }
    }
    const missing = unseen(said, KEY_CAPTIONS);
    if (missing.length) seen.problems.push(`film missing captions: ${missing.join(' | ')}`);
  } finally {
    lab.drawing = drawing;
  }
}

/** Each scene's highlight filmed: the frames come back as moments, an mp4 made of them by the command's node side. */
async function film(lab: Lab, seen: Seen): Promise<void> {
  await inLibrary(lab);
  takeTheKey();
  await lab.step(2);
  await filmHighlight(lab, 'key', seen);
  await holdToSkip(lab, keyScenePlaying);
  await lab.step(150);
  if (G.arena.room) leaveRoom(true);
  await lab.step(SETTLE * 2);
  await toVillage(lab);
  await intoChamber(lab);
  if (!(await begun(lab, seen))) return;
  if (!winTrialNow()) {
    seen.problems.push('film: the fight could not be won');
    return;
  }
  await lab.until(() => victoryPlaying(), 400, 'film: the victory scene never began', kept);
  await filmHighlight(lab, 'victory', seen);
}

/** Capture the actual death and the full ceremony on the game's 60 Hz timeline.
 * The labels let the muxer find the exact frame that called cueMusic. */
async function filmGift(lab: Lab, seen: Seen, boss: Enemy): Promise<void> {
  await document.fonts.ready;
  const canvas = document.createElement('canvas');
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  const ctx = canvas.getContext('2d', { alpha: false })!;
  const drawing = lab.drawing;
  let started = false, said = false, tail = 0;
  try {
    const frameLimit = Math.ceil((VICTORY.for + 3.5) * 30);
    for (let i = 0; i < frameLimit; i++) {
      if (i === 18) boss.takeDamage(boss.maxLife * 4);
      lab.drawing = true;
      await lab.step(1, kept);
      const playing = victoryPlaying();
      started ||= playing;
      if (playing && captionSaid()) said = true;
      const { left, top, width, height } = frameRect();
      ctx.drawImage(drawnCanvas(), left, top, width, height, 0, 0, canvas.width, canvas.height);
      const png = canvas.toDataURL('image/jpeg', 0.94);
      seen.moments.push({ label: (playing ? 'gift-' : 'deep-') + i, notes: [],
        tiles: [{ view: 'screen', png, width: canvas.width, height: canvas.height }] });
      if (started && !playing && ++tail >= 10) break;
      lab.drawing = false;
      await lab.step(1, kept);
      if (i % 30 === 0) {
        await window.__labClock.realFrame();
        await window.__labProgress?.('Guardian and gift frame ' + i);
      }
    }
    if (!started || tail < 10 || !said || boss.alive || boss.corpse)
      seen.problems.push('missing collapse, caption or end of skill scene');
  } finally {
    lab.drawing = drawing;
  }
}

/** Both scenes read. */
export async function trialScenes(lab: Lab, options: TrialScenesOptions): Promise<Report> {
  await toVillage(lab);
  if (!builtRoom('trials') || !builtRoom('library'))
    return { text: 'no trials room built', problems: ['no trials room built'] };
  await lab.reduceMotion(false);
  const seen: Seen = { lines: [], problems: [], moments: [] as Pictured[] };
  if (options.eyes) {
    if (options.eyes === 'key') await inLibrary(lab);
    return trialEyes(lab, options.eyes, options.film, options.canary, takeTheKey);
  }
  cameraCanary.unmarked = options.canary;
  try {
    if (options.film && !options.gift) {
      if (options.key) await filmKey(lab, seen);
      else await film(lab, seen);
      return { text: `filmed ${seen.moments.length} frames`, problems: seen.problems, moments: seen.moments };
    }
    if (options.gift) {
      await intoChamber(lab);
      // Film with the ordinary loadout. Check the same encounters with high gear in the picture run.
      if (!options.film) {
        const hero = G.player;
        const gear = { ...hero.equipped };
        for (const slot of ['weapon', 'chest', 'hands', 'head', 'amulet', 'ring'] as const) {
          gear[slot] = makeItem({ cls: hero.cls, slot, ilvl: 35 });
        }
        delete gear.offhand;
        hero.recomputeStats(gear);
      }
      if (trialWave([]) !== 15 || trialWave([{ ilvl: 15 }]) !== 15 ||
        trialWave([{ ilvl: 15 }, { ilvl: 35 }]) !== 20 || trialWave([{ ilvl: 100 }]) !== 30) {
        seen.problems.push('trial gear baseline, mixed equipment or cap changed');
      }
      if (await begun(lab, seen)) {
        // Use the normal kill and win path here. The preview shortcut clears all the bodies.
        const foes = G.enemies.filter(e => e.brain.trial === 1);
        const expected = options.film ? trialWave(Object.values(G.player.equipped)) : 25;
        if (foes.length !== 5 || foes.some(e => Math.abs(e.maxLife - e.def.life * SCALING.life(expected)) > 0.01 ||
          Math.abs(e.damage - e.def.damage * SCALING.damage(expected)) > 0.01)) {
          seen.problems.push('incorrect guardian stats at trial wave ' + expected);
        }
        seen.lines.push('Trial wave ' + expected + ', ' + foes.length + ' guardians');
        const boss = foes.find(e => e.boss);
        if (!boss) throw new Error('No Guardian in the Deep');
        for (const e of foes) if (e !== boss) {
          e.invulnerable = false;
          e.takeDamage(e.maxLife * 4);
        }
        await lab.until(() => boss.action?.name === 'wake', 90, 'Guardian never rose', kept);
        boss.cd = 99; // Keep a new attack out of the shot as the Guardian finishes rising.
        await lab.until(() => !boss.invulnerable, 240, 'Guardian stayed invulnerable', kept);
        await standBefore(lab, boss.pos, 10.5, 'third', 0.22);
        lookBy(0, (-0.085 - viewPitch()) / CAMERA.lookSpeed);
        settleCamera(G.player.pos);
        if (options.film) {
          await filmGift(lab, seen, boss);
          return { text: seen.lines.join('\n'), problems: seen.problems, moments: seen.moments };
        }
        boss.takeDamage(boss.maxLife * 4);
        await lab.step(47, kept);
        seen.moments.push(await lab.screen('guardian-impact'));
        await lab.step(15, kept);
        if (boss.alive || boss.corpse || !boss.deathMotion || boss.model.root.position.y >= 0) {
          seen.problems.push('the Guardian did not collapse into the broken floor');
        }
        seen.moments.push(await lab.screen('guardian-collapse'));
        await lab.until(victoryPlaying, 400, 'gift never began', kept);
        const grant = victoryCaptions()[0]?.text;
        let seenGrant = false;
        for (const t of VICTORY_PICTURES) {
          holdVictory(t);
          await lab.step(7, kept);
          seenGrant ||= !!grant && captionSaid().includes(grant);
          const hero = G.player;
          if (Math.hypot(hero.pos.x + hero.drift.x, hero.pos.z + hero.drift.z + 2) > 0.1 || !hero.inScene) {
            seen.problems.push('the hero left the altar');
          }
          seen.moments.push(await lab.screen(`gift-${hero.cls.id}-${t}`));
        }
        seen.lines.push(`${G.player.cls.id}: ${grant}`);
        if (!seenGrant) seen.problems.push('missing skill caption');
        holdVictory(null);
        await holdToSkip(lab, victoryPlaying, kept);
        await lab.until(() => wayStep()?.kind === 'thrown', 700, 'no flight from the stone', kept);
        for (let i = 0; i < 9 && wayStep(); i++) {
          await lab.step(10, kept);
          if (trialsOpen()) seen.problems.push('the trial menu opened during the return');
          if (i % 2) seen.moments.push(await lab.screen(`landing-${i}`));
        }
        const back = await holdToSkip(lab, () => !!wayStep(), kept);
        if (!back.ended || !back.promptShown || trialsOpen())
          seen.problems.push('holding E failed to skip the return cleanly');
        seen.lines.push(`return skip: ${back.frames} frames, menu ${trialsOpen() ? 'open' : 'closed'}`);
      } else seen.problems.push('the Trial did not reach the gift');
      return { text: seen.lines.join('\n'), problems: seen.problems, moments: seen.moments };
    }
    await keyScene(lab, seen, options.canary, options.stall);
    if (!options.key) {
      await victory(lab, seen, options.canary, options.stall);
      if (!options.canary && !options.stall) await seeds(lab, seen);
    }
  } finally {
    cameraCanary.unmarked = false;
  }
  return { text: seen.lines.join('\n'), problems: seen.problems, moments: seen.moments };
}
