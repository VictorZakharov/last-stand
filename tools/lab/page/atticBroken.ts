// `lab attic --parts broken`: Odo's quest cut short where it has the hero or the camera held, and come back to: a run
// begun (as a co-op host begins one, whatever his guest is at) while Odo has his say at the ladder, while the wardrobe
// is pushed and in the middle of the scene; the page reloaded with the step kept; and another hero of the slot, who
// never began it. After each the hero must be on his own feet, the quest at the step he had reached, Odo out where that
// step has him (or in his shop), and the horn over the gate only once it's been brought there.
// Last, that he's never both leading and off to the forge (atticOneOdo.ts).
// Its canary holds the hero after the first, forgets the step kept before the reload and sends the leading Odo to the
// forge: all three must be caught.
import { G } from '../../../src/state';
import { ATTIC, atticStep } from '../../../src/game/atticQuest';
import { hornScenePlaying } from '../../../src/game/hornScene';
import { searching } from '../../../src/game/atticSearch';
import { LEAD, leadOver, odoLeg, odoOut } from '../../../src/game/odoLead';
import { HALL_LADDER } from '../../../src/data/ladders';
import { HALL, TERRACE } from '../../../src/data/village';
import { intoRoomNow, readyEveryRoom } from '../../../src/game/rooms';
import { villageObject } from '../../../src/game/village';
import { useOf } from '../../../src/game/villageUses';
import { loadProfile, saveProfile } from '../../../src/loot/profile';
import { gateHornNode } from '../../../src/world/places/gatehorn';
import { odoMade } from './attic';
import { oneOdo } from './atticOneOdo';
import { lookingAt, viewAs } from './houses';
import type { Lab, Pictured, Report } from './lab';
import { toVillage } from './village';

/** frames for a thing begun to be well under way, and for the village to have settled after it */
const INTO = 70, AFTER = 40;
/** the most a thing may take to begin (frames), and the scene's set to be made (ms) */
const BEGINS = 900, SET_MS = 20_000;

/** What isn't as it should be with the hero back in the village at `step`. */
function after(how: string, step: number): string[] {
  const wrong: string[] = [], { player } = G;
  if (atticStep() !== step) wrong.push(`${how}: the quest stands at ${atticStep()}, not ${step}`);
  if (player.seized || player.inScene || player.scenePose) wrong.push(`${how}: the hero was not let go`);
  if (!player.obj.visible) wrong.push(`${how}: the hero is not seen`);
  if (hornScenePlaying() || searching()) wrong.push(`${how}: it still plays`);
  if (!!gateHornNode()?.visible !== step >= ATTIC.done) wrong.push(`${how}: the horn is wrong over the gate`);
  const out = step > ATTIC.none && step < ATTIC.done;
  if (!!odoOut() !== out) wrong.push(`${how}: Odo is ${out ? 'nowhere' : 'out'}`);
  return wrong;
}

/** The quest cut short in each of its held moments, and what each left wrong. */
export async function atticBroken(lab: Lab, canary: boolean): Promise<Report> {
  const problems: string[] = [], lines: string[] = [], moments: Pictured[] = [];
  /** A run begun on it as it is, and left again: back in the village, Odo given the time to be made. */
  const broken = async (how: string, step: number): Promise<void> => {
    moments.push(await lab.screen(`${how}, as the run begins`));
    await lab.enterRun();
    if (G.player.seized || G.player.inScene) problems.push(`${how}: held as the run began`);
    await toVillage(lab);
    await odoMade(lab);
    await lab.step(AFTER);
    if (canary && step === ATTIC.led) G.player.seize(9);
    const wrong = after(how, step);
    problems.push(...wrong);
    lines.push(`${how}: ${wrong.length ? 'wrong' : 'as it should be'}`);
  };
  const inAttic = async (step: number): Promise<void> => {
    G.profile.questAttic = step;
    await readyEveryRoom(['attic', 'oldWall']);
    intoRoomNow('attic');
    await odoMade(lab);
    await lab.step(AFTER);
  };

  await toVillage(lab);
  await viewAs(lab, 'third');

  // --- Odo's word at the ladder, the hero held to hear it ---
  G.profile.questAttic = ATTIC.led;
  await lookingAt(lab, [TERRACE.x, HALL.inFront - 1.3], Math.PI);
  await odoMade(lab);
  odoOut()!.put(HALL_LADDER.x - LEAD.foot[0], HALL_LADDER.z + LEAD.foot[1], -1.1);
  await lab.until(() => odoLeg() === 'speaks', BEGINS, 'Odo never spoke at the ladder');
  await lab.step(INTO);
  if (!G.player.seized) problems.push('Odo\'s word: the hero was not held, so nothing was tried');
  await broken('Odo\'s word', ATTIC.led);

  // --- the wardrobe half way ---
  await inAttic(ATTIC.light);
  useOf('wardrobe').use(villageObject('atticWardrobe')!);
  await lab.step(INTO);
  if (!searching()) problems.push('the wardrobe: it was not being pushed, so nothing was tried');
  await broken('the wardrobe', ATTIC.light);

  // --- the scene, in its flashback ---
  await lab.reduceMotion(false);
  await inAttic(ATTIC.den);
  useOf('hornCloth').use(villageObject('atticCloth')!);
  const { realNow, realFrame } = window.__labClock, from = realNow();
  while (!hornScenePlaying() && realNow() - from < SET_MS) {
    await lab.step(1);
    await realFrame();
  }
  if (!hornScenePlaying()) problems.push('the scene: it never began, so nothing was tried');
  await lab.until(() => G.arena.room === 'oldWall', 60 * 60, 'the scene never came to the old wall');
  await lab.step(INTO);
  await broken('the scene', ATTIC.den);
  await lab.reduceMotion(true);

  // --- the page reloaded: the profile read again as a boot reads it, and Odo made anew ---
  G.profile.questAttic = canary ? ATTIC.none : ATTIC.den;
  saveProfile(G.profile);
  leadOver();
  const kept = G.profile = loadProfile(G.profile.classId);
  if (!canary) await odoMade(lab);
  await lab.step(AFTER);
  problems.push(...after('a reload', ATTIC.den));
  const odo = odoOut()?.root.position;
  if (odo && Math.hypot(odo.x - HALL_LADDER.x, odo.z - HALL_LADDER.z) > 2) {
    problems.push('a reload: Odo is not by the ladder');
  }
  lines.push(`a reload: the quest at ${kept.questAttic}`);

  // --- a hero who never began it ---
  G.profile.questAttic = ATTIC.none;
  await lab.step(AFTER);
  problems.push(...after('another hero', ATTIC.none));

  const one = await oneOdo(lab, canary);
  problems.push(...one.problems);
  lines.push(one.line);

  if (canary) {
    const caught = [/Odo's word: the hero was not let go/, /a reload: the quest stands/, /two of him/]
      .filter((p) => problems.some((q) => p.test(q))).length;
    return { text: `canary: ${caught} of 3 caught`, moments,
      problems: caught === 3 ? [] : ['canary: a planted fault went unseen'] };
  }
  return { text: lines.join('\n'), problems, moments };
}
