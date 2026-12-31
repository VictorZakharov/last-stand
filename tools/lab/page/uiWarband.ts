// `lab ui`'s `warband` and `warbandTouch` states: what a Versus mob player has while he plays no foe
// (src/ui/screens/warband/). The page plays its own mob team (`ownMobTeam`) in a wave of the measure's own: husks of
// known health, a witch, brutes out of sight, and a boss and more husks still to come. By the mouse's own events (or a
// finger's) each way of taking a foe is played: a card's click takes its healthiest, a row of its list that very foe, a
// marker at the edge the foe it points at, and the right button (or the list's Autoplay) the boss as it rises.
// Its canaries have a card take its weakest, no wish answered and no marker drawn, each of which must be caught.
import { Vec3 } from '../../../src/engine/api/index.ts';
import { G } from '../../../src/state';
import { input } from '../../../src/core/input';
import { cannotPossess, letGo, possessedHere, possessorOf, setVersusNet, versusNetNow } from '../../../src/net/versus';
import { hearerOf } from '../../../src/net/messages';
import { MUSTER_KEPT, myWish, rollNews, wishFor } from '../../../src/net/versusMuster';
import { POINTERS_KEPT, pointersShown } from '../../../src/ui/screens/warband/pointers';
import { CARD_TAKES } from '../../../src/ui/screens/warband/roster';
import { clearEnemies, type Enemy } from '../../../src/entities/enemy';
import type { EnemyId } from '../../../src/data/enemies';
import { heroHudShown, ownMobTeam } from './versusViews';
import { touchMode } from './uiTouch';
import { PARTY_UP } from '../../../src/ui/partyPanel';
import { HERO_CANARY, heroCardsRead, heroesGone, standHeroes } from './uiWarbandHeroes';
import { MARKER_REACH, markersPlaced, NO_MARKER } from './uiWarbandMarkers';
import type { Found, Planted } from './uiKit';
import { boxOf, realWait, type Lab, type PagePoint, type Pictured } from './lab';

/** the wave's foes: their kind, where they stand (m) and the share of their health they have */
const STANDING: { kind: EnemyId; x: number; z: number; share: number }[] = [
  { kind: 'husk', x: -3, z: 6, share: 0.35 },
  { kind: 'husk', x: 3, z: 6, share: 0.9 },
  { kind: 'husk', x: 0, z: 3, share: 0.6 },
  { kind: 'witch', x: 5, z: -2, share: 1 },
  { kind: 'brute', x: -24, z: 4, share: 0.7 },
  { kind: 'brute', x: 23, z: -14, share: 1 },
  { kind: 'husk', x: 24, z: 14, share: 0.2 },
];
/** the boss still to come, and how many husks more */
const BOSS: EnemyId = 'colossus';
const HUSKS_TO_COME = 3;
/** how long the boss is played (frames), for the simulator to have counted it */
const PLAYED_FRAMES = 30;
/** the most frames a foe's rise is waited for, those the view is given to settle, and those the HUD is to follow */
const RISE_FRAMES = 900;
const VIEW_FRAMES = 60;
const HUD_FRAMES = 14;
/** where the roll between the two falls: his share is under this once he has played a boss, half with nothing heeded */
const ROLL_AT = 0.45;
/** a finger's least height (css px), and a pixel's rounding */
const FINGER = 43.5;
const SLACK = 1;
/** the most the cards stand off the screen's foot (css px) */
const FOOT = 16;

/** Faults planted in the Versus warband controls. */
export const WARBAND_CANARIES: Record<'takes' | 'wish' | 'markers' | 'roll' | 'heroes', Planted> = {
  heroes: { name: HERO_CANARY, what: 'a hero\'s card behind his health' },
  roll: { name: 'the roll heeded nothing played', what: 'a roll that weighs nothing' },
  takes: { name: 'the card\'s press took', what: 'a card taking its weakest' },
  wish: { name: 'the boss rose and wasn\'t possessed', what: 'a wish never answered' },
  markers: { name: NO_MARKER, what: 'no marker drawn' },
};

const held = {
  net: null as ReturnType<typeof versusNetNow>,
  foes: [] as Enemy[],
  planted: null as (() => void) | null,
};

/** The hero's bar out of sight, as a foe player's game has it while he plays none (the lab's hero is in the run). */
function heroBarShown(shown: boolean): void {
  document.getElementById('bottombar')!.style.display = shown ? '' : 'none';
  document.getElementById('touch-skills')!.style.visibility = shown ? '' : 'hidden';
}

/** Every foe held where it was raised before each frame: walking to the lab's hero they left the views they're for. */
function plantFoes(lab: Lab): void {
  const places = held.foes.map((foe) => ({ foe, x: foe.pos.x, z: foe.pos.z }));
  held.planted = () => {
    for (const { foe, x, z } of places) Object.assign(foe.pos, { x, z });
  };
  lab.beforeFrame.push(held.planted);
}

/** A foe risen where it's put, with that share of its health. */
function raise(lab: Lab, kind: EnemyId, x: number, z: number, share: number): Enemy {
  const foe = lab.spawnFoe(kind, new Vec3(x, 0, z), { wave: G.run?.wave ?? 1 });
  foe.life = Math.ceil(foe.maxLife * share);
  held.foes.push(foe);
  return foe;
}

/** The run's wave made the measure's own: fighting, its queue held back, its boss still to come. */
function ownWave(lab: Lab): void {
  const run = G.run!;
  lab.letWavesCome();
  run.phase = 'fighting';
  run.queue = [Array.from({ length: HUSKS_TO_COME }, () => ({ type: 'husk' as EnemyId, hero: false }))];
  run.nextGroupT = Infinity;
  run.boss = [{ type: BOSS, hero: false }];
  run.bossT = Infinity;
}

/** The measure's foes risen where they're put, in place of any there, each held to its place and its health. */
async function raiseWave(lab: Lab): Promise<void> {
  clearEnemies();
  held.foes = [];
  if (held.planted) lab.beforeFrame.splice(lab.beforeFrame.indexOf(held.planted), 1);
  held.planted = null;
  for (const { kind, x, z, share } of STANDING) raise(lab, kind, x, z, share);
  for (let at = 0; at < RISE_FRAMES && held.foes.some((foe) => cannotPossess(foe)); at += 10) await lab.step(10);
  STANDING.forEach(({ share }, at) => { held.foes[at].life = Math.ceil(held.foes[at].maxLife * share); });
  plantFoes(lab);
}

/** Prepare the warband controls for the selected input mode. */
export async function openWarband(lab: Lab, touch: boolean): Promise<void> {
  if (touch) await touchMode(lab);
  held.net = versusNetNow();
  ownMobTeam();
  heroHudShown(false);
  heroBarShown(false);
  ownWave(lab);
  await raiseWave(lab);
  standHeroes();
  await lab.step(VIEW_FRAMES);
  await cardsPainted(lab);
}

/** Clean up the Versus warband fixture. */
export async function closeWarband(lab: Lab): Promise<void> {
  wishFor(null);
  letGo();
  heroesGone();
  await lab.step(2);
  lab.holdChoice(false);
  for (const foe of held.foes) {
    const at = G.enemies.indexOf(foe);
    if (at < 0) continue;
    G.enemies.splice(at, 1);
    foe.dispose();
  }
  held.foes = [];
  if (held.planted) lab.beforeFrame.splice(lab.beforeFrame.indexOf(held.planted), 1);
  held.planted = null;
  heroBarShown(true);
  if (G.run) G.run.boss = null;
  setVersusNet(held.net);
  heroHudShown(true);
  await lab.step(HUD_FRAMES);
}

const cardOf = (kind: EnemyId): Element | null => document.querySelector(`#warband .wb-card[data-kind="${kind}"]`);
const middle = (element: Element): PagePoint => {
  const box = boxOf(element);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
const named = (foe: Enemy | null): string => (foe ? `${foe.def.name} ${Math.ceil(foe.life)}` : 'nobody');
const husks = (): Enemy[] => held.foes.filter((foe) => foe.type === 'husk' && foe.alive);
const strongest = (foes: Enemy[]): Enemy => foes.reduce((best, foe) => (foe.life > best.life ? foe : best));

/** Pressed at `at` by the input in hand. */
const press = (lab: Lab, at: PagePoint): Promise<void> => (input.touchMode ? lab.tap(at) : lab.click(at));

/** The foe played after a press, let go again, the cards back up. */
async function takenAndLet(lab: Lab): Promise<Enemy | null> {
  await lab.step(4);
  const foe = possessedHere();
  letGo();
  if (!input.touchMode) await lab.mouseTo({ x: innerWidth / 2, y: innerHeight * 0.3 });
  await lab.step(VIEW_FRAMES);
  return foe;
}

/** What stands on the screen: every card whole at the window's foot, each saying its kind's count, and the hint. */
function cardsRead(found: Found): void {
  const cards = [...document.querySelectorAll<HTMLElement>('#warband .wb-card')];
  const boxes = cards.map((card) => boxOf(card));
  const said = cards.map((card) => `${card.getAttribute('aria-label')} `
    + `${card.querySelector('.wb-count')!.textContent} ${card.querySelector('.wb-num')!.textContent}`);
  found.lines.push(`warband: ${cards.length} cards: ${said.join(', ')}`);
  const kinds = new Set([...STANDING.map(({ kind }) => kind), BOSS]);
  if (cards.length !== kinds.size) found.problems.push(`warband: ${cards.length} cards for ${kinds.size} kinds`);
  boxes.forEach((box, at) => {
    const out = box.left < -SLACK || box.right > innerWidth + SLACK || box.top < 0 || box.bottom > innerHeight;
    if (!box.width || out) found.problems.push(`warband: ${said[at]}'s card isn't whole in the window`);
    if (box.bottom < innerHeight - FOOT) found.problems.push(`warband: ${said[at]}'s card stands off the foot`);
  });
  const hint = document.querySelector('#versus-bar .vs-what')!.textContent ?? '';
  const mice = document.querySelectorAll('#versus-bar .vs-what .gd-mouse').length;
  found.lines.push(`warband: over them "${hint}", ${mice} mice drawn`);
  // (by touch, a foe at the middle of the view is offered at once: Possess stands there instead)
  const offered = !document.querySelector('#versus-bar .vs-take')!.classList.contains('hidden');
  const byMouse = /possess/.test(hint) && mice > 0;
  const told = input.touchMode ? offered || /tap/i.test(hint) : byMouse;
  if (!told) found.problems.push('warband: the line over the cards doesn\'t say how they\'re pressed');
}

/** The list over the husks' card: a row a husk with its health, inside the window; one row's press takes that one. */
async function listTakes(lab: Lab, found: Found): Promise<void> {
  const card = cardOf('husk')!;
  if (input.touchMode) await lab.tap(middle(card));
  else await lab.mouseTo(middle(card));
  await lab.step(HUD_FRAMES);
  const list = document.querySelector('#warband .wb-list')!;
  const rows = [...list.querySelectorAll<HTMLElement>('.wb-row[data-foe]')];
  const next = list.querySelector<HTMLElement>('.wb-next');
  if (!next) found.problems.push('warband: no Autoplay in the husks\' list, more of them to come');
  const tops = new Set([...rows, next!].filter(Boolean).map((cell) => Math.round(boxOf(cell).top)));
  if (tops.size > 1 && innerWidth > innerHeight) found.problems.push(`warband: the list stands ${tops.size} rows high`);
  const box = boxOf(list);
  found.lines.push(`warband: the list ${box.width.toFixed(0)}x${box.height.toFixed(0)}: `
    + rows.map((row) => row.querySelector('.wb-num')!.textContent).join(', '));
  if (rows.length !== husks().length) found.problems.push(`warband: ${rows.length} rows for ${husks().length} husks`);
  if (!box.width || box.top < 0 || box.left < 0 || box.right > innerWidth) {
    found.problems.push('warband: the list isn\'t whole in the window');
  }
  if (input.touchMode) {
    const buttons = [...list.querySelectorAll('.wb-row')];
    const small = buttons.filter((one) => boxOf(one).height < FINGER);
    if (small.length) found.problems.push(`warband: ${small.length} of the list's buttons under a finger's height`);
  }
  const under = pointersShown().filter(({ x, y }) => x > box.left && x < box.right && y > box.top - MARKER_REACH);
  if (under.length) found.problems.push(`warband: ${under.length} markers under the open list`);
  const last = rows.at(-1);
  if (!last) return;
  const meant = husks().find((foe) => String(foe.id) === last.dataset.foe)!;
  await press(lab, middle(last));
  const took = await takenAndLet(lab);
  found.lines.push(`warband: the last row's press took ${named(took)}`);
  if (took !== meant) found.problems.push(`warband: the row of ${named(meant)} took ${named(took)}`);
}

/** The husks' card pressed (on touch, again with its list open): its healthiest taken. */
async function cardTakes(lab: Lab, found: Found): Promise<void> {
  const meant = strongest(husks().filter((foe) => !cannotPossess(foe)));
  if (input.touchMode) {
    await lab.tap(middle(cardOf('husk')!));
    await lab.step(HUD_FRAMES);
    await lab.tap(middle(cardOf('husk')!));
  } else {
    await lab.click(middle(cardOf('husk')!));
  }
  const took = await takenAndLet(lab);
  found.lines.push(`warband: the card's press took ${named(took)}, the healthiest ${named(meant)}`);
  if (took !== meant)
    found.problems.push(`warband: ${WARBAND_CANARIES.takes.name} ${named(took)}, not ${named(meant)}`);
}

/** Every foe off the screen has a marker of its own or shares one; one pressed takes its foe. */
async function markersTake(lab: Lab, found: Found): Promise<void> {
  markersPlaced(held.foes, found);
  const first = pointersShown()[0];
  if (!first) return;
  if (input.touchMode) {
    await lab.tap({ x: first.x, y: first.y });
  } else {
    // (each stepped frame puts the game's mouse where the frame aims: there, not where the page's was moved)
    const aim = worldAt(first);
    await lab.step(2, () => ({ aim }));
    await lab.step(1, () => ({ aim, m0: true }));
  }
  const took = await takenAndLet(lab);
  found.lines.push(`warband: a marker's press took ${named(took)}`);
  if (took !== first.foe) found.problems.push(`warband: ${named(first.foe)}'s marker took ${named(took)}`);
}

/** A place of the world seen at `at` (css px). */
const worldAt = (at: PagePoint): Vec3 =>
  new Vec3(at.x / innerWidth * 2 - 1, 1 - at.y / innerHeight * 2, 0.5).unproject(G.camera);

/** The boss's card pressed for it before it's here, then the boss risen: possessed as it is. */
async function wishAnswered(lab: Lab, found: Found): Promise<void> {
  const card = cardOf(BOSS)!;
  if (input.touchMode) {
    await lab.tap(middle(card));
    await lab.step(HUD_FRAMES);
    await lab.tap(middle(document.querySelector('#warband .wb-next')!));
  } else {
    await lab.clickWith(middle(card), 'right');
  }
  await lab.step(HUD_FRAMES);
  const line = document.querySelector('#versus-bar .vs-what')!.textContent;
  found.lines.push(`warband: waiting for ${myWish() ?? 'nobody'}, the line "${line}"`);
  if (myWish() !== BOSS) found.problems.push('warband: the boss asked for wasn\'t waited for');
  G.run!.boss = null;
  const boss = raise(lab, BOSS, 0, -6, 1);
  let frames = 0;
  while (frames < RISE_FRAMES && possessedHere() !== boss) {
    await lab.step(5);
    frames += 5;
    if (!cannotPossess(boss) && frames > RISE_FRAMES / 2) break;
  }
  const took = possessedHere();
  found.lines.push(`warband: the boss up, ${named(took)} played after ${frames} frames`);
  if (took !== boss) found.problems.push(`warband: ${WARBAND_CANARIES.wish.name}`);
  await lab.step(PLAYED_FRAMES);
  letGo();
  await lab.step(VIEW_FRAMES);
}

/**
 * Two of the mob team waiting for the same foe, this page's player and one who has played nothing: he has played a boss
 * by now, so a roll near the middle is the other's; an even one's would be his (Math.random held for it).
 */
async function rollWeighed(lab: Lab, found: Found): Promise<void> {
  const own = versusNetNow()!;
  setVersusNet({ ...own, mobs: () => ['lab', 'ann'], tagOf: (id) => (id === 'ann' ? 'Ann' : 'Lab') });
  G.run!.boss = [{ type: 'witch', hero: false }];
  await lab.step(HUD_FRAMES * 2);
  wishFor('witch');
  hearerOf('vsw')!({ t: 'vsw', k: own.key(), f: 'witch' }, 'ann', undefined);
  await lab.step(HUD_FRAMES * 2);
  const card = cardOf('witch')!.querySelector('.wb-auto')!.textContent;
  G.run!.boss = null;
  const random = Math.random;
  const witch = raise(lab, 'witch', -5, -3, 1);
  Math.random = () => ROLL_AT;
  try {
    for (let at = 0; at < RISE_FRAMES && !rollNews(); at += 5) await lab.step(5);
  } finally {
    Math.random = random;
  }
  const won = possessorOf(witch);
  found.lines.push(`warband: two waited for a witch ("${card}"): "${rollNews()}", ${won || 'nobody'} plays it`);
  if (won !== 'Ann') found.problems.push(`warband: ${WARBAND_CANARIES.roll.name}: ${won || 'nobody'} won it`);
  wishFor(null);
  letGo();
  setVersusNet(own);
  await lab.step(VIEW_FRAMES);
}

/** The husks' card waited for afresh, for what watches the light round it (`uiWarbandAuto.ts`). */
export async function husksWaitedFor(lab: Lab): Promise<HTMLElement> {
  wishFor(null);
  await lab.step(HUD_FRAMES);
  wishFor('husk');
  await lab.step(HUD_FRAMES);
  return cardOf('husk') as HTMLElement;
}

/** Check the visible warband cards and controls. */
export async function warbandShown(canary: boolean, lab: Lab): Promise<Found> {
  const found: Found = { lines: [], problems: [] };
  CARD_TAKES.healthiest = !canary;
  MUSTER_KEPT.answers = !canary;
  POINTERS_KEPT.on = PARTY_UP.on = !canary;
  try {
    await lab.step(HUD_FRAMES);
    cardsRead(found);
    heroCardsRead(found, canary);
    await markersTake(lab, found);
    await listTakes(lab, found);
    await cardTakes(lab, found);
    await wishAnswered(lab, found);
    MUSTER_KEPT.answers = true;
    MUSTER_KEPT.weighs = !canary;
    await rollWeighed(lab, found);
  } finally {
    CARD_TAKES.healthiest = true;
    MUSTER_KEPT.answers = MUSTER_KEPT.weighs = true;
    POINTERS_KEPT.on = PARTY_UP.on = true;
    await lab.step(HUD_FRAMES);
  }
  return found;
}

/** The view as it opens, the husks' list open, and the boss waited for. */
export async function warbandPictures(lab: Lab): Promise<Pictured[]> {
  const name = input.touchMode ? 'warband-touch' : 'warband';
  const pictures: Pictured[] = [];
  const shot = async (what: string): Promise<void> => { pictures.push(await lab.screen(`${name}-${what}`)); };
  // (the wave as it began: the check's boss, played, struck the husks beside it down, and it's still to come)
  await raiseWave(lab);
  G.run!.boss = [{ type: BOSS, hero: false }];
  await lab.until(() => !rollNews(), 900, 'the roll\'s news over');
  await lab.step(HUD_FRAMES);
  await shot('cards');
  if (input.touchMode) await lab.tap(middle(cardOf('husk')!));
  else await lab.mouseTo(middle(cardOf('husk')!));
  await lab.step(HUD_FRAMES * 2);
  await shot('list');
  wishFor('husk');
  await lab.step(HUD_FRAMES * 2);
  await shot('waiting');
  return pictures;
}

/** how long the cards' paintings may take to come (browser ms) */
const PAINTED_MS = 15_000;

/** Frames until every card has its painting, the browser let go between them: a file comes on its own time. */
async function cardsPainted(lab: Lab): Promise<void> {
  const waits = (): boolean => !!document.querySelector('#warband .wb-card:not([data-pictured])');
  const since = window.__labClock.realNow();
  while (waits()) {
    const waited = window.__labClock.realNow() - since;
    if (waited > PAINTED_MS) throw new Error('warband: the cards\' paintings never came');
    await lab.step(1);
    await realWait(4);
  }
  await lab.step(HUD_FRAMES);
}
