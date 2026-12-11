// `lab trialscenes`: the Trials' two scenes built on the Hollis key and the win (`src/game/keyScene.ts`,
// `src/game/victoryScene.ts`), each played as a player plays it and read frame by frame.
// The key scene: the quest taken up by Hollis's reply in the library with the scene not yet seen: the card closes, the
// key shows within its window, its captions come in turn, the page's panels are hidden and the skip prompt shown, the
// camera is smooth (`cutsceneCamera.ts`: no sudden turn or pan), it ends by itself at its length with the panels back,
// the hero free and the quest taken; skipped by E held it ends within the hold; once seen, a second hero (his quest
// forgotten) is handed the key by the talk as before, with no scene; forgotten, it plays again.
// The victory scene: the trial begun and won; the scene follows the win, its captions (the skill's own line among them),
// the camera smooth, the Deep's way out reading Ascend, the way back after it; skipped by E held it ends and the way
// back begins. Each is pictured at its shots. `--canary` snaps the cuts as before round 28: both must be caught.
import type { Lab, Pictured, Report } from './lab';
import { cameraFrames, cameraMotion, cameraSaid, cameraWrong, type CameraMotion } from './cutsceneCamera';
import { holdToSkip } from './sceneSkip';
import { backInChamber, begun, hiddenNow, intoChamber, kept, type Seen } from './trialFight';
import { toVillage } from './village';
import { G } from '../../../src/state';
import { TRIALS_WAVE } from '../../../src/data/trials';
import { villageObject } from '../../../src/game/village';
import { intoRoomNow, leaveRoom } from '../../../src/game/rooms';
import { acceptTrials, trialsOf } from '../../../src/game/trialsQuest';
import { discovered, forgetDiscovered } from '../../../src/game/discovered';
import { SCENE_CAMERA } from '../../../src/game/sceneCamera';
import { KEY_SCENE, holdKeyScene, keyScenePlaying, keyShown, CAPTIONS as KEY_CAPTIONS } from '../../../src/game/keyScene';
import { VICTORY, holdVictory, victoryCaptions, victoryPlaying } from '../../../src/game/victoryScene';
import { winTrialNow, trialUnderway } from '../../../src/game/trialFight';
import { captionSaid } from '../../../src/ui/sceneCaption';
import { openTalk, closeTalk, talkNode, talkOpen } from '../../../src/ui/screens/talk/talk';
import { wayStep } from '../../../src/game/trialRise';
import { viewSettled } from '../../../src/core/renderer';
import { nextSkillEarned, skillEarnedOpen } from '../../../src/ui/screens/skillEarned/skillEarned';

/** `lab trialscenes`' options */
export interface TrialScenesOptions { canary: boolean }

const MOST = 1500, SETTLE = 30;
/** the key scene's shots pictured (s) and the victory's */
const KEY_PICTURES = [1.8, 5, 8.4, 11.4, 13.0, 15.5], VICTORY_PICTURES = [1.8, 5, 8.6, 12];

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
interface Played { motion: CameraMotion; said: Set<string>; keyFrames: number; hidden: boolean; seconds: number }

/** `playing` read frame by frame till its scene and the glide back are over. */
async function read(lab: Lab, playing: () => boolean, keyOf: () => boolean, how = { keys: kept }): Promise<Played> {
  const said = new Set<string>();
  let keyFrames = 0, hidden = false;
  const frames = await cameraFrames(lab, () => {
    const line = captionSaid();
    if (line) said.add(line);
    if (keyOf()) keyFrames++;
    if (playing()) hidden ||= hiddenNow().length > 0;
    return playing() || !viewSettled();
  }, MOST, how);
  return { motion: cameraMotion(frames), said, keyFrames, hidden, seconds: frames.length / 60 };
}

/** The key scene's captions all seen, in a list of what was said. */
const unseen = (said: Set<string>, lines: readonly { text: string }[]): string[] => lines.map((l) => l.text).filter((t) => !said.has(t));

async function keyScene(lab: Lab, seen: Seen, canary: boolean): Promise<void> {
  const { lines, problems } = seen;
  await inLibrary(lab);
  const baseHidden = hiddenNow().length;
  takeTheKey();
  await lab.step(2);
  if (!keyScenePlaying()) { problems.push('key: Hollis\'s reply began no scene'); return; }
  if (talkOpen()) problems.push('key: the card stayed up under the scene');
  const play = await read(lab, keyScenePlaying, keyShown, { keys: () => ({ keys: [] }) });
  lines.push(`key scene: ${play.seconds.toFixed(1)} s; ${cameraSaid(play.motion)}`);
  const wrong = cameraWrong('key scene', play.motion);
  if (canary) { seen.lines.push(`canary: snapped cuts ${wrong.length ? `caught (${wrong.length})` : 'missed'}`); if (!wrong.length) problems.push('canary: the key scene\'s snapped cuts went unseen'); return; }
  problems.push(...wrong);
  if (Math.abs(play.seconds - KEY_SCENE.for) > 4) problems.push(`key: it ran ${play.seconds.toFixed(1)} s, not about ${KEY_SCENE.for}`);
  const missing = unseen(play.said, KEY_CAPTIONS);
  if (missing.length) problems.push(`key: captions never shown: ${missing.join(' | ')}`);
  if (play.keyFrames < 120) problems.push(`key: the key was drawn ${play.keyFrames} frames only`);
  if (!play.hidden) problems.push('key: the page\'s panels stayed in view');
  if (hiddenNow().length > baseHidden) problems.push('key: the panels are still hidden after it');
  if (captionSaid()) problems.push('key: a caption is still up after it');
  if (G.player.seized) problems.push('key: the hero is still held after it');
  if (!trialsOf().started || !trialsOf().key) problems.push('key: the quest was not taken up');
  if (!discovered('key')) problems.push('key: the scene was not marked seen');
  lines.push(`  captions ${play.said.size}/${KEY_CAPTIONS.length}, key drawn ${play.keyFrames} frames, quest taken: ${trialsOf().started}`);
  // (pictured at its shots, the clock held)
  for (const t of KEY_PICTURES) {
    await inLibrary(lab);
    takeTheKey();
    await lab.step(2);
    holdKeyScene(t);
    await lab.step(18);
    seen.moments.push(await lab.screen(`key-scene-${t.toFixed(1)}`, [`the key scene at ${t.toFixed(1)} s`]));
    holdKeyScene(null);
    const skip = await holdToSkip(lab, keyScenePlaying);
    if (!skip.ended) problems.push('key: E held did not end it');
    await lab.step(120);
  }
  // (skipped by E held)
  await inLibrary(lab);
  takeTheKey();
  await lab.step(60);
  const skip = await holdToSkip(lab, keyScenePlaying);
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
  lines.push(`  a second hero: ${again ? 'the scene played again' : 'no scene, handed the key by the talk'} (node ${talkNode()})`);
  if (again) problems.push('key: it played again for the player\'s second hero');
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

async function victory(lab: Lab, seen: Seen, canary: boolean): Promise<void> {
  const { lines, problems } = seen;
  if (G.arena.room) leaveRoom(true);
  await lab.step(SETTLE * 2);
  await toVillage(lab);
  await intoChamber(lab);
  if (!await begun(lab, seen)) return;
  if (!winTrialNow()) { problems.push('victory: the fight could not be won'); return; }
  await lab.step(SETTLE * 4, kept);
  const out = villageObject('trialsDeepOut');
  const started = victoryPlaying();
  const verbWas = out?.verb;
  if (!started) { problems.push('victory: no scene followed the win'); return; }
  const play = await read(lab, () => victoryPlaying(), () => false, { keys: kept });
  lines.push(`victory scene: ${play.seconds.toFixed(1)} s from its start; ${cameraSaid(play.motion)}`);
  const wrong = cameraWrong('victory scene', play.motion);
  if (canary) { lines.push(`canary: snapped cuts ${wrong.length ? `caught (${wrong.length})` : 'missed'}`); if (!wrong.length) problems.push('canary: the victory scene\'s snapped cuts went unseen'); return; }
  problems.push(...wrong);
  if (verbWas !== 'Ascend') problems.push(`victory: the Deep's way out reads "${verbWas}", not Ascend`);
  if (!play.hidden) problems.push('victory: the page\'s panels stayed in view');
  const lacking = [...play.said].length < 3 ? ['fewer than three captions seen'] : [];
  problems.push(...lacking.map((m) => `victory: ${m}`));
  lines.push(`  captions seen: ${[...play.said].join(' | ')}`);
  await lab.until(() => G.arena.room === 'trials' && !wayStep(), 900, 'victory: the way back never finished', kept);
  await backInChamber(lab, seen, 'victory, the way back');
  void VICTORY;
  void victoryCaptions;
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
    if (t === VICTORY_PICTURES[0]) lines.push(`  skipped by E held: ${skip.frames} frames, prompt ${skip.promptShown ? 'shown' : 'never shown'}`);
    await lab.step(SETTLE, kept);
    if (!trialUnderway() && G.arena.room !== 'trials') problems.push('victory: skipped, the way back did not begin');
    await lab.until(() => G.arena.room === 'trials' && !wayStep(), 900, 'victory skipped: the way back never finished', kept);
    await backInChamber(lab, seen, 'victory skipped, the way back');
  }
}

/** The skill earned's card (it shows a moment after he's back) read through and put away, as a player does. */
async function putAwayEarned(lab: Lab): Promise<void> {
  await lab.step(100, kept);
  for (let n = 0; n < 3 && skillEarnedOpen(); n++) { nextSkillEarned(); await lab.step(10, kept); }
}

/** Both scenes read. */
export async function trialScenes(lab: Lab, options: TrialScenesOptions): Promise<Report> {
  await toVillage(lab);
  if (!G.arena.rooms?.trials || !G.arena.rooms?.library) return { text: 'no trials room built', problems: ['no trials room built'] };
  await lab.reduceMotion(false);
  const seen: Seen = { lines: [], problems: [], moments: [] as Pictured[] };
  SCENE_CAMERA.snap = options.canary;
  try {
    await keyScene(lab, seen, options.canary);
    await victory(lab, seen, options.canary);
  } finally {
    SCENE_CAMERA.snap = false;
  }
  return { text: seen.lines.join('\n'), problems: seen.problems, moments: seen.moments };
}
