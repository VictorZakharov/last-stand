// `lab sealeddoor`: the sealed Sunken Door's say (`src/ui/sealedDoorMark.ts`, round 23), as a player meets it. The
// stair held at by E before Hollis's quest, once a wave short of the Trials' (`TRIALS_WAVE`) and once at it:
// - short, the door says over itself it's sealed and the wave to beat, its number the quest's own; nothing lights over
//   the library;
// - at it, the door says to speak to Brother Hollis in the library, and the gold markers over the library's door and,
//   walked into the library, over Hollis himself show, as the parchments' hand-in does;
// - either way the say is drawn whole inside the window, over the stair (not over the hero), clear of the stair's
//   own prompt, full for `SEALED_SAY.held` s, then gone: cut there with motion reduced (the lab's pages ask for it:
//   the wave short is read so), faded over `SEALED_SAY.fade` s with motion let run (the wave reached); and the old
//   floating line over the hero is not said too.
// Its canary has the door say the other state's words (the wave reached read as short): it must be caught.
import type { Lab, Pictured, Report } from './lab';
import { stand, viewAs } from './houses';
import { Vec3 } from './sceneApi.ts';
import { toVillage } from './village';
import { G } from '../../../src/state';
import { villageObject, HOLD_TO_USE } from '../../../src/game/village';
import { faceCamera, settleCamera } from '../../../src/core/renderer';
import { lockRoom, intoRoomNow } from '../../../src/game/rooms';
import { trialsLock, trialsOf } from '../../../src/game/trialsQuest';
import { closeTalk, openTalk, talkOffered } from '../../../src/ui/screens/talk/talk';
import { CRACK, RUINS_KEY, TRIALS_WAVE } from '../../../src/data/sunkenTrials';
import { anchoredLabels, floatersShown } from '../../../src/ui/floaters';
import { hollisHandInMark, hollisHandInTalkMark } from '../../../src/ui/houseMarks';
import { SEALED_SAY, saySealed, sealedDoorSay, type SealedSay } from '../../../src/ui/sealedDoorMark';
import type { Label } from '../../../src/ui/overlay/layer';

/** What `lab sealeddoor` is asked. */
export interface SealedDoorOptions { canary: boolean }

/** the lab's frames a second */
const FPS = 60;
/** frames a stand settles for */
const SETTLE = 20;
/** the frames E is held at the stair: its whole hold and a half again */
const HOLD = Math.ceil(HOLD_TO_USE * FPS * 1.5);
/** how far the say's foot may stand from the stair's prompt on the screen, in the say's own heights */
const OVER_STAIR = 1.5;

/** A box on the screen (css px). */
interface Box { x: number; y: number; w: number; h: number }

/** Whether boxes `a` and `b` overlap. */
const overlap = (a: Box, b: Box): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Whether `b` lies wholly inside the window. */
const inWindow = (b: Box): boolean => b.x >= 0 && b.y >= 0 && b.x + b.w <= innerWidth && b.y + b.h <= innerHeight;

/** The hero's quest made fresh, and his best wave `wave` everywhere. */
function heroAt(wave: number): void {
  Object.assign(trialsOf(), { started: false, found: false, touched: false, done: false, key: false, open: false });
  const records = G.profile.records;
  records.bestWave = wave;
  records.bestReached = {};
  records.bestBanked = {};
}

/** The stair's own name or prompt label, found by where it's anchored. */
function promptOf(at: readonly [number, number]): Label | null {
  return anchoredLabels().find((a) => a.at && Math.abs(a.at.x - at[0]) < 1e-3 && Math.abs(a.at.z - at[1]) < 1e-3)
    ?.label ?? null;
}

/** The camera turned behind the hero towards Hollis at his table, so the marker over him is pictured whole. */
function lookAtHollis(): void {
  const root = G.arena.rooms.library?.folk?.()?.root;
  if (!root) return;
  const at = new Vec3();
  root.getWorldPosition(at);
  faceCamera(Math.atan2(at.x - G.player.pos.x, at.z - G.player.pos.z));
  settleCamera(G.player.pos);
}

/** Frames stepped till the say has shown `seconds` (none if it's gone). */
async function untilShown(lab: Lab, seconds: number): Promise<void> {
  const since = sealedDoorSay()?.since;
  if (since === undefined) return;
  await lab.step(Math.max(0, Math.round((seconds - since) * FPS)));
}

/** The words the door should say at `kind`. */
const expected = (kind: SealedSay): string => (kind === 'hollis' ? RUINS_KEY.askHollis : RUINS_KEY.notYet(TRIALS_WAVE));

/** The stair held at with the hero's best wave `wave`: what the door says, where, how long; and Hollis's markers. */
async function triedAt(lab: Lab, wave: number, canary: boolean, moments: Pictured[]):
  Promise<{ lines: string[]; problems: string[] }> {
  const lines: string[] = [];
  const problems: string[] = [];
  const want: SealedSay = wave >= TRIALS_WAVE ? 'hollis' : 'wave';
  const still = want === 'wave';
  await lab.reduceMotion(still);
  await toVillage(lab);
  heroAt(wave);
  const stair = villageObject('crack');
  if (!stair) throw new Error('lab: sealeddoor: the village has no stair (crack) object');
  await viewAs(lab, 'third');
  await stand(lab, stair.stand, CRACK.facing + Math.PI);
  faceCamera(CRACK.facing + Math.PI);
  settleCamera(G.player.pos);
  await lab.step(SETTLE);
  // (the canary: the lock says the other state's words)
  if (canary)
    lockRoom('trials', () => {
      saySealed(want === 'hollis' ? 'wave' : 'hollis');
      return '\u0000handled';
    });
  const floatsBefore = floatersShown();
  await lab.step(HOLD, () => ({ keys: ['e'] }));
  const floated = floatersShown() - floatsBefore;
  await lab.step(SETTLE);
  if (canary) lockRoom('trials', trialsLock);
  const say = sealedDoorSay();
  const box: Box = say ? { ...say.label.box } : { x: 0, y: 0, w: 0, h: 0 };
  const prompt = promptOf(stair.at);
  const promptBox: Box | null = prompt?.shown ? { ...prompt.box } : null;
  const note = `the stair tried at best wave ${wave}: "${say?.says ?? 'nothing'}"`;
  moments.push(await lab.screen(`sealeddoor-${want}`, [note]));
  lines.push(`best wave ${wave}: the door says "${say?.says ?? 'nothing'}" (${say?.kind ?? 'none'}), its box `
    + `${box.w.toFixed(0)}x${box.h.toFixed(0)} at ${box.x.toFixed(0)},${box.y.toFixed(0)} in a `
    + `${innerWidth}x${innerHeight} window; the stair's prompt ${promptBox ? 'shown' : 'not shown'}; `
    + `${floated} line(s) floated over him`);
  if (G.arena.room === 'trials') problems.push(`best wave ${wave}: the sealed stair took him down`);
  if (!say || !say.label.shown || say.label.alpha < 0.99) {
    problems.push(`best wave ${wave}: the door says nothing in full`);
  } else {
    if (say.kind !== want || !say.says.includes(expected(want))) {
      problems.push(`best wave ${wave}: the door says "${say.says}", not "${expected(want)}"`);
    }
    if (want === 'wave' && !say.says.includes(String(TRIALS_WAVE))) {
      problems.push(`best wave ${wave}: the door's say names no wave ${TRIALS_WAVE}`);
    }
    if (!inWindow(box)) problems.push(`best wave ${wave}: the say leaves the window`);
    if (promptBox && overlap(box, promptBox)) problems.push(`best wave ${wave}: the say lies over the stair's prompt`);
    // (over the stair, not the hero: its foot near the stair's top on the screen)
    const stairAt = prompt?.shown ? prompt.y : null;
    if (stairAt !== null && Math.abs(box.y + box.h - stairAt) > OVER_STAIR * box.h) {
      problems.push(`best wave ${wave}: the say stands ${(box.y + box.h - stairAt).toFixed(0)} px from the stair`);
    }
  }
  if (floated > 0) problems.push(`best wave ${wave}: the old line still floats over the hero too`);
  // (the library's door may be behind the camera here: what it says, not whether it's on screen)
  const door = hollisHandInMark();
  const doorLit = Boolean(door?.says);
  lines.push(`  the library's marker: ${doorLit ? `"${door!.says}"` : 'none'}`);
  if (want === 'hollis' && !doorLit) problems.push('best wave 15: no marker over the library\'s door');
  if (want === 'wave' && doorLit) problems.push(`best wave ${wave}: the library's marker lit a wave short`);
  // (held, then faded, then gone: read by how long it has shown)
  await untilShown(lab, SEALED_SAY.held - 0.5);
  const held = sealedDoorSay()?.label.alpha ?? 0;
  await untilShown(lab, SEALED_SAY.held + SEALED_SAY.fade / 2);
  const fading = sealedDoorSay()?.label.alpha ?? 0;
  await lab.step(Math.round(SEALED_SAY.fade * FPS));
  const gone = !sealedDoorSay();
  lines.push(`  with motion ${still ? 'reduced' : 'let run'}: held ${held.toFixed(2)} at `
    + `${(SEALED_SAY.held - 0.5).toFixed(1)} s, ${fading.toFixed(2)} half way through its fade's time, `
    + `${gone ? 'gone' : 'still shown'} after`);
  if (held < 0.99) problems.push(`best wave ${wave}: the say faded before ${SEALED_SAY.held} s`);
  if (still && fading > 0) problems.push(`best wave ${wave}: the say faded with motion reduced (${fading.toFixed(2)})`);
  if (!still && !(fading > 0.05 && fading < 0.95)) {
    problems.push(`best wave ${wave}: the say didn't fade (${fading.toFixed(2)})`);
  }
  if (!gone) problems.push(`best wave ${wave}: the say never went`);
  if (want === 'hollis') {
    // (the markers stay lit past the say, till the quest is taken up: over Hollis in the library too)
    if (!hollisHandInMark()?.says) problems.push('best wave 15: the library\'s marker went with the say');
    intoRoomNow('library');
    await lab.step(SETTLE * 3);
    lookAtHollis();
    await lab.step(SETTLE);
    const talk = hollisHandInTalkMark();
    const talkLit = Boolean(talk?.says && talk.label.shown);
    moments.push(await lab.screen('sealeddoor-hollis-library', [`in the library: "${talk?.says ?? 'none'}"`]));
    lines.push(`  in the library, over Hollis: ${talkLit ? `"${talk!.says}"` : 'none'}`);
    if (!talkLit) problems.push('best wave 15: no marker over Hollis in the library');
    openTalk('scholar');
    await lab.step(3);
    const first = talkOffered()[0];
    if (first?.to !== 'key' || !String(first.text).includes('Sunken Door'))
      problems.push('Hollis did not offer the key first');
    moments.push(await lab.screen('sealeddoor-reply', ['the door tried, the key offered first']));
    closeTalk();
    trialsOf().started = true;
    await lab.step(2);
    if (hollisHandInTalkMark()?.says) problems.push('the marker over Hollis stays once the quest is taken up');
  }
  await lab.reduceMotion(true);
  return { lines, problems };
}

/** The sealed door tried a wave short and at the Trials' wave. */
export async function sealedDoor(lab: Lab, options: SealedDoorOptions): Promise<Report> {
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  for (const wave of [TRIALS_WAVE - 1, TRIALS_WAVE]) {
    const found = await triedAt(lab, wave, options.canary, moments);
    lines.push(...found.lines);
    problems.push(...found.problems);
  }
  if (options.canary) {
    const caught = problems.some((p) => p.includes('the door says "'));
    lines.push(`canary: the other state's words ${caught ? 'caught' : 'NOT caught'}`);
    const missed = caught ? [] : ['canary: the other state\'s words were not caught'];
    return { text: lines.join('\n'), problems: missed, moments };
  }
  return { text: lines.join('\n'), problems, moments };
}
