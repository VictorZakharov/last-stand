// `lab insights` (#964): the library's Insights played through. In the run the lab boots into: the bonus against the
// foe studied alone (on real foes spawned there), its budget drained by the damage dealt that foe alone and ended at
// its budget (`insightsBudget.ts`), and at most five on. Then in the library, by the game's own input: the scroll
// shelf's list by E (a foe met open, one not met and an unbeaten boss shut), a study begun by a click, each lit book
// walked to by the game's own walk (`goTo`, as a click on the floor walks him), taken up and read with his weapon
// away, the leave prompt raised by a key and gone again with no more input, the study done and its Insight on; a
// second study left by F and nothing of it kept; the knowledge menu at the desk (its rows' columns lined up), its
// budget bars (`insightsBars.ts`), and the foe's guide page with what its books told. Two to four partners' books
// never at one spot; each book's take is Hollis's beats in Hollis's order. Each fault planted by `--canary` must be
// caught.
import { Vec3, type Node } from './sceneApi.ts';
import { isWeapon } from './strike';
import type { Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { putAway } from '../../../src/perf/consent';
import { spawnEnemy } from '../../../src/entities/spawner';
import { INSIGHTS, INSIGHT_DEFS } from '../../../src/data/insights';
import { activeInsights, insightShare, insightsPlant, known, learn, switchInsight } from '../../../src/game/insights';
import { budgetDrains } from './insightsBudget';
import {
  beginStudy, leaveStudy, shelfLit, studyLab, studyPlant, studyPrompt, studying,
} from '../../../src/game/study';
import { sourcePlant, standWorld, type Source } from '../../../src/game/studyBooks';
import { claimPlant } from '../../../src/world/shelfSlots';
import { lecternStands } from './insightsCorner';
import { menuTabs } from './insightsMenu';
import { studyWithNone } from './insightsNone';
import { outlinePlant, outlineRead } from './insightsOutline';
import { viewMode } from '../../../src/core/renderer';
import { readKeyAndPutBack } from './insightsReadKey';
import { takesEverywhere } from './insightsReach';
import { roomPlan, tablesBySides } from './insightsTables';
import { cardShows, listFits, plateHangs } from './insightsList';
import { readPlant } from '../../../src/entities/models/readPose';
import {
  BookWatch, apartFromHollis, instanceShown, hollisKeepsOff, hollisLaysDown, judgeHold, judgeWatch, partnersApart,
  spread,
} from './insightsBooks';
import { shelf } from '../../../src/world/scrollShelf';
import { loadProfile } from '../../../src/loot/profile';
import { study } from '../../../src/world/studyBooks';
import { goTo, villageObject } from '../../../src/game/village';
import { openGuide } from '../../../src/ui/guide/index';
import { toVillage } from './village';
import { readingSaid } from '../../../src/net/reading';
import { learntSeen, learntShown } from '../../../src/ui/screens/study/learnt';
import { studyBarPlant } from '../../../src/ui/screens/study/studyHudSheet';
import { shelfMarkerFollows } from './insightsShelfMarker';
import {
  eyesAlone, filmAlone, gapAlone, handsAlone, lookAlone, poseAlone, reachAlone, readAlone, shakeAlone,
} from './insightsAlone';
import {
  FOE, intoLibrary, placeSaid, readAtBook, routeSaid, SETTLE, stand, trail, WALK_MOST, whereHe,
} from './insightsWalk';
import type { Enemy } from '../../../src/entities/enemy';
import type { EnemyId } from '../../../src/data/enemies';
import { builtRoom } from './roomFrame';
import { guideUp, guideWords, inGuide } from './guideShown';

/** `--canary`: every fault planted at once (`plant`). `--pose`: his take and read of a shelf's book alone, pictured
 *  close, for tuning the hold (`--tune readPose.<field>=...`). */
export interface InsightsOptions {
  canary: boolean; pose: boolean; film: boolean; hollis: boolean; beside: boolean; eyes: boolean; gap: boolean;
  hands: boolean; look: boolean; shake: boolean; read: boolean; reach: boolean;
}

/** the study's reading shortened for the run (s, all its books: its own is `INSIGHT_DEFS`'s) */
const READ_HERE = 24;

const shown = (selector: string): boolean => !document.querySelector(selector)?.classList.contains('hidden');
const el = (selector: string): HTMLElement => document.querySelector<HTMLElement>(selector)!;

/** The run the set-up started, as a line says it. */
function runSaid(): string {
  const run = G.run;
  if (!run) return 'none';
  return `wave ${run.wave}${run.training ? ', training' : ''}${run.duel ? ', a duel' : ''}`;
}

/** The bonus and the budget, on foes spawned in the run the lab boots into. */
async function inTheRun(lab: Lab, lines: string[], problems: string[]): Promise<void> {
  await lab.setup({});
  const p = G.profile;
  lines.push(`the lab's run: ${runSaid()}`);
  p.insights = { met: ['husk', 'imp'], known: {} };
  learn('imp');
  learn('husk');
  switchInsight('husk', false);
  const far = (k: number) => new Vec3(18 + k * 2, 0, 18);
  const imp = spawnEnemy('imp', far(0), { wave: 1 }), husk = spawnEnemy('husk', far(1), { wave: 1 });
  const witch = spawnEnemy('witch', far(2), { wave: 1 });
  await lab.step(2);
  const share = (e: Enemy) => insightShare(G.player, e);
  lines.push(`the bonus: imp ×${share(imp).toFixed(2)} (its Insight on), husk ×${share(husk).toFixed(2)} `
    + `(learnt, off), `
    + `witch ×${share(witch).toFixed(2)} (never studied)`);
  if (Math.abs(share(imp) - (1 + INSIGHT_DEFS.imp!.bonus)) > 1e-9) {
    problems.push(`the imp's Insight gives ×${share(imp)}, not its bonus`);
  }
  if (share(husk) !== 1) problems.push(`an Insight switched off still gives ×${share(husk)}`);
  if (share(witch) !== 1) problems.push(`a foe never studied takes ×${share(witch)}`);
  for (const e of [imp, husk, witch]) { e.alive = false;
    e.obj.visible = false; }
  G.enemies = G.enemies.filter((e) => e !== imp && e !== husk && e !== witch);
  await budgetDrains(lab, lines, problems);
  // (the cap: six learnt, five on at most, the sixth refused)
  p.insights = { met: ['brute', 'husk', 'imp', 'mossback', 'thornling', 'witch'], known: {} };
  for (const id of p.insights.met as EnemyId[]) learn(id);
  const on = activeInsights().length, sixth = (p.insights.met as EnemyId[]).find((id) => !known(id)!.on);
  const refused = sixth ? !switchInsight(sixth, true) : false;
  lines.push(`the cap: six learnt, ${on} on, the sixth (${sixth ?? 'none'}) ${refused ? 'refused' : 'switched on'}`);
  if (on > INSIGHTS.mostOn) problems.push(`${on} Insights on at once, over ${INSIGHTS.mostOn}`);
  if (!sixth || !refused) problems.push('a sixth Insight was switched on');
}

/** Whether a node is drawn: it and all it hangs from shown. */
function drawnWhole(node: Node): boolean {
  for (let at: Node | null = node; at; at = at.parent) {
    if (!at.visible) return false;
  }
  return true;
}

/** The way from `hand` down to `part` (`hand`'s child first), or none where `part` isn't under it. */
function pathUnder(part: Node, hand: Node): Node[] {
  const path: Node[] = [];
  for (let at: Node | null = part; at && at !== hand; at = at.parent) path.unshift(at);
  return path;
}

/** The name of a weapon he holds that still shows on his model, or null: a mesh drawn (it and all it hangs from
 *  shown) under either hand, not of the hand itself (`drawnHand`), under a named weapon (`isWeapon`) or a thing a hand
 *  holds (the staff, the bow). Read off his model's tip, the warrior's is a joint of his hand, shown whatever he holds;
 *  read off whatever a hand holds, his grip's joint, shown with its weapons hidden under it. Meshes alone are drawn. */
function weaponShown(): string | null {
  const joints = G.player.model.joints;
  if (!joints) return null;
  let shown: string | null = null;
  for (const hand of [joints.handL, joints.handR]) {
    hand.traverse((part) => {
      if (shown || !('geometry' in part) || !drawnWhole(part)) return;
      const path = pathUnder(part, hand);
      if (path.some((node) => node.userData.drawnHand === true)) return;
      const named = path.find((node) => isWeapon(node));
      shown = named ? named.name : `${path.map((node) => node.name || '?').join('/')} in ${hand.name || 'a hand'}`;
    });
  }
  return shown;
}

/** The hero walked by the game's own walk (a click on the floor's) to `src`'s reading place, a frame read each step
 *  (`watch`), until he's taken its book up. Returns whether he did. */
async function walkTo(lab: Lab, src: Source, watch: BookWatch): Promise<boolean> {
  const at = standWorld(src);
  trail.length = 0;
  let frames = 0;
  goTo(at.x, at.z);
  try {
    await lab.until(() => {
      if (frames === 1) trail.push(`(his route ${routeSaid()})`);
      if (frames++ % TRAIL_EVERY === 0) trail.push(placeSaid(G.player.pos.x, G.player.pos.z));
      watch.sample(studying());
      readAtBook();
      if (studying()?.phase === 'walk' && weaponShown() !== null) watch.armedWalking++;
      return studying()?.phase === 'read' || !studying();
    }, WALK_MOST, 'never reached');
  } catch {
    return false;
  }
  return !!studying();
}

/** how many frames apart his walk's places are kept (`trail`) */
const TRAIL_EVERY = 60;
/** a source as a line says it */
const said = (src: Source): string => `shelf book ${src.id}`;

/** What his state tells his partners while he reads (net/reading.ts): his book and the reading beat. */
function toldPartners(src: Source, lines: string[], problems: string[]): void {
  const rd = readingSaid().rd ?? 0;
  const code = Math.floor((rd - 1) / 3), beat = (rd - 1) % 3, want = 100 + src.id;
  lines.push(`his partners told: ${rd ? `book ${code}, beat ${beat} (1: reading)` : 'nothing'}`);
  if (code !== want || beat !== 1) problems.push(`while reading ${said(src)} his state says ${rd}`);
}

/** how far off the lectern its pictures' camera stands (m) */
const LECTERN_SEEN = 3.0;

/** the corner's close-ups: how far off the shelf's camera stands, where he steps away to, the place the
 *  lectern is seen from as Kenneth saw it (the room, on the shelf's left, a little above), and beside it as he
 *  stands */
const CORNER = {
  distance: 1.7, away: [-3.0, 1.2] as const, seenFrom: [-3.0, 2.2] as const, beside: [-3.8, 2.6] as const,
};

/** The scroll shelf's middle, high on its cabinet (world). */
function shelfWorld(): Vec3 {
  return study.group!.localToWorld(shelf.at.clone().setY(0.75));
}

/** A first visit to the library: the scroll shelf pointed out (its scrolls glowing, its marker over it), as the player
 *  sees it and close; the scrolls and the corner's dressing close. */
async function shelfFirstVisit(lab: Lab, lines: string[], problems: string[]): Promise<Pictured[]> {
  const moments: Pictured[] = [];
  // (at the shelf facing north, the camera behind him: the west wall stands, as it does as he walks in)
  const shelfObject = villageObject('studyShelf')!;
  await stand(lab, shelfObject.stand[0], shelfObject.stand[1], Math.PI);
  await lab.step(30);
  const lit = shelfLit(), glow = shelf.glow?.emissiveIntensity ?? 0;
  lines.push(`a first visit: the shelf ${lit ? 'pointed out' : 'not pointed out'}, its scrolls' glow `
    + `${glow.toFixed(2)}`);
  if (!lit || glow <= 0.2) problems.push('a first visit to the library leaves the scroll shelf plain');
  moments.push(await lab.screen('insights-shelf-first', ['a first visit: the scroll shelf glowing, its marker '
    + 'over it']));
  moments.push(...(await shelfMarkerFollows(lab, lines, problems)));
  // (close: he steps away into the room, facing the wall, and the camera is put between him and it)
  await stand(lab, CORNER.away[0], CORNER.away[1], -Math.PI / 2);
  moments.push(lab.picture('insights-shelf-close', ['back', 'above'], ['the scrolls and the corner, close'],
    { at: shelfWorld(), distance: CORNER.distance }));
  const corner = shelfWorld().setY(1.45);
  moments.push(lab.picture('insights-corner', ['back'], ['the study corner: the board, the sketch, the '
    + 'lectern, the candle stand'],
    { at: corner, distance: 3.4 }));
  const lectern = builtRoom('library').group.getObjectByName('bestiary lectern')!;
  const lecternAt = lectern.localToWorld(new Vec3(0, 1.0, 0));
  // (from the room on the shelf's left, facing the lectern, as Kenneth saw it; and from above)
  const [fromX, fromZ] = CORNER.seenFrom;
  const toLectern = study.group!.worldToLocal(lecternAt.clone());
  const way = Math.atan2(toLectern.x - fromX, toLectern.z - fromZ);
  // (he stands that way from it, past where the camera is put, out of its picture)
  const past = LECTERN_SEEN + 1.2;
  await stand(lab, toLectern.x - Math.sin(way) * past, toLectern.z - Math.cos(way) * past, way);
  moments.push(lab.picture('insights-lectern', ['back', 'above'], ['the lectern with the bestiary, from the '
    + "room on the shelf's left and from above"],
    { at: lecternAt.clone().setY(lecternAt.y - 0.3), distance: LECTERN_SEEN }));
  // (as the player sees it, beside the lectern facing the wall, as Kenneth did)
  await stand(lab, CORNER.beside[0], CORNER.beside[1], -Math.PI / 2);
  moments.push(await lab.screen('insights-lectern-play', ['the lectern by the scroll shelf as the player sees it']));
  await stand(lab, shelfObject.stand[0], shelfObject.stand[1], -Math.PI / 2);
  return moments;
}

/** Once the shelf has been used: plain, and the use kept in the saved profile. */
async function shelfAfter(lab: Lab, lines: string[], problems: string[]): Promise<Pictured[]> {
  const shelfObject = villageObject('studyShelf')!;
  await stand(lab, shelfObject.stand[0], shelfObject.stand[1], Math.PI);
  await lab.step(30);
  const saved = loadProfile(G.profile.classId).insights?.shelfSeen === true;
  lines.push(`after its first use: the shelf ${shelfLit() ? 'still pointed out' : 'plain'}, the use `
    + `${saved ? 'saved' : 'not saved'}`);
  if (shelfLit()) problems.push('the scroll shelf is still pointed out after it was used');
  if (!saved) problems.push('the scroll shelf\'s first use is not kept in the saved profile');
  return [await lab.screen('insights-shelf-after', ['after its first use: the shelf plain'])];
}

/** how near the first book he's walked before its outline is read (m): from across the room it can lie off the
 * screen */
const OUTLINE_FROM = 2.4;
/** The hero walked toward `src`'s reading place until it's `OUTLINE_FROM` off, and stopped there. */
async function nearBook(lab: Lab, src: Source): Promise<void> {
  const at = standWorld(src);
  goTo(at.x, at.z);
  await lab.until(() => Math.hypot(at.x - G.player.pos.x, at.z - G.player.pos.z) < OUTLINE_FROM, WALK_MOST,
    'the first book: never neared');
  G.player.walkTo = null;
  await lab.step(30);
}

/** One book of the study: its lit book walked to, taken up and read to its end, each frame read by `watch`. Returns
 *  whether it got there. */
async function readBook(lab: Lab, k: number, watch: BookWatch, moments: Pictured[], lines: string[],
  problems: string[]): Promise<boolean> {
  const s = studying();
  if (!s) { problems.push(`book ${k + 1}: no study under way`);
    return false; }
  const lit = study.closed.filter((b) => b.visible).length;
  if (lit !== 1) problems.push(`book ${k + 1}: ${lit} books lit, not one`);
  const src = s.src;
  taken.push(src);
  if (k === 0) {
    await nearBook(lab, src);
    outlineRead(lab, `in the ${viewMode()} view`, lines, problems);
    moments.push(await lab.screen('insights-book', ['the first book lit where it is, its marker over it, the '
      + 'tracker at the top']));
    const book = study.closed.find((b) => b.visible)?.getWorldPosition(new Vec3());
    if (book) {
      await lab.step(20);
      moments.push(lab.picture('insights-book-close', ['front', 'left'], ['the lit book, close'],
        { at: book, distance: 1.5 }));
    }
  }
  if (!(await walkTo(lab, src, watch))) {
    problems.push(`book ${k + 1}: ${said(src)} never reached and taken up: ${whereHe(standWorld(src))}`);
    return false;
  }
  lines.push(`book ${k + 1}: ${said(src)}, `
    + `${weaponShown() !== null ? `his weapon still shown (${weaponShown()})` : 'his weapon put away'}`);
  if (weaponShown() !== null) problems.push(`book ${k + 1}: his weapon still shows while he reads (${weaponShown()})`);
  if (k === 0) {
    await lab.step(60, () => { watch.sample(studying());
      return {}; });
    judgeHold(studying()!, lines, problems);
    toldPartners(src, lines, problems);
    moments.push(await lab.screen('insights-reading', ['reading the first book, its fact in the tracker']));
    moments.push(lab.picture('insights-reading-close', ['front', 'left', 'right'],
      ['his hold on the open book, Hollis\'s standing read']));
    // (V round every view and back, as a player looks: no prompt; from Kenneth's clip, a change of view asked him)
    // (a few frames a view: the first book's reading is short in the lab, and the prompt's check comes after)
    for (let press = 0; press < VIEWS_ROUND; press++) {
      await lab.step(1, () => ({ keys: ['v'] }));
      await lab.step(6, () => { watch.sample(studying());
        return {}; });
    }
    const byView = studyPrompt();
    lines.push(`V pressed ${VIEWS_ROUND} times while reading: ${byView ? 'the leave prompt up' : 'no leave prompt'}`);
    if (byView) problems.push('changing the view while reading asked whether he leaves his studies');
    // (any key: the prompt; then nothing for a while: gone, and he reads on)
    await lab.step(1, () => ({ keys: ['w'] }));
    await lab.step(2);
    const up = studyPrompt() && shown('#study-leave');
    moments.push(await lab.screen('insights-leave', ['W pressed while reading: the leave prompt at the foot']));
    const frames = Math.ceil((INSIGHTS.prompt + 0.6) * 60);
    await lab.step(frames, () => { watch.sample(studying());
      return {}; });
    const gone = !studyPrompt() && !shown('#study-leave');
    lines.push(`the leave prompt: ${up ? 'up' : 'not up'} after a key, ${gone ? 'gone' : 'still up'} `
      + `${INSIGHTS.prompt + 0.6} s later, still ${studying()?.phase ?? 'not studying'}`);
    if (!up) problems.push('a key pressed while reading raised no leave prompt');
    if (!gone) problems.push(`the leave prompt still up ${INSIGHTS.prompt + 0.6} s after the last input`);
    if (studying()?.phase !== 'read' && studying()?.phase !== 'put') {
      problems.push('the prompt alone ended the reading');
    }
  }
  if (k === 0) moments.push(...(await putStrip(lab, watch)));
  if (k === (studying()?.books ?? 0) - 1) moments.push(...(await learntPictured(lab, k, watch)));
  await lab.until(() => { watch.sample(studying());
    return !studying() || studying()!.done > k; }, 60 * 60,
    `book ${k + 1}: never read to its end`);
  // (a book read again at once is lit for its next read, off its shelf: the canary's one spot picks it so)
  const next = studying()?.src;
  const againAtOnce = next?.id === src.id;
  if (!againAtOnce && !instanceShown(src)) {
    problems.push(`book ${k + 1}: its book not back on its shelf after`);
  }
  return true;
}

/** A strip of him putting his book back: four moments of the put, from his sides, framed on his chest. */
async function putStrip(lab: Lab, watch: BookWatch): Promise<Pictured[]> {
  const putting = () => {
    watch.sample(studying());
    return studying()?.phase === 'put';
  };
  await lab.until(putting, 60 * 60, 'never put the book back');
  const strip: Pictured[] = [];
  for (let k = 0; k < 4 && studying()?.phase === 'put'; k++) {
    const at = G.player.model.joints!.chest.getWorldPosition(new Vec3());
    strip.push(lab.picture(`insights-put-${k + 1}`, ['left', 'right'],
      [`putting the book back, ${(k * 0.4).toFixed(1)} s in`], { at, distance: 2.8 }));
    await lab.step(24, () => { watch.sample(studying());
      return {}; });
  }
  return strip;
}

/** the books this run's study took, in turn */
const taken: Source[] = [];

/** how many presses of V take the view round every view and back (top-down, over the shoulder, through the eyes) */
const VIEWS_ROUND = 3;

/** Every fault `--canary` plants, set or let go. */
function plant(on: boolean): void {
  insightsPlant.everyFoe = insightsPlant.everyKind = insightsPlant.neverEnds = insightsPlant.noCap = on;
  studyPlant.promptStays = studyPlant.shelfStays = studyPlant.snap = studyPlant.armed = studyPlant.cameraAsks = on;
  studyPlant.markerClamps = studyPlant.readsItself = studyPlant.putIgnored = studyPlant.endsItself = on;
  studyPlant.standsStill = on;
  studyBarPlant.whole = on;
  sourcePlant.sharedSpots = sourcePlant.besideHollis = sourcePlant.oneSpot = on;
  sourcePlant.leaveOnShelf = on;
  readPlant.flat = readPlant.handsTurned = readPlant.headDown = readPlant.still = on;
  learntSeen.plantEveryBook = on;
  claimPlant.hollisHeedless = on;
  outlinePlant.thin = on;
}

/** The "Insight learnt" pop-up pictured as it first shows, the last book (`k`) read (from Kenneth's play: "should be
 *  more clear when fully learned, maybe pop up saying completed"). It shows as the read turns to the put back and is
 *  held `LEARNT_FOR` s: looked for once the book was put back, it had gone, and was never pictured. */
async function learntPictured(lab: Lab, k: number, watch: BookWatch): Promise<Pictured[]> {
  const shows = (): boolean => learntShown().shown;
  const putBack = (): boolean => !studying() || studying()!.done > k;
  await lab.until(() => {
    watch.sample(studying());
    return shows() || putBack();
  }, 60 * 60, `book ${k + 1}: never read to its end`);
  if (!shows()) return [];
  await lab.step(30, () => {
    watch.sample(studying());
    return {};
  });
  return [await lab.screen('insights-learnt', ['the last book read: "Insight learnt" over the library'])];
}

/** the most frames the study's last book is waited for to be put back, once it's being read */
const END_MOST = 1500;

/** The study's last book read and put back, each frame read by `watch`. */
async function toItsEnd(lab: Lab, watch: BookWatch, problems: string[]): Promise<void> {
  for (let t = 0; t < END_MOST && studying(); t++) {
    await lab.step(1, () => {
      watch.sample(studying());
      return {};
    });
  }
  if (studying()) problems.push(`the study's last book never put back (${END_MOST} frames)`);
}

/** The pop-ups a study brought: `want` of them (one for a study done, none for one left), each for the foe studied. */
function judgePops(shown: readonly EnemyId[], study: string, want: number, lines: string[], problems: string[]): void {
  lines.push(`${study}: "Insight learnt" shown ${shown.length} time(s)${shown.length ? ` (${shown.join(', ')})` : ''}`);
  if (shown.length !== want) problems.push(`${study} showed "Insight learnt" ${shown.length} time(s), not ${want}`);
  if (shown.some((id) => id !== FOE)) problems.push(`${study} showed "Insight learnt" for another foe`);
}

/** `lab insights`. */
export async function insights(lab: Lab, options: InsightsOptions): Promise<Report> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  const part = options.eyes || options.gap || options.hands || options.look || options.shake || options.reach;
  plant(options.canary && !part);
  // (E pressed for him as each book is read through, as a player puts it back: insightsReadKey.ts holds one)
  studyLab.putWhenRead = true;
  try {
    if (options.eyes) return await eyesAlone(lab, options.canary);
    if (options.gap) return await gapAlone(lab, options.canary);
    if (options.hands) return await handsAlone(lab, options.canary);
    if (options.look) return await lookAlone(lab, options.canary);
    if (options.shake) return await shakeAlone(lab, options.canary);
    if (options.read) return await readAlone(lab);
    if (options.reach) return await reachAlone(lab, options.canary);
    if (options.pose) return await poseAlone(lab);
    if (options.film || options.beside) return await filmAlone(lab, options.hollis, options.beside);
    await inTheRun(lab, lines, problems);
    await toVillage(lab);
    // (a slow boot's offer of a report lies over the tracker, its Read button under it)
    putAway();
    // (a hero who's met the Voidling alone, and seen no boss fall)
    G.profile.insights = { met: ['imp'], known: {} };
    if (G.profile.records.chronicle) G.profile.records.chronicle.bosses = {};
    const read = INSIGHT_DEFS[FOE]!.read;
    INSIGHT_DEFS[FOE]!.read = READ_HERE;
    await intoLibrary(lab, problems);
    spread(lines, problems);
    tablesBySides(lines, problems, options.canary);
    moments.push(roomPlan(lab));
    apartFromHollis(lines, problems);
    partnersApart(lines, problems);
    await hollisKeepsOff(lab, lines, problems);
    moments.push(...(await hollisLaysDown(lab, lines, problems)));
    moments.push(...(await takesEverywhere(lab, FOE, lines, problems)));
    moments.push(...(await shelfFirstVisit(lab, lines, problems)));
    // --- the scroll shelf's list, by E ---
    await lab.step(1, () => ({ keys: ['e'] }));
    await lab.step(SETTLE);
    if (!shown('#study')) problems.push('E at the scroll shelf opened no list');
    const row = (id: string) => document.querySelector<HTMLButtonElement>(`#study .sd-foe[data-id="${id}"]`);
    const states = (['imp', 'husk', 'colossus'] as const).map((id) => `${id} `
      + `${row(id)?.disabled === false ? 'open' : 'shut'}`);
    lines.push(`the list: ${states.join(', ')}`);
    if (row('imp')?.disabled !== false) problems.push('the Voidling, met, can\'t be studied');
    if (row('husk')?.disabled !== true) problems.push('the husk, never met, can be studied');
    if (row('colossus')?.disabled !== true) problems.push('the Colossus, never beaten, can be studied');
    await listFits(lab, lines, problems, options.canary);
    plateHangs(lines, problems, options.canary);
    lecternStands(lines, problems, options.canary);
    moments.push(...(await cardShows(lab, lines, problems, options.canary)));
    moments.push(await studyWithNone(lab, row('imp')!, lines, problems, options.canary));
    await lab.mouseTo({ x: 2, y: 2 });
    moments.push(await lab.screen('insights-shelf', ['the scroll shelf\'s list, the Voidling picked']));
    await lab.clickOn(el('#study .sd-go'));
    await lab.step(SETTLE);
    if (!studying()) problems.push('Study began no study');
    // --- every book walked to and read ---
    const books = studying()?.books ?? 0;
    lines.push(`the study: ${books} books, ${READ_HERE} s of reading in the lab (${read} s in play)`);
    const begun = G.time, watch = new BookWatch(), popsBefore = learntSeen.shown.length;
    taken.length = 0;
    for (let k = 0; k < books; k++) if (!(await readBook(lab, k, watch, moments, lines, problems))) break;
    await toItsEnd(lab, watch, problems);
    const places = new Set(taken.map(said));
    lines.push(`the study took ${(G.time - begun).toFixed(1)} s with its walks, at ${places.size} places`);
    judgeWatch(watch, lines, problems);
    const k = known(FOE);
    lines.push(`learnt: ${k ? `${k.on ? 'on' : 'off'}, ${k.used} used, studied ${k.studied} time(s)` : 'nothing'}`);
    if (!k || !k.on || k.used !== 0) problems.push('the study done left no Insight on with its budget whole');
    const popsDone = learntSeen.shown.length;
    judgePops(learntSeen.shown.slice(popsBefore), 'the study done', 1, lines, problems);
    // --- E Read at a book, E to put it back unread, the tracker's Read ---
    moments.push(...(await readKeyAndPutBack(lab, lines, problems)));
    // --- a second study left by F: nothing kept ---
    const studiedBefore = k?.studied ?? 0;
    beginStudy(FOE);
    const quicker = studying()?.books ?? 0;
    const s2 = studying();
    if (s2) {
      if (!(await walkTo(lab, s2.src, new BookWatch()))) {
        problems.push('the second study\'s first book never taken up');
      }
      await lab.step(1, () => ({ keys: ['d'] }));
      await lab.step(2, () => ({ keys: ['f'] }));
      await lab.step(SETTLE);
    }
    lines.push(`studied again: ${quicker} books; left by F: ${studying() ? 'still studying' : 'left'}, `
      + `studied ${known(FOE)?.studied ?? 0} time(s)`);
    if (studying()) { problems.push('F at the leave prompt left nothing');
      leaveStudy(); }
    if ((known(FOE)?.studied ?? 0) !== studiedBefore) problems.push('a study left by F still counted');
    judgePops(learntSeen.shown.slice(popsDone), 'the study left by F', 0, lines, problems);
    if (study.open.some((b) => b.visible) || study.closed.some((b) => b.visible)) {
      problems.push('a book still shows after leaving');
    }
    INSIGHT_DEFS[FOE]!.read = read;
    moments.push(...(await shelfAfter(lab, lines, problems)));
    // --- the scroll shelf's menu: its Study and Insights tabs ---
    G.profile.insights!.met.push('husk', 'witch', 'brute', 'thornling', 'mossback');
    for (const id of ['husk', 'witch', 'brute', 'thornling', 'mossback'] as EnemyId[]) learn(id);
    moments.push(...(await menuTabs(lab, lines, problems, options.canary)));
    // --- the guide's page for the foe studied ---
    openGuide({ section: 'foes', entry: FOE });
    await guideUp(lab, SETTLE);
    const text = guideWords();
    const told = INSIGHT_DEFS[FOE]!.facts.filter((f) => text.includes(f)).length;
    lines.push(`the guide's ${FOE} page: ${told} of its ${INSIGHT_DEFS[FOE]!.facts.length} facts`);
    if (told !== INSIGHT_DEFS[FOE]!.facts.length) problems.push(`the guide's page shows ${told} of the facts learnt`);
    const facts = inGuide('.gd-points:last-of-type');
    facts?.scrollIntoView({ block: 'center' });
    await lab.step(2);
    moments.push(await lab.screen('insights-guide', ['the Voidling\'s guide page: its Insight and what its '
      + 'books told']));
    await lab.step(1, () => ({ keys: ['escape'] }));
    await lab.step(SETTLE);
  } finally {
    plant(false);
    studyLab.putWhenRead = false;
  }
  return { text: lines.join('\n'), problems, moments };
}
