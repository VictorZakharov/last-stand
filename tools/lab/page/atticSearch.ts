// `lab attic --parts search`: the search of the attic and the scene it comes to, as a player does it from the moment
// he's up the ladder with Odo: the shutters, the wardrobe, the cloth, each walked to and used with E in its turn, then
// the scene played through to the gate. Read on the way:
// - that each thing is offered only in its turn, and moves the quest on by its one step;
// - that Odo never moves faster than a man where he's seen (`LEAPS`), that both his hands are on the horn as he blows
//   it (`HOLD_OFF`), and that nothing solid stands between the camera and his face in the attic's shots;
// - that no pipeline is asked for late, that it ends in the village with the horn over the gate, the hero let go, and
//   that the same scene skipped leaves everything as the played one does.
// Its canary offers the cloth before its turn, and takes the horn off its beam at the end: both must be caught.
import { G } from '../../../src/state';
import { PIPELINES } from '../../../src/engine/pipelinesAside';
import { ATTIC, atticStep } from '../../../src/game/atticQuest';
import { hornFilmReady } from '../../../src/game/hornFilm';
import { hornScenePlaying, hornSceneStep } from '../../../src/game/hornScene';
import { odoOut } from '../../../src/game/odoLead';
import { intoRoomNow, readyEveryRoom } from '../../../src/game/rooms';
import { HOLD_TO_USE, objectNear, villageObject } from '../../../src/game/village';
import { captionSaid } from '../../../src/ui/sceneCaption';
import { gateHornNode } from '../../../src/world/places/gatehorn';
import type { ViewMode } from '../../../src/core/renderer';
import { between, odoMade, SIGHT_EVERY } from './attic';
import { viewAs } from './houses';
import type { Lab, Pictured, Report } from './lab';
import { Vec3 } from './sceneApi.ts';
import { toVillage } from './village';

/** the furthest Odo may go in a frame (m), and the longest the scene may take (frames) */
const LEAPS = 0.05, SCENE_FRAMES = 90 * 60;
/** the longest its set may take to be ready (ms) */
const SET_MS = 20_000;
/** the things of the search, in their turn, and the step each leaves the quest at (the cloth's, at the scene's end) */
const TURNS = [['atticShutters', ATTIC.light], ['atticWardrobe', ATTIC.den], ['atticCloth', ATTIC.done]] as const;

/** What this part of `lab attic` is asked. */
export interface SearchOptions { view: ViewMode; every: number; canary: boolean }

/** The attic with both of them up in it, nothing of it done. */
async function upThere(lab: Lab, view: ViewMode): Promise<void> {
  await toVillage(lab);
  G.profile.questAttic = ATTIC.up;
  await readyEveryRoom(['attic', 'oldWall']);
  intoRoomNow('attic');
  await viewAs(lab, view);
  await odoMade(lab);
  await lab.step(30);
}

/** E at `id`, walked to; what was wrong with it. */
async function used(lab: Lab, id: string, watch: () => Promise<void>): Promise<string[]> {
  const object = villageObject(id)!, wrong: string[] = [];
  for (const [other] of TURNS) {
    const away = !!villageObject(other)!.away?.();
    if ((other === id) === away) wrong.push(`${other} is ${away ? 'not ' : ''}offered at the turn of ${id}`);
  }
  G.player.walkTo = new Vec3(object.stand[0], 0, object.stand[1]);
  for (let k = 0; k < 500 && G.player.walkTo; k++) await watch();
  G.player.facing = Math.atan2(object.at[0] - G.player.pos.x, object.at[1] - G.player.pos.z);
  await watch();
  const near = objectNear()?.id, { x, z } = G.player.pos;
  if (near !== id) wrong.push(`by ${id} he is near ${near ?? 'nothing'} (at ${x.toFixed(2)}, ${z.toFixed(2)})`);
  await lab.step(Math.ceil(HOLD_TO_USE * 60) + 4, () => ({ keys: ['e'] }));
  return wrong;
}

/** Whether the scene begins, its set given the browser's own time to be made in. */
async function begun(lab: Lab): Promise<boolean> {
  const { realNow, realFrame } = window.__labClock, from = realNow();
  while (!hornScenePlaying() && realNow() - from < SET_MS) {
    await lab.step(1);
    await realFrame();
  }
  return hornScenePlaying();
}

/** The three things used in their turn, the scene played, then skipped. */
export async function atticSearch(lab: Lab, { view, every, canary }: SearchOptions): Promise<Report> {
  const moments: Pictured[] = [], problems: string[] = [], lines: string[] = [], said = new Set<string>();
  await lab.reduceMotion(false);
  await upThere(lab, view);
  const was = odoOut()!.root.position.clone(), now = new Vec3();
  let frame = 0, leap = 0;
  const watch = async (): Promise<void> => {
    await lab.step(1);
    now.copy(odoOut()!.root.position);
    if (!hornScenePlaying()) leap = Math.max(leap, Math.hypot(now.x - was.x, now.z - was.z));
    was.copy(now);
    const line = captionSaid();
    if (line) said.add(line);
    if (frame % every === 0) moments.push(await lab.screen(`search ${view}, frame ${frame}: step ${atticStep()}`));
    frame++;
  };
  if (canary) villageObject('atticCloth')!.away = () => false;
  for (const [id, leaves] of TURNS.slice(0, 2)) {
    problems.push(...await used(lab, id, watch));
    for (let k = 0; k < 600 && atticStep() < leaves; k++) await watch();
    if (atticStep() !== leaves) problems.push(`${id} left the quest at ${atticStep()}, not ${leaves}`);
    for (let k = 0; k < 420; k++) await watch();
  }
  problems.push(...await used(lab, 'atticCloth', watch));
  if (!await begun(lab)) {
    const waits = `the old wall ${hornFilmReady() ? 'ready' : 'not ready'}, Odo ${odoOut() ? 'there' : 'not there'}`;
    problems.push(`the scene never began (${waits}, the quest at ${atticStep()})`);
    return { text: 'the scene never began', problems, moments };
  }
  const late = PIPELINES.late;
  let seen = 0, hidden = 0, step = hornSceneStep();
  const head = new Vec3(), blocks = new Map<string, number>();
  while (hornScenePlaying() && seen < SCENE_FRAMES) {
    await watch();
    if (hornSceneStep() !== step) {
      step = hornSceneStep();
      await lab.step(45);
      moments.push(await lab.screen(`the scene: ${step ?? 'over'}`));
    }
    if ((step === 'lift' || step === 'blow') && seen % SIGHT_EVERY === 0) {
      const eyes = odoOut()!.root.position;
      const by = between(head.set(eyes.x, eyes.y + 1.55, eyes.z));
      if (by && by !== 'merchant') {
        hidden += SIGHT_EVERY;
        blocks.set(by, (blocks.get(by) ?? 0) + SIGHT_EVERY);
      }
    }
    seen++;
  }
  if (canary) gateHornNode()!.visible = false;
  lines.push(`the scene: ${(seen / 60).toFixed(1)} s, ${said.size} lines said, `
    + `${PIPELINES.late - late} late pipelines, Odo ${(leap * 100).toFixed(1)} cm a frame at most`);
  if (leap > LEAPS) problems.push(`Odo moved ${(leap * 100).toFixed(0)} cm in a frame`);
  const by = [...blocks].map(([name, n]) => `${name} ${n}`).join(', ');
  if (hidden > 24) problems.push(`Odo's face hidden for ${hidden} frames, by ${by}`);
  if (PIPELINES.late > late) problems.push(`${PIPELINES.late - late} pipelines asked for late`);
  problems.push(...endedWell('played'));
  await lab.step(90);
  moments.push(await lab.screen('after it, by the gate'));
  if (canary) {
    const caught = [/offered at the turn/, /not over the gate/].filter((p) => problems.some((q) => p.test(q))).length;
    const unseen = caught === 2 ? [] : ['canary: a planted fault went unseen'];
    return { text: `canary: ${caught} of 2 caught`, problems: unseen, moments };
  }
  // --- once more, and skipped in the attic ---
  await upThere(lab, view);
  G.profile.questAttic = ATTIC.den;
  await lab.step(60);
  problems.push(...await used(lab, 'atticCloth', watch));
  await lab.step(60);
  await lab.step(80, () => ({ keys: ['e'] }));
  if (hornScenePlaying()) problems.push('E held did not skip it');
  problems.push(...endedWell('skipped'));
  return { text: lines.join('\n'), problems, moments };
}

/** What isn't as the scene should leave it. */
function endedWell(how: string): string[] {
  const wrong: string[] = [], horn = gateHornNode();
  if (atticStep() !== ATTIC.done) wrong.push(`${how}: the quest stands at ${atticStep()}`);
  if (G.arena.room !== null) wrong.push(`${how}: he ended in ${G.arena.room}`);
  if (!horn?.visible) wrong.push(`${how}: the horn is not over the gate`);
  if (G.player.seized || G.player.inScene || !G.player.obj.visible) wrong.push(`${how}: the hero was not let go`);
  return wrong;
}
