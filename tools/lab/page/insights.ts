// `lab insights` (#964): the library's Insights played through. In the run the lab boots into: the bonus against the
// foe studied alone (on real foes spawned there), a wave counted down only when that foe was struck in it, and at most
// five on. Then in the library, by the game's own input: the scroll shelf's list by E (a foe met open, one not met and
// an unbeaten boss shut), a study begun by a click, each lit book walked to by the game's own walk (`goTo`, as a click
// on the floor walks him), taken up and read with his weapon away, the leave prompt raised by a key and gone again
// with no more input, the study done and its Insight on; a second study left by F and nothing of it kept; the knowledge
// menu at the desk (its rows' columns lined up), and the foe's guide page with what its books told. Two to four
// partners' books never one table. Each fault planted by `--canary` must be caught.
import * as THREE from 'three';
import type { Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { emit } from '../../../src/events';
import { spawnEnemy } from '../../../src/entities/spawner';
import { INSIGHTS, INSIGHT_DEFS } from '../../../src/data/insights';
import { outsideOf } from '../../../src/data/houses';
import { activeInsights, insightShare, insightStruck, insightsPlant, known, learn,
  switchInsight } from '../../../src/game/insights';
import { beginStudy, leaveStudy, shelfLit, spotsFor, studyPlant, studyPrompt, studying } from '../../../src/game/study';
import { shelf } from '../../../src/world/scrollShelf';
import { loadProfile } from '../../../src/loot/profile';
import { study } from '../../../src/world/studyBooks';
import { goTo, objectNear, villageObject } from '../../../src/game/village';
import { enterRoom } from '../../../src/game/rooms';
import { openGuide } from '../../../src/ui/guide/index';
import { groundHeight } from '../../../src/world/ground';
import { toVillage } from './village';
import { readingSaid } from '../../../src/net/reading';
import type { Enemy } from '../../../src/entities/enemy';
import type { EnemyId } from '../../../src/data/enemies';
import type { Player } from '../../../src/entities/player';

/** `--canary`: every fault planted at once (the bonus on every foe, every wave counted, no cap, every partner sent to
 *  one book, and the leave prompt held up for good). `--pose`: his reading pose alone, pictured close at the first
 *  table, for tuning it (`--tune readPose.<field>=...`). */
export interface InsightsOptions { canary: boolean; pose: boolean }

/** the frames a stand or a click settles for, and the most frames a book's walk or reading may take */
const SETTLE = 10;
const WALK_MOST = 900;
/** the foe studied, and its reading shortened for the run (s, all its books: its own is `INSIGHT_DEFS`'s) */
const FOE: EnemyId = 'imp';
const READ_HERE = 24;
/** how far a wrist may be from the middle of the open book it holds (m) */
const HELD_NEAR = 0.25;

const shown = (selector: string): boolean => !document.querySelector(selector)?.classList.contains('hidden');
const el = (selector: string): HTMLElement => document.querySelector<HTMLElement>(selector)!;

/** The hero put at (x, z), facing `facing`, and let settle. */
async function stand(lab: Lab, x: number, z: number, facing: number): Promise<void> {
  G.player.walkTo = null;
  G.player.place(new THREE.Vector3(x, groundHeight(x, z), z), facing);
  await lab.step(SETTLE);
}

/** The run the set-up started, as a line says it. */
function runSaid(): string {
  const run = G.run;
  if (!run) return 'none';
  return `wave ${run.wave}${run.training ? ', training' : ''}${run.duel ? ', a duel' : ''}`;
}

/** Where `selector`'s cell starts across each row (css px, rounded): one place if the column lines up. */
function columnStarts(rows: HTMLElement[], selector: string): Set<number> {
  return new Set(rows.map((row) => Math.round(row.querySelector(selector)!.getBoundingClientRect().left)));
}

/** The bonus and the countdown, on foes spawned in the run the lab boots into. */
async function inTheRun(lab: Lab, lines: string[], problems: string[]): Promise<void> {
  await lab.setup({});
  const p = G.profile;
  lines.push(`the lab's run: ${runSaid()}`);
  p.insights = { met: ['husk', 'imp'], known: {} };
  learn('imp');
  learn('husk');
  switchInsight('husk', false);
  const far = (k: number) => new THREE.Vector3(18 + k * 2, 0, 18);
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
  // (a wave the imp was struck in counts; one it wasn't, nothing)
  switchInsight('husk', true);
  const before = { imp: known('imp')!.waves, husk: known('husk')!.waves };
  insightStruck(G.player, imp);
  emit('waveCleared', G.run?.wave ?? 1);
  const one = { imp: known('imp')!.waves, husk: known('husk')!.waves };
  emit('waveStarted', (G.run?.wave ?? 1) + 1);
  emit('waveCleared', (G.run?.wave ?? 1) + 1);
  const two = { imp: known('imp')!.waves, husk: known('husk')!.waves };
  lines.push(`the countdown: imp ${before.imp} → ${one.imp} (struck) → ${two.imp} (not struck); `
    + 'husk on, never struck: '
    + `${before.husk} → ${one.husk} → ${two.husk}`);
  if (one.imp !== before.imp - 1) {
    problems.push(`a wave the imp was struck in took it from ${before.imp} to ${one.imp} waves`);
  }
  if (two.imp !== one.imp) problems.push(`a wave the imp wasn't struck in took it from ${one.imp} to ${two.imp} waves`);
  if (two.husk !== before.husk) problems.push(`the husk, never struck, went from ${before.husk} to ${two.husk} waves`);
  // (the cap: six learnt, five on at most, the sixth refused)
  p.insights = { met: ['brute', 'husk', 'imp', 'mossback', 'thornling', 'witch'], known: {} };
  for (const id of p.insights.met as EnemyId[]) learn(id);
  const on = activeInsights().length, sixth = (p.insights.met as EnemyId[]).find((id) => !known(id)!.on);
  const refused = sixth ? !switchInsight(sixth, true) : false;
  lines.push(`the cap: six learnt, ${on} on, the sixth (${sixth ?? 'none'}) ${refused ? 'refused' : 'switched on'}`);
  if (on > INSIGHTS.mostOn) problems.push(`${on} Insights on at once, over ${INSIGHTS.mostOn}`);
  if (!sixth || !refused) problems.push('a sixth Insight was switched on');
  for (const e of [imp, husk, witch]) { e.alive = false; e.obj.visible = false; }
  G.enemies = G.enemies.filter((e) => e !== imp && e !== husk && e !== witch);
}

/** Two to four partners' books: no table shared. */
function partners(lines: string[], problems: string[]): void {
  const players = G.players;
  for (const n of [2, 3, 4]) {
    const party = Array.from({ length: n }, (_, slot) => ({ slot }) as unknown as Player);
    (G as { players: Player[] }).players = party;
    const each = party.map((q) => spotsFor(q));
    const shared = each.flatMap((s, i) => s.filter((spot) => each.some((o, j) => j !== i && o.includes(spot))));
    lines.push(`a party of ${n}: their tables ${each.map((s) => `[${s.join(',')}]`).join(' ')}`);
    if (shared.length) problems.push(`a party of ${n} shares tables ${[...new Set(shared)].join(', ')}`);
  }
  (G as { players: Player[] }).players = players;
}

/** The library walked into, the hero at the scroll shelf. */
async function intoLibrary(lab: Lab, problems: string[]): Promise<void> {
  const out = outsideOf('library');
  await stand(lab, out.x, out.z, out.facing + Math.PI);
  enterRoom('library');
  await lab.until(() => G.arena.room === 'library', 900, 'the library never opened');
  const shelf = villageObject('studyShelf')!;
  await stand(lab, shelf.stand[0], shelf.stand[1], -Math.PI / 2);
  if (objectNear() !== shelf) problems.push(`at the scroll shelf the object near is ${objectNear()?.id ?? 'none'}`);
}

/** His hands on the open book as he reads: each wrist within `HELD_NEAR` of it, and the book shown. */
function held(lines: string[], problems: string[]): void {
  const book = study.open.find((b) => b.visible);
  const j = G.player.model.joints!;
  if (!book) { problems.push('no open book shows while he reads'); return; }
  const at = book.getWorldPosition(new THREE.Vector3());
  const off = [j.handL, j.handR].map((h) => h.getWorldPosition(new THREE.Vector3()).distanceTo(at));
  lines.push(`his wrists off the open book's middle: ${off.map((d) => `${(d * 100).toFixed(0)} cm`).join(', ')}`);
  if (off.some((d) => d > HELD_NEAR)) {
    problems.push(`a wrist ${(Math.max(...off) * 100).toFixed(0)} cm off the book he reads`);
  }
}

/** Whether the weapon he holds still shows on his model (its tip and all it hangs from shown). */
function weaponShown(): boolean {
  const tip = G.player.model.weaponTip ?? G.player.model.tip;
  if (!tip) return false;
  let shown = tip.visible;
  tip.traverseAncestors((o) => { if (!o.visible) shown = false; });
  return shown;
}

/** The hero walked by the game's own walk (a click on the floor's) to table `table`'s reading place, until he's taken
 *  its book up. Returns whether he did. */
async function walkTo(lab: Lab, table: number): Promise<boolean> {
  const spot = study.spots[table];
  const world = study.group!.localToWorld(new THREE.Vector3(spot.stand[0], 0, spot.stand[1]));
  goTo(world.x, world.z);
  try {
    await lab.until(() => studying()?.phase === 'read' || !studying(), WALK_MOST, 'never reached');
  } catch {
    return false;
  }
  return !!studying();
}

/** a body's room round its middle (m): a reading place nearer a prop's circle than this can't be stood on */
const BODY = 0.3;

/** Every table's reading place clear of the room's props by a body's room (its own table's circle among them). */
function placesClear(lines: string[], problems: string[]): void {
  const room = G.arena.obstacles;
  const gaps = study.spots.map((spot, i) => {
    const at = study.group!.localToWorld(new THREE.Vector3(spot.stand[0], 0, spot.stand[1]));
    const gap = Math.min(...room.map((o) => Math.hypot(o.x - at.x, o.z - at.z) - o.r));
    if (gap < BODY) {
      problems.push(`table ${i}'s reading place is ${(gap * 100).toFixed(0)} cm off a prop, under a body's room`);
    }
    return gap;
  });
  lines.push(`the reading places' room to the nearest prop: `
    + `${gaps.map((g) => `${(g * 100).toFixed(0)} cm`).join(', ')}`);
}

/** What his state tells his partners while he reads (net/reading.ts): his table and the reading beat. */
function toldPartners(table: number, lines: string[], problems: string[]): void {
  const said = readingSaid().rd ?? 0;
  const toldTable = Math.floor((said - 1) / 3), beat = (said - 1) % 3;
  lines.push(`his partners told: ${said ? `table ${toldTable}, beat ${beat} (1: reading)` : 'nothing'}`);
  if (toldTable !== table || beat !== 1) problems.push(`while reading at table ${table} his state says ${said}`);
}

/** where the study corner's pieces are pictured from (m), and the lectern's place in the room's frame */
const CORNER = { distance: 1.7, lectern: [-5.15, 3.86] as const, away: [-3.0, 1.2] as const };

/** The scroll shelf's middle, high on its cabinet (world). */
function shelfWorld(): THREE.Vector3 {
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
  // (close: he steps away into the room, facing the wall, and the camera is put between him and it)
  await stand(lab, CORNER.away[0], CORNER.away[1], -Math.PI / 2);
  moments.push(lab.picture('insights-shelf-close', ['back', 'above'], ['the scrolls and the corner, close'],
    { at: shelfWorld(), distance: CORNER.distance }));
  const corner = shelfWorld().setY(1.45);
  moments.push(lab.picture('insights-corner', ['back'], ['the study corner: the board, the sketch, the '
    + 'lectern, the candle stand'],
    { at: corner, distance: 3.4 }));
  const lectern = study.group!.localToWorld(new THREE.Vector3(CORNER.lectern[0], 1.0, CORNER.lectern[1]));
  moments.push(lab.picture('insights-lectern-close', ['back', 'above'], ['the lectern with the bestiary, close'],
    { at: lectern, distance: 1.4 }));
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

/** One book of the study: its lit table walked to, taken up and read to its end. Returns whether it got there. */
async function readBook(lab: Lab, k: number, moments: Pictured[], lines: string[],
  problems: string[]): Promise<boolean> {
  const s = studying();
  if (!s) { problems.push(`book ${k + 1}: no study under way`); return false; }
  const spot = study.spots[s.order[s.done]];
  const lit = study.lying.filter((b) => b.visible).length;
  if (lit !== 1) problems.push(`book ${k + 1}: ${lit} books lit, not one`);
  if (k === 0) {
    lab.player.walkTo = null;
    moments.push(await lab.screen('insights-book', ['the first book lit on its table, its marker over it, the '
      + 'tracker at the top']));
    const book = study.lying.find((b) => b.visible)?.getWorldPosition(new THREE.Vector3());
    if (book) {
      await lab.step(20);
      moments.push(lab.picture('insights-book-close', ['front', 'left'], ['the lit book on its table, close'],
        { at: book, distance: 1.5 }));
    }
  }
  const table = s.order[s.done];
  if (!(await walkTo(lab, table))) {
    const at = G.player.pos;
    problems.push(`book ${k + 1}: table ${table} never reached and its book taken up: he stands at `
      + `${at.x.toFixed(2)}, ${at.z.toFixed(2)}, ${studying()?.phase ?? 'not studying'}`);
    return false;
  }
  lines.push(`book ${k + 1}: read at table ${table}, `
    + `${weaponShown() ? 'his weapon still shown' : 'his weapon put away'}`);
  if (weaponShown()) problems.push(`book ${k + 1}: his weapon still shows while he reads`);
  if (k === 0) {
    await lab.step(60);
    held(lines, problems);
    toldPartners(table, lines, problems);
    moments.push(await lab.screen('insights-reading', ['reading the first book, its fact in the tracker']));
    moments.push(lab.picture('insights-reading-close', ['front', 'left', 'right'],
      ['his hold on the open book, Hollis\'s standing read']));
    // (any key: the prompt; then nothing for a while: gone, and he reads on)
    await lab.step(1, () => ({ keys: ['w'] }));
    await lab.step(2);
    const up = studyPrompt() && shown('#study-leave');
    moments.push(await lab.screen('insights-leave', ['W pressed while reading: the leave prompt at the foot']));
    const frames = Math.ceil((INSIGHTS.prompt + 0.6) * 60);
    await lab.step(frames);
    const gone = !studyPrompt() && !shown('#study-leave');
    lines.push(`the leave prompt: ${up ? 'up' : 'not up'} after a key, ${gone ? 'gone' : 'still up'} `
      + `${INSIGHTS.prompt + 0.6} s later, `
      + `still ${studying()?.phase ?? 'not studying'}`);
    if (!up) problems.push('a key pressed while reading raised no leave prompt');
    if (!gone) problems.push(`the leave prompt still up ${INSIGHTS.prompt + 0.6} s after the last input`);
    if (studying()?.phase !== 'read' && studying()?.phase !== 'put') {
      problems.push('the prompt alone ended the reading');
    }
  }
  await lab.until(() => !studying() || studying()!.done > k, 60 * 60, `book ${k + 1}: never read to its end`);
  return true;
}

/** His reading pose alone: the study begun at the scroll shelf, the first table walked to, his hold read and
 *  pictured close from four sides and as the player sees it. */
async function poseAlone(lab: Lab): Promise<Report> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  await lab.setup({});
  await toVillage(lab);
  G.profile.insights = { met: [FOE], known: {} };
  await intoLibrary(lab, problems);
  beginStudy(FOE);
  const table = studying()?.order[0] ?? 0;
  if (!(await walkTo(lab, table))) problems.push(`table ${table} never reached and its book taken up`);
  await lab.step(90);
  held(lines, problems);
  const close = { focus: 'chest' as const, distance: 1.6 };
  moments.push(lab.picture('insights-pose', ['front', 'left', 'right', 'back'], ['his hold on the open book'], close));
  moments.push(await lab.screen('insights-pose-screen', ['reading, as the player sees it']));
  leaveStudy();
  return { text: lines.join('\n'), problems, moments };
}

/** `lab insights`. */
export async function insights(lab: Lab, options: InsightsOptions): Promise<Report> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  if (options.canary) {
    insightsPlant.everyFoe = insightsPlant.everyWave = insightsPlant.noCap = true;
    studyPlant.sameBook = studyPlant.promptStays = studyPlant.shelfStays = true;
  }
  try {
    if (options.pose) return await poseAlone(lab);
    await inTheRun(lab, lines, problems);
    partners(lines, problems);
    await toVillage(lab);
    // (a hero who's met the Voidling alone, and seen no boss fall)
    G.profile.insights = { met: ['imp'], known: {} };
    if (G.profile.records.chronicle) G.profile.records.chronicle.bosses = {};
    const read = INSIGHT_DEFS[FOE]!.read;
    INSIGHT_DEFS[FOE]!.read = READ_HERE;
    await intoLibrary(lab, problems);
    placesClear(lines, problems);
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
    await lab.clickOn(row('imp')!);
    await lab.step(2);
    await lab.mouseTo({ x: 2, y: 2 });
    moments.push(await lab.screen('insights-shelf', ['the scroll shelf\'s list, the Voidling picked']));
    await lab.clickOn(el('#study .sd-go'));
    await lab.step(SETTLE);
    if (!studying()) problems.push('Study began no study');
    // --- every book walked to and read ---
    const books = studying()?.books ?? 0;
    const tables = new Set(studying()?.order ?? []);
    lines.push(`the study: ${books} books at ${tables.size} tables, ${READ_HERE} s of reading in the lab `
      + `(${read} s in play)`);
    if (tables.size < Math.min(books, 2)) problems.push(`a study of ${books} books read at ${tables.size} table`);
    const begun = G.time;
    for (let k = 0; k < books; k++) if (!(await readBook(lab, k, moments, lines, problems))) break;
    lines.push(`the study took ${(G.time - begun).toFixed(1)} s with its walks`);
    const k = known(FOE);
    lines.push(`learnt: ${k ? `${k.on ? 'on' : 'off'}, ${k.waves} waves, studied ${k.studied} time(s)` : 'nothing'}`);
    if (!k || !k.on || k.waves !== INSIGHT_DEFS[FOE]!.waves) {
      problems.push('the study done left no Insight on with its waves');
    }
    // --- a second study left by F: nothing kept ---
    const studiedBefore = k?.studied ?? 0;
    beginStudy(FOE);
    const quicker = studying()?.books ?? 0;
    const s2 = studying();
    if (s2) {
      if (!(await walkTo(lab, s2.order[0]))) problems.push('the second study\'s first book never taken up');
      await lab.step(1, () => ({ keys: ['d'] }));
      await lab.step(2, () => ({ keys: ['f'] }));
      await lab.step(SETTLE);
    }
    lines.push(`studied again: ${quicker} books; left by F: ${studying() ? 'still studying' : 'left'}, `
      + `studied ${known(FOE)?.studied ?? 0} time(s)`);
    if (studying()) { problems.push('F at the leave prompt left nothing'); leaveStudy(); }
    if ((known(FOE)?.studied ?? 0) !== studiedBefore) problems.push('a study left by F still counted');
    if (study.open.some((b) => b.visible) || study.lying.some((b) => b.visible)) {
      problems.push('a book still shows after leaving');
    }
    INSIGHT_DEFS[FOE]!.read = read;
    moments.push(...(await shelfAfter(lab, lines, problems)));
    // --- the knowledge menu at the reading desk ---
    G.profile.insights!.met.push('husk', 'witch', 'brute', 'thornling', 'mossback');
    for (const id of ['husk', 'witch', 'brute', 'thornling', 'mossback'] as EnemyId[]) learn(id);
    const desk = villageObject('insightsDesk')!;
    await stand(lab, desk.stand[0], desk.stand[1], Math.PI);
    await lab.step(1, () => ({ keys: ['e'] }));
    await lab.step(SETTLE);
    if (!shown('#insights')) problems.push('E at the reading desk opened no knowledge menu');
    const rows = [...document.querySelectorAll<HTMLElement>('#insights .in-foe')];
    const columns = ['.in-name', '.in-bonus', '.in-waves', '.in-switch'];
    const aligned = columns.every((sel) => columnStarts(rows, sel).size === 1);
    const greyed = rows.filter((r) => r.querySelector<HTMLButtonElement>('.in-toggle')?.disabled).length;
    lines.push(`the knowledge menu: ${rows.length} rows, ${el('#insights .in-count').textContent}, ${greyed} `
      + `switch(es) greyed, columns ${aligned ? 'aligned' : 'apart'}`);
    if (!aligned) problems.push('the knowledge menu\'s columns don\'t line up');
    if (activeInsights().length >= INSIGHTS.mostOn && greyed < 1) problems.push('with five on, no switch is greyed');
    const box = el('#insights .in-box').getBoundingClientRect();
    if (box.left < -1 || box.top < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1) {
      problems.push('the knowledge menu leaves the window');
    }
    moments.push(await lab.screen('insights-menu', ['the knowledge menu at the reading desk: six learnt, five on']));
    el('#insights .in-close').click();
    await lab.step(SETTLE);
    // --- the guide's page for the foe studied ---
    openGuide({ section: 'foes', entry: FOE });
    await lab.step(SETTLE);
    const text = el('#guide').textContent ?? '';
    const told = INSIGHT_DEFS[FOE]!.facts.filter((f) => text.includes(f)).length;
    lines.push(`the guide's ${FOE} page: ${told} of its ${INSIGHT_DEFS[FOE]!.facts.length} facts`);
    if (told !== INSIGHT_DEFS[FOE]!.facts.length) problems.push(`the guide's page shows ${told} of the facts learnt`);
    const facts = document.querySelector('#guide .gd-points:last-of-type');
    facts?.scrollIntoView({ block: 'center' });
    await lab.step(2);
    moments.push(await lab.screen('insights-guide', ['the Voidling\'s guide page: its Insight and what its '
      + 'books told']));
    await lab.step(1, () => ({ keys: ['escape'] }));
    await lab.step(SETTLE);
  } finally {
    insightsPlant.everyFoe = insightsPlant.everyWave = insightsPlant.noCap = false;
    studyPlant.sameBook = studyPlant.promptStays = studyPlant.shelfStays = false;
  }
  return { text: lines.join('\n'), problems, moments };
}
