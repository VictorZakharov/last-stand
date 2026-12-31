// `lab trials`: the way into the Trials as a player walks it (`src/game/trialsQuest.ts`, the ruins
// `src/world/places/ruins.ts`, the chamber `src/world/houses/trials.ts`): the ruins behind the hall of heroes pictured
// by day and by night; the crack held at before Hollis's quest, which must take him nowhere and say the rocks don't
// budge; Hollis offering the quest to a hero at wave 15 and not at 14, taken up by his reply; the crack held at again,
// now taking him down, no pipeline made going in, the quest's step done by walking in; the chamber's stone
// (`trialsStone.ts`: its light, the frame's cost, its card); and out by the way up, back before the crack. Its
// canaries: the crack's lock let go (a hold before the quest must be found taking him down), the stone hidden and its
// card made wider than the window, the wall at the island's rim let go (`trialsCavern.ts`: he must walk off it).
import type { Lab, Pictured, Report } from './lab';
import { Vec3 } from './sceneApi.ts';
import { stand, useByE, viewAs, DOOR_FRAMES } from './houses';
import { holdThroughDoor } from './housesDoor';
import { toVillage } from './village';
import { stoneChecked } from './trialsStone';
import { cavernChecked } from './trialsCavern';
import { tunnelChecked } from './trialsTunnel';
import { spiresChecked } from './trialsSpires';
import { crystalsChecked } from './trialsCrystals';
import { trackerChecked } from './trialsTracker';
import { chamberUnarmed, yardArmed } from './trialsUnarmed';
import { G } from '../../../src/state';
import type { LegIK } from '../../../src/entities/models/ik';
import { labelSays, objectNear, villageObject, HOLD_TO_USE } from '../../../src/game/village';
import { keyScenePlaying } from '../../../src/game/keyScene';
import { holdToSkip } from './sceneSkip';
import { waysChecked } from './trialsWays';
import { holdHour } from '../../../src/game/clock';
import { faceCamera, settleCamera } from '../../../src/core/renderer';
import { lockRoom } from '../../../src/game/rooms';
import { openRuins, trialsLock, trialsOf, type TrialsQuestApi, wakeChamber } from '../../../src/game/trialsQuest';
import { rubbleSounds } from '../../../src/core/sounds/rubble';
import { CHAMBER, CRACK, CRACK_OUT, RUINS, STAIR, TRIALS_WAVE } from '../../../src/data/sunkenTrials';
import { PIPELINES } from '../../../src/engine/pipelinesAside';
import { talkNode, talkOpen } from '../../../src/ui/screens/talk/talk';
import { builtRoom } from './roomFrame';

/** `--canary`: the crack's lock let go, the stone hidden, its card made wider than the window. */
export interface TrialsOptions { canary: boolean }

/** the frames a stand settles for */
const SETTLE = 20;
/** the lab's frames a second */
const FRAMES_A_SECOND = 60;
/** the frames E is held at the shut crack: its whole hold and a half again */
const SHUT_HOLD = Math.ceil(HOLD_TO_USE * FRAMES_A_SECOND * 1.5);
/** how far out from the crack's mouth, and how far along the strip behind the hall, its face is pictured from (m: the
 *  hall's back wall stands 4 m before it) */
const FACE_BACK = 2.6, FACE_ASIDE = 1.1;
/** how far from before the crack he may come out (m) */
const OUT_WITHIN = 0.6;
/** the ruins' middle, a little over the ground, where their pictures are framed */
const RUINS_MIDDLE = new Vec3(RUINS.x, 0.8, RUINS.z);
/** the hours the ruins are pictured at */
const RUINS_HOURS: readonly { hour: number; name: string }[] = [{ hour: 12, name: 'day' }, { hour: 0, name: 'night' }];
/** Hollis's reply that offers the quest, and his that takes it up (`data/talk.ts`) */
const OFFER = 'The ruins behind the hall?';
const TAKE = 'I’ll go down and see.';
/** what's asked between the offer and the take, as his talk's thread runs (round 25: one conversation) */
const THREAD = ['What is down there?', 'And the key?'];
/** frames for his lines to show in full (a click on them shows the rest) */
const TALK_FRAMES = 30;

/** What a step found: its lines and its problems. */
interface Found { lines: string[]; problems: string[] }

/** This hero's quest made fresh, and his best waves set to `wave` everywhere. */
function heroAt(wave: number): void {
  const quest = trialsOf();
  Object.assign(quest, { started: false, found: false, touched: false, done: false, key: false, open: false });
  const records = G.profile.records;
  records.bestWave = wave;
  records.bestReached = {};
  records.bestBanked = {};
}

/** The camera turned and settled behind him as he faces `facing` (rad about y). */
function turnTo(facing: number): void {
  faceCamera(facing);
  settleCamera(G.player.pos);
}

/** The ruins from above, by day and by night. */
async function ruinsPictured(lab: Lab, moments: Pictured[]): Promise<void> {
  await viewAs(lab, 'top');
  for (const { hour, name } of RUINS_HOURS) {
    holdHour(hour);
    // (stood among them facing the palisade, seen from above as the player sees them, over the hall's back wall)
    await stand(lab, [RUINS_MIDDLE.x + 1.5, RUINS_MIDDLE.z + 0.9], Math.PI);
    turnTo(Math.PI);
    await lab.step(SETTLE);
    moments.push(await lab.screen(`trials-ruins-${name}`, [`the ruins behind the hall at ${hour}:00`]));
  }
  holdHour(12);
}

/** The crack's rock face from back and aside, as a player walking up to it sees it (`label`, `note`). */
async function crackFace(lab: Lab, moments: Pictured[], label: string, note: string): Promise<void> {
  const s = Math.sin(CRACK.facing), c = Math.cos(CRACK.facing);
  const x = CRACK.x + s * FACE_BACK + c * FACE_ASIDE, z = CRACK.z + c * FACE_BACK - s * FACE_ASIDE;
  const facing = Math.atan2(CRACK.x - x, CRACK.z - z);
  await viewAs(lab, 'third');
  await stand(lab, [x, z], facing);
  turnTo(facing);
  await lab.step(SETTLE);
  moments.push(await lab.screen(label, [note]));
}

/** The crack held at before the quest: he must stay in the village (`unlocked`: the canary's lock let go). */
async function shutCrack(lab: Lab, moments: Pictured[], unlocked: boolean): Promise<Found & { caught: boolean }> {
  const lines: string[] = [];
  const problems: string[] = [];
  const crack = villageObject('crack');
  if (!crack) throw new Error('lab: trials: the village has no crack object');
  await viewAs(lab, 'third');
  await stand(lab, crack.stand, CRACK.facing + Math.PI);
  turnTo(CRACK.facing + Math.PI);
  await lab.step(SETTLE);
  if (unlocked) lockRoom('trials', () => null);
  const quest = (G as unknown as { trialsQuest?: TrialsQuestApi }).trialsQuest;
  const line = quest?.lockedLine() ?? null;
  // (the fallen stone heard as the hold tries it: round 15's "satisfying sound", asked of its sounds' module)
  const shove = rubbleSounds.shut;
  let shoved = 0;
  rubbleSounds.shut = () => {
    shoved++;
    shove();
  };
  await lab.step(SHUT_HOLD, () => ({ keys: ['e'] }));
  rubbleSounds.shut = shove;
  await lab.step(SETTLE);
  const wentDown = G.arena.room === 'trials';
  moments.push(await lab.screen('trials-crack-locked', [`E held at the crack before the quest: "${line ?? 'none'}"`]));
  lines.push(`the crack before the quest: held ${(SHUT_HOLD / FRAMES_A_SECOND).toFixed(1)} s, `
    + `${wentDown ? 'took him down' : 'he stays in the village'}, its line "${line ?? 'none'}", `
    + `the fallen stone heard ${shoved} time(s)`);
  if (!unlocked && shoved < 1) problems.push('the shut crack was tried and its fallen stone made no sound');
  if (!unlocked && wentDown) problems.push('the crack took him down before Hollis\'s quest was begun');
  if (!unlocked && line !== CHAMBER.locked) problems.push(`the shut crack says "${line}", not "${CHAMBER.locked}"`);
  if (unlocked) {
    // (put back as the game has it, and him back out)
    lockRoom('trials', trialsLock);
    if (wentDown) await leaveChamber(lab, moments, false);
  }
  return { lines, problems, caught: wentDown };
}

/** The reply named `text` in the talk, or null. */
const reply = (text: string): HTMLButtonElement | null => [...document.querySelectorAll<HTMLButtonElement>(
  '#talk .tk-reply')].find((b) => b.querySelector('.tx')?.textContent === text) ?? null;

/** Hollis talked to by E in the library, at `wave`: whether he offers the quest. */
async function hollisAt(lab: Lab, wave: number, moments: Pictured[]):
  Promise<{ offered: boolean; problems: string[] }> {
  const problems: string[] = [];
  heroAt(wave);
  const him = villageObject('scholar');
  if (!him) throw new Error('lab: trials: no scholar in the library');
  await stand(lab, him.stand, Math.PI);
  await useByE(lab, him, problems);
  await lab.step(TALK_FRAMES);
  if (!talkOpen()) return { offered: false, problems: [...problems, `wave ${wave}: E at Hollis opened no talk`] };
  await lab.clickOn(document.querySelector('#talk .tk-says')!);
  await lab.step(TALK_FRAMES);
  const offered = reply(OFFER) !== null;
  if (offered) moments.push(await lab.screen('trials-hollis-offers', [`wave ${wave}: Hollis offers the quest`]));
  return { offered, problems };
}

/** Into the library, Hollis at wave 14 (no offer) and 15 (offered, taken up), and out again. */
async function hollisOffers(lab: Lab, moments: Pictured[]): Promise<Found> {
  const lines: string[] = [];
  const problems: string[] = [];
  const door = villageObject('libraryDoor')!;
  await stand(lab, door.stand, 0);
  problems.push(...await holdThroughDoor(lab, door, moments, null));
  await lab.until(() => G.arena.room === 'library', DOOR_FRAMES, 'the library\'s door never took him in');
  const rounds = builtRoom('library').rounds?.();
  if (rounds) rounds.hold = true;
  delete G.profile.talk;
  const before = await hollisAt(lab, TRIALS_WAVE - 1, moments);
  problems.push(...before.problems);
  if (before.offered) problems.push(`Hollis offers the quest at wave ${TRIALS_WAVE - 1}`);
  await lab.step(1, () => ({ keys: ['escape'] }));
  await lab.step(SETTLE);
  const at = await hollisAt(lab, TRIALS_WAVE, moments);
  problems.push(...at.problems);
  if (!at.offered) problems.push(`Hollis offers no quest at wave ${TRIALS_WAVE}`);
  const offer = reply(OFFER);
  if (offer) {
    await lab.clickOn(offer);
    await lab.step(TALK_FRAMES);
    for (const asked of THREAD) {
      const next = reply(asked);
      if (!next) {
        problems.push(`Hollis's thread offers no "${asked}" at "${talkNode()}"`);
        break;
      }
      await lab.clickOn(next);
      await lab.step(TALK_FRAMES);
    }
    const take = reply(TAKE);
    if (take) await lab.clickOn(take);
    else problems.push(`Hollis's quest offers no "${TAKE}" at "${talkNode()}"`);
    await lab.step(TALK_FRAMES);
  }
  const started = trialsOf().started;
  if (!started) problems.push('Hollis\'s quest wasn\'t taken up by his reply');
  if (keyScenePlaying()) await holdToSkip(lab, keyScenePlaying);
  if (talkOpen()) await lab.step(1, () => ({ keys: ['escape'] }));
  await lab.step(SETTLE);
  if (rounds) rounds.hold = false;
  lines.push(`Hollis: wave ${TRIALS_WAVE - 1} ${before.offered ? 'offered' : 'no offer'}, wave ${TRIALS_WAVE} `
    + `${at.offered ? 'offered' : 'no offer'}; quest ${started ? 'taken up' : 'not taken up'}`);
  const way = villageObject('libraryOut')!;
  await stand(lab, way.stand, 0);
  problems.push(...await holdThroughDoor(lab, way, moments, null));
  await lab.until(() => G.arena.room === null, DOOR_FRAMES, 'the library\'s door inside never let him out');
  return { lines, problems };
}

/** The crack held at with the quest begun: down into the chamber, nothing made, the step done. */
async function intoChamber(lab: Lab, moments: Pictured[]): Promise<Found> {
  const lines: string[] = [];
  const problems: string[] = [];
  const crack = villageObject('crack')!;
  // (the Sunken Key turned without its cutscene, lab ruinswake's: round 20)
  openRuins();
  wakeChamber(); // (the chamber awake: its waking is `lab chamberwake`'s)
  await crackFace(lab, moments, 'trials-crack-face-open', 'the crack with the quest begun: its light deep in it');
  await stand(lab, [CRACK.x, CRACK.z + CRACK_OUT], Math.PI);
  turnTo(Math.PI);
  if (objectNear() === crack) problems.push('Descend is already in reach on the court');
  const down = STAIR.steps * STAIR.tread + STAIR.landing;
  const legs = lab.model.root.userData.legs as LegIK;
  let low = 0;
  await lab.step(120, () => ({ keys: ['w'] }), () => {
    for (const foot of legs.feet) if (foot.state === 'plant') low = Math.min(low, foot.P.y);
  });
  await lab.step(SETTLE);
  const gap = G.player.pos.z - (CRACK.z - down);
  const depth = -G.player.obj.position.y;
  lines.push(
    `Sunken Stair: walked ${depth.toFixed(2)} m down, ${gap.toFixed(2)} m from the doorway, foot planted at ` +
    `${low.toFixed(2)} m`
  );
  if (Math.abs(low + STAIR.steps * STAIR.rise) > 0.15) problems.push('no foot planted on the landing');
  if (gap < 0 || gap > 1 || Math.abs(depth - STAIR.steps * STAIR.rise) > 0.08) {
    problems.push('the walk down missed the landing');
  }
  if (Math.abs(crack.at[1] - (CRACK.z - down)) > 0.1) problems.push('Descend is off the portal');
  moments.push(await lab.screen('trials-crack-open', ['on the landing at the open portal']));
  if (objectNear() !== crack) throw new Error(`Descend out of reach: ${lines.join(', ')}`);
  const before = PIPELINES.made;
  const held = await holdThroughDoor(lab, crack, moments, 'trials-crack-hold');
  problems.push(...held.filter((p) => !p.includes('not its house\'s name')));
  const says = labelSays(crack).says;
  if (!says.includes(crack.name ?? '')) problems.push(`the crack's prompt says "${says}", not its name`);
  await lab.until(() => G.arena.room === 'trials', DOOR_FRAMES, 'the crack never took him down');
  await lab.step(SETTLE);
  const made = PIPELINES.made - before;
  const found = trialsOf().found;
  if (made) problems.push(`${made} pipelines made going down into the chamber`);
  if (!found) problems.push('walking into the chamber left the quest\'s step undone');
  if (G.arena.groupOf('village').visible) problems.push('the village is drawn in the chamber');
  moments.push(await lab.screen('trials-chamber-in', ['walking into the Stone Chamber']));
  lines.push(`down the crack: in the chamber, ${made} pipelines made, the step ${found ? 'done' : 'not done'}`);
  return { lines, problems };
}

/** Out by the way up, back before the crack (`check`: say what's wrong). */
async function leaveChamber(lab: Lab, moments: Pictured[], check = true): Promise<Found> {
  const lines: string[] = [];
  const problems: string[] = [];
  const way = villageObject('trialsOut');
  if (!way) throw new Error('lab: trials: the chamber has no way out');
  await stand(lab, way.stand, 0);
  const held = await holdThroughDoor(lab, way, moments, check ? 'trials-way-up-hold' : null);
  await lab.until(() => G.arena.room === null, DOOR_FRAMES, 'the way up never let him out');
  await lab.step(SETTLE);
  const outX = CRACK.x + Math.sin(CRACK.facing) * CRACK_OUT;
  const outZ = CRACK.z + Math.cos(CRACK.facing) * CRACK_OUT;
  const off = Math.hypot(G.player.pos.x - outX, G.player.pos.z - outZ);
  lines.push(`out by the way up: ${off.toFixed(2)} m from before the crack`);
  if (check) {
    problems.push(...held);
    if (off > OUT_WITHIN) problems.push(`out of the chamber he came out ${off.toFixed(2)} m from before the crack`);
    if (!G.arena.groupOf('village').visible) problems.push('out of the chamber, the village isn\'t shown');
  }
  return { lines, problems };
}

/** `lab trials`. */
export async function trials(lab: Lab, options: TrialsOptions): Promise<Report> {
  await toVillage(lab);
  if (!builtRoom('trials')) return { text: 'no stone chamber in this tree', problems: ['no trials room built'] };
  lab.drawing = true;
  const moments: Pictured[] = [];
  const found: Found[] = [];
  heroAt(TRIALS_WAVE - 1);
  await ruinsPictured(lab, moments);
  await crackFace(lab, moments, 'trials-crack-face', 'the sunken stair among the ruins, shut');
  const ways = await waysChecked(lab, options.canary);
  found.push(ways);
  const shut = await shutCrack(lab, moments, false);
  found.push(shut);
  const canaryShut = options.canary ? await shutCrack(lab, moments, true) : null;
  found.push(await hollisOffers(lab, moments));
  const tracker = await trackerChecked(lab, moments, options.canary);
  found.push(tracker);
  found.push(await intoChamber(lab, moments));
  found.push(await chamberUnarmed(lab, moments));
  const cavern = await cavernChecked(lab, moments, options.canary);
  found.push(cavern);
  const tunnel = await tunnelChecked(lab, moments, options.canary);
  found.push(tunnel);
  const spires = spiresChecked(options.canary);
  found.push(spires);
  const crystals = crystalsChecked(options.canary);
  found.push(crystals);
  const stone = await stoneChecked(lab, moments, options.canary);
  found.push(stone);
  found.push(await leaveChamber(lab, moments));
  const yard = options.canary ? await yardArmed(lab) : null;
  if (yard) found.push({ lines: [yard.line], problems: [] });
  holdHour(null);
  const lines = found.flatMap((f) => f.lines);
  const problems = found.flatMap((f) => f.problems);
  if (!options.canary) return { text: lines.join('\n'), problems, moments };
  const caught = (canaryShut?.caught ?? false) && ways.caught && stone.caught && cavern.caught && tracker.caught
    && tunnel.caught && spires.caught && crystals.caught && (yard?.caught ?? false);
  const lockSeen = canaryShut?.caught ? 'found' : 'unseen';
  lines.push(`canary: ${caught ? 'caught' : 'missed'} (the crack's lock let go: ${lockSeen}`
    + `; the way round the hall's west side blocked: ${ways.caught ? 'found' : 'unseen'}`
    + `; the stone hidden and its card too wide: ${stone.caught ? 'found' : 'unseen'}`
    + `; the wall let go at the rim: ${cavern.caught ? 'found' : 'unseen'}`
    + `; the card's title on one line: ${tracker.caught ? 'found' : 'unseen'}`
    + `; a slice across from the eye cut: ${tunnel.caught ? 'found' : 'unseen'}`
    + `; a rock moved onto a spire: ${spires.caught ? 'found' : 'unseen'}`
    + `; a tower's shaft lifted off its rock: ${crystals.caught ? 'found' : 'unseen'}`
    + `; armed and the dummies named in the yard itself: ${yard?.caught ? 'found' : 'unseen'})`);
  const missed = caught ? [] : ['canary: a planted fault went unseen'];
  return { text: lines.join('\n'), problems: [...problems, ...missed], moments };
}
