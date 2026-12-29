// `lab castleswitch`: the castle, a beta (src/core/betaFeatures.ts), switched on and off with the game going on (from
// the owner: "why do we need to reload the game to show the castle portal ?"). At its arch on the green, dark while
// it's off: used, it says he has to opt in and where in the menu that is, and switched on there it lights at once and
// takes him through. Switched off within the castle, from each of its places, he's back in the village before the arch.
// A player new to it is asked once whether to try it, and one who has it on told once, on a card at the top of the
// screen he plays on under. Then switched over and over: as much in the scene, in the page and on the GPU after it as
// before, no pipeline first asked for in play, no slow frame.
import { G } from '../../../src/state';
import {
  betaEntry, betaOn, betaToldEntry, readBetasAgain,
} from '../../../src/core/betaFeatures';
import { pointerWanted } from '../../../src/core/input';
import { cameraStaged } from '../../../src/core/renderer';
import { VILLAGE_ARCH } from '../../../src/data/castle';
import { PIPELINES } from '../../../src/engine/pipelinesAside';
import { holdHour } from '../../../src/game/clock';
import { pinRooms, roomsPinned } from '../../../src/game/roomsAhead';
import { leaveTutorial, restartTutorial, tutorialStation } from '../../../src/game/tutorial';
import { labelSays, objectNear, villageObject } from '../../../src/game/village';
import { isReadying, readyingWhile } from '../../../src/game/warm';
import { chessMatch } from '../../../src/net/chessMatch';
import { chooseBetaFor } from '../../../src/ui/betaOptions';
import { dialog, dialogOpen } from '../../../src/ui/dialogs';
import { drawnAt } from '../../../src/ui/kit/press';
import { chessOpen } from '../../../src/ui/screens/chess/chess';
import type { RoomId } from '../../../src/data/houses';
import { buildArch } from '../../../src/world/castle/arch';
import { type Geometry, LitMaterial, type Mesh, Node, Vec3 } from './sceneApi.ts';
import { askOpponent } from './chessReactions';
import { asFrame } from './clipFrame';
import { standAt } from './decorStand';
import { heldNow, megabytes, sumOf } from './gpuHeld';
import { middleOf, screenArea, type Lab, type Pictured, type Report } from './lab';
import { goInto } from './roomsEntered';
import { toVillage } from './village';

type Part = 'arch' | 'within' | 'board' | 'told' | 'under' | 'over';
/** `parts`: these alone (null: all, but the arch's alone with `film`) */
export interface CastleSwitchOptions { canary: boolean; film: boolean; parts: readonly Part[] | null }

const ENTRY = betaEntry('castle');
const TOLD = betaToldEntry('castle');
/** the four places of the castle, each switched off from within */
const PLACES: readonly RoomId[] = ['castle', 'castleKeep', 'castleHigh', 'castleCellars'];
/** how many frames the arch is given to light or go dark (its own time is 1.1 s) */
const EASED = 90;
/** how long the card said once may take to come (frames: it waits for the village's name to go too), and how long none
 *  may come after (frames) */
const COMES = 480;
const QUIET = 600;
/** how long the card that asks nothing stays before it goes by itself (frames), a little over */
const STAYS = 960;
/** how far he walks in half a second under it, at the least (m) */
const WALKS = 0.5;
/** how many times it's switched there and back, over how many frames each */
const TIMES = 20;
const BETWEEN = 12;
/** the longest a frame may take through it all, by the browser's clock (ms): well under what reads as a stop */
const SLOW_MS = 120;
/** what its arch may add to a boot, as every player's village has it, the castle on or not (ms, a slow laptop's) */
const ARCH_MS = 60;
/** how far from the arch he may be put back (m) */
const BESIDE = 4;
/** a film's frame, how tall, and the frames before and after what it's of */
const FILM_TALL = 720;

/** what the card says now, or null with it down */
function noticeSays(): { title: string; words: string; buttons: string[] } | null {
  const box = document.getElementById('beta-notice');
  if (!box || box.classList.contains('hidden')) return null;
  const text = (at: string): string => box.querySelector(at)?.textContent ?? '';
  const buttons = [...box.querySelectorAll('.btn:not(.hidden)')].map((button) => button.textContent ?? '');
  return { title: text('.bn-title'), words: `${text('.bn-what')} ${text('.bn-where')}`, buttons };
}

/** The card's button `at` pressed. */
async function pressNotice(lab: Lab, at: '.bn-yes' | '.bn-no'): Promise<void> {
  await lab.clickOn(document.querySelector(`#beta-notice ${at}`)!);
  await lab.step(2);
}

const archNode = (): Node => G.scene.getObjectByName("wayfarer's arch")!;

/** Whether the arch's swirl is drawn. */
const lit = (): boolean => archNode().getObjectByName('arch swirl')?.visible ?? false;

/** The arch on screen, a little round it. */
function archArea() {
  const { x, z } = VILLAGE_ARCH;
  return screenArea([[-2.2, 0, 0], [2.2, 0, 0], [-2.2, 3.4, 0], [2.2, 3.4, 0], [0, 0, 2], [0, 0, -2]]
    .map(([right, up, out]) => new Vec3(x + right, up, z + out)), 20);
}

/** How long the arch takes to build, by the browser's clock (ms): one more of it, out of the scene. */
function archBuildMs(): number {
  const mats = { timber: new LitMaterial(), iron: new LitMaterial() };
  const began = window.__labClock.realNow();
  buildArch(new Node(), mats, ['Highwarden', 'till the road is dug'], []);
  return window.__labClock.realNow() - began;
}

/** The shapes `place` is drawn from, each by its mesh's name, but those it shares with what stands elsewhere (which are
 *  never let go). */
function shapesOf(place: Node): Map<Geometry, string> {
  const shapes = new Map<Geometry, string>();
  place.traverse((part) => {
    const { geometry, name, parent } = part as Mesh;
    if (geometry && !geometry.userData.shared) shapes.set(geometry, name || `one of ${parent?.name || 'none'}'s`);
  });
  return shapes;
}

/** What is there of the scene, the page and the GPU. */
function counts() {
  let nodes = 0;
  G.scene.traverse(() => { nodes += 1; });
  const held = sumOf(heldNow());
  return { nodes, elements: document.getElementsByTagName('*').length, bytes: held.textures + held.buffers };
}

/** The castle switched on and off as he plays: every part, or those asked for. */
export async function castleSwitch(lab: Lab, { canary, film, parts }: CastleSwitchOptions): Promise<Report> {
  const asked = (part: Part): boolean => (film ? part === 'arch' : parts?.includes(part) ?? true);
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  const was = { choice: localStorage.getItem(ENTRY), told: localStorage.getItem(TOLD), drawing: lab.drawing };
  const said = (what: string, fault: string | false): void => {
    lines.push(`${what}${fault ? `: ${fault}` : ''}`);
    if (fault) problems.push(`${what}: ${fault}`);
  };
  /** the choice stored as `choice` (null: never made) and read, as another tab's or the account's is */
  const stored = async (choice: 'on' | 'off' | null, told: boolean): Promise<void> => {
    if (choice) localStorage.setItem(ENTRY, choice);
    else localStorage.removeItem(ENTRY);
    if (told) localStorage.setItem(TOLD, '1');
    else localStorage.removeItem(TOLD);
    readBetasAgain();
    await lab.step(EASED);
  };
  /** (the canary: the game never hears of it) */
  const choose = (on: boolean): void => { if (!canary) chooseBetaFor('castle', on); };
  const atArch = async (): Promise<void> => {
    const [x, z] = villageObject('castleArch')!.stand;
    await standAt(lab, x, z, Math.atan2(VILLAGE_ARCH.x - x, VILLAGE_ARCH.z - z), 'third');
    await lab.step(EASED);
  };
  const picture = async (label: string, whole = false): Promise<void> => {
    if (film) return;
    lab.drawing = true;
    await lab.step(2);
    moments.push(whole ? await lab.screen(label) : await lab.screen(label, [], archArea()));
  };
  /** `count` frames, filmed with `film` */
  const frames = async (count: number, keys: string[] = []): Promise<void> => {
    for (let k = 0; k < count; k++) {
      await lab.step(1, () => ({ keys }));
      if (film && k % 2 === 0) {
        moments.push(await asFrame(await lab.screenNow(`switch-${moments.length}`, []), FILM_TALL));
      }
    }
  };

  /** At the dark arch: used, switched on on its card, lit. */
  const atTheArch = async (): Promise<void> => {
    const takes = archBuildMs();
    said(`the arch is built in ${takes.toFixed(1)} ms`, takes > ARCH_MS && `past ${ARCH_MS} ms of every player's boot`);
    lab.drawing = true;
    await stored('off', true);
    await atArch();
    const arch = villageObject('castleArch')!;
    said('off: the arch stands dark', lit() && 'its swirl is lit');
    const label = (): string => labelSays(arch).says;
    const tries = (): boolean => /\bTry\b/.test(label());
    said(`off: its label "${label()}"`, !tries() && 'it offers the way in');
    said('off: in reach', objectNear()?.id !== arch.id && `${objectNear()?.id ?? 'nothing'} is`);
    await picture('dark');
    // (filmed at a reader's pace: the arch looked at, the card read, the pointer on its button before it's pressed)
    await frames(film ? 60 : 20);
    await frames(2, ['e']);
    await frames(film ? 190 : 4);
    const told = noticeSays();
    said(`off: used, it says "${told?.words ?? ''}"`, !told ? 'no card came'
      : !/Settings > Beta features > Castle/.test(told.words) && 'not where it is switched on');
    await picture('dark arch used', true);
    if (canary) await pressNotice(lab, '.bn-no');
    else if (told) {
      if (film) await lab.mouseTo(middleOf(document.querySelector('#beta-notice .bn-yes')!));
      await frames(film ? 40 : 0);
      await pressNotice(lab, '.bn-yes');
    }
    await frames(EASED);
    said('switched on on the card: the arch lights', !(betaOn('castle') && lit()) && 'it stays dark');
    said('switched on: kept', localStorage.getItem(ENTRY) !== 'on' && 'nothing is stored');
    said(`switched on: its label "${label()}"`, tries() && 'it offers no way in');
    await picture('lit');
    await frames(film ? 45 : 0);
    if (film) return;
    // (another tab of the game: it writes the choice, and this one hears of it)
    for (const side of ['off', 'on'] as const) {
      localStorage.setItem(ENTRY, side);
      if (!canary) dispatchEvent(new StorageEvent('storage', { key: ENTRY, newValue: side }));
      await lab.step(EASED);
      const wrong = lit() !== (side === 'on');
      const did = side === 'on' ? 'lights' : 'goes dark';
      said(`switched ${side} in another tab: the arch ${did}`, wrong && 'it does not');
    }
  };

  /** Switched off `where` he is now, within it: back before the arch, dark, and free to walk. `leftUp` says what's
   *  still up of what he was at there, read before he walks: a step off leaves a chess board too. */
  const putOut = async (where: string, leftUp?: () => string): Promise<void> => {
    choose(false);
    // (read before a frame steps: from the pause menu none does till he resumes)
    const map = document.querySelector('.mm-title')?.textContent;
    said(`switched off ${where}: the minimap names the village at once`, map !== 'Wardenhollow' && `it says "${map}"`);
    await lab.step(EASED);
    const { room } = G.arena;
    const off = Math.hypot(G.player.pos.x - VILLAGE_ARCH.x, G.player.pos.z - VILLAGE_ARCH.z);
    said(`switched off ${where}: back before the arch`, room ? `he's in ${room} still`
      : G.arena.place !== 'village' ? `he's in ${G.arena.place}` : off > BESIDE && `${off.toFixed(1)} m from it`);
    said(`switched off ${where}: the arch dark`, lit() && 'it is lit');
    const left = leftUp?.();
    if (left !== undefined) said(`switched off ${where}: nothing of the board stays up`, !!left && `${left} still up`);
    await lab.step(1, () => ({ keys: ['w'] }));
    const from = G.player.pos.clone();
    await lab.step(30, () => ({ keys: ['s'] }));
    said(`switched off ${where}: he walks on`, G.player.pos.distanceTo(from) < 0.5 && 'he stands still');
  };

  /** Switched off within it, put back a step from its door: none of it stays the engine's, as he walks away from a
   *  door. (The lab keeps every room it has readied: here they're let go as the game does. Its shapes are counted, not
   *  the GPU's bytes: the engine keeps the buffers it held them in for what comes next.) */
  const letGo = async (): Promise<void> => {
    const pinned = roomsPinned();
    await stored('on', true);
    await goInto(lab, 'castle');
    pinRooms(false);
    try {
      await lab.step(30);
      const shapes = shapesOf(G.arena.rooms.castle!.group);
      const gone = new Set<Geometry>();
      for (const shape of shapes.keys()) shape.onDispose(() => gone.add(shape));
      choose(false);
      await lab.step(EASED);
      const kept = [...shapes].filter(([shape]) => !gone.has(shape)).map(([, name]) => name);
      said(`switched off in it: its ward let go, ${gone.size} of its ${shapes.size} shapes given back`,
        G.arena.roomHeld('castle') ? 'it is held still' : kept.length > 0 && `held still: ${kept.join(', ')}`);
    } finally {
      pinRooms(pinned);
    }
    if (G.arena.room) await goInto(lab, undefined);
  };

  /** Switched off from within each of its places. */
  const fromWithin = async (): Promise<void> => {
    lab.drawing = false;
    await letGo();
    for (const place of PLACES) {
      await stored('on', true);
      await goInto(lab, place);
      await lab.step(30);
      await putOut(`in ${place}`);
    }
    if (G.arena.room) await goInto(lab, undefined);
  };

  /** Switched off in the middle of a game at the keep's board: on his way to his chair, and sat in it. */
  const atItsBoard = async (): Promise<void> => {
    for (const sat of [false, true]) {
      lab.drawing = false;
      await stored('on', true);
      await askOpponent(lab, 'castleKeep');
      const { sitting } = G.player;
      const on = (): boolean => chessMatch()?.phase === 'playing' && chessOpen() && cameraStaged()
        && (sat ? sitting.sat : sitting.guided);
      const at = sat ? 'sat at the keep\'s board' : 'on his way to the keep\'s board';
      await lab.until(on, 1200, `${at}: no game began with him so`);
      said(`${at}: a game is on`, false);
      await putOut(at, () => [chessOpen() && 'its panel', cameraStaged() && 'its camera', chessMatch() && 'the game',
        sitting.under && 'his sit'].filter(Boolean).join(', '));
      // (deaf to the switch, the canary's hero is still at it)
      if (G.arena.room) await stored('off', true);
    }
  };

  /** A player told of it once: whoever never chose, has it on, or has switched it off. */
  const toldOnce = async (): Promise<void> => {
    for (const [who, choice, title, does] of [
      ['who never chose', null, 'Try the castle?', '.bn-yes'], ['who never chose', null, 'Try the castle?', '.bn-no'],
      ['who has it on', 'on', 'You\'re trying the castle', '.bn-yes'], ['who switched it off', 'off', null, null],
    ] as const) {
      lab.drawing = false;
      await stored(choice ?? 'off', true);
      await atArch();
      // (a dev build has it on for who never chose: his choice taken away, it's `trying` there, so it's held off)
      await stored(choice, false);
      for (let k = 0; k < COMES && !noticeSays(); k++) await lab.step(1);
      const came = noticeSays();
      const wanted = title && choice === null && betaOn('castle') ? 'You\'re trying the castle' : title;
      said(`a player ${who} is told "${came?.title ?? ''}"`, (came?.title ?? null) !== wanted
        && (wanted ? `not "${wanted}"` : 'he knows of it'));
      if (!came || !does) continue;
      if (does === '.bn-yes') await picture(came.title, true);
      lab.drawing = false;
      if (came.buttons.length === 1 && does === '.bn-no') await pressNotice(lab, '.bn-yes');
      else await pressNotice(lab, does);
      if (canary) localStorage.removeItem(TOLD);
      await lab.step(QUIET);
      said(`a player ${who}, told, isn't again`, !!noticeSays() && 'the card came back');
    }
    await notNow();
    await underIt();
  };

  /** Nothing said in the tutorial or over a loading bar, then said once that's over. */
  const notNow = async (): Promise<void> => {
    const saidAfter = async (when: string, under: () => boolean, over: () => void | Promise<void>): Promise<void> => {
      await lab.step(2);
      if (!under()) problems.push(`${when}: it never began`);
      for (let k = 0; k < COMES && !noticeSays(); k++) await lab.step(1);
      said(`${when}: he's told nothing`, !!noticeSays() && 'the card came');
      await over();
      for (let k = 0; k < COMES && !noticeSays(); k++) await lab.step(1);
      said(`${when}, once it's over: he's told`, !noticeSays() && 'no card came');
      if (noticeSays()) await pressNotice(lab, '.bn-yes');
    };
    lab.drawing = false;
    await stored('on', true);
    await atArch();
    restartTutorial();
    await stored('on', false);
    await saidAfter('in the tutorial', () => !!tutorialStation(), leaveTutorial);
    let done = (): void => {};
    const bar = readyingWhile('Lab', () => new Promise<void>((resolve) => { done = resolve; }));
    await stored('on', false);
    await saidAfter('under a loading bar', isReadying, () => {
      done();
      return bar;
    });
  };

  /** What the card says put away once it holds no longer, and an offer turned down at the arch not made again. */
  const underIt = async (): Promise<void> => {
    const usesArch = async (): Promise<void> => {
      await stored('off', false);
      await atArch();
      await lab.step(2, () => ({ keys: ['e'] }));
      await lab.step(4);
      if (noticeSays()?.title !== 'Highwarden') problems.push('at the dark arch: no card came');
    };
    lab.drawing = false;
    await usesArch();
    await pressNotice(lab, '.bn-no');
    said('turned down at the arch: he knows of it', localStorage.getItem(TOLD) === null && 'he would be asked again');
    await usesArch();
    await stored('on', true);
    said('the arch\'s card up, switched on in another tab: it goes', !!noticeSays() && 'it stays up');
    await stored('on', false);
    for (let k = 0; k < COMES && !noticeSays(); k++) await lab.step(1);
    const came = noticeSays()?.title;
    await stored('off', false);
    said(`"${came ?? 'nothing'}" up, switched off in another tab: it goes`,
      !came ? 'no card came to go' : !!noticeSays() && 'it stays up');
  };

  /** whether the card counts as a dialog, as the window it was did (the canary's) */
  let asWindow = false;
  dialog({ open: () => asWindow && !!noticeSays(), close: () => {} });
  const card = document.getElementById('beta-notice')!;
  const drawn = (): boolean => !!noticeSays() && !!drawnAt(card);
  const press = async (key: string): Promise<void> => {
    await lab.step(1, () => ({ keys: [key] }));
    await lab.step(4);
  };
  /** how far he walks in half a second, `key` held (m) */
  const walked = async (key: string): Promise<number> => {
    const from = G.player.pos.clone();
    await lab.step(30, () => ({ keys: [key] }));
    return G.player.pos.distanceTo(from);
  };

  /** The card said once up in a close view: no dialog, he walks and looks round under it, Escape is the pause menu's,
   *  over which it isn't drawn, and it goes by itself. */
  const playsUnder = async (): Promise<void> => {
    await stored('off', true);
    await atArch();
    await stored('on', false);
    for (let k = 0; k < COMES && !noticeSays(); k++) await lab.step(1);
    await lab.step(4);
    said('the card up: it\'s drawn', !drawn() && 'it isn\'t');
    said('the card up: it\'s no dialog', dialogOpen() && 'it counts as one');
    said('the card up: the mouse looks', !pointerWanted() && 'the pointer is let go');
    const far = await walked('s');
    said(`the card up: he walks ${far.toFixed(1)} m`, far < WALKS && 'he\'s held');
    await press('escape');
    said('the card up: Escape pauses', !G.menuOpen && 'no pause menu');
    said('the card up, paused: it\'s out of sight', drawn() && 'it\'s drawn over the menu');
    if (G.menuOpen) await press('escape');
    said('the card up, resumed: it\'s back', !drawn() && 'it isn\'t');
    await lab.step(STAYS);
    said('the card up: it goes by itself', !!noticeSays() && 'it stays');
    if (noticeSays()) await pressNotice(lab, '.bn-yes');
    said('gone by itself: he\'s told', localStorage.getItem(TOLD) === null && 'he would be told again');
  };

  /** The dark arch's card up: the pointer is his for its buttons, and Escape, E again and walking off each put it
   *  away. */
  const putsAway = async (): Promise<void> => {
    const ways: [string, () => Promise<unknown>][] = [
      ['Escape', () => press('escape')], ['E again', () => press('e')],
      ['walking off', async () => { for (let k = 0; k < 6; k++) await walked('s'); }],
    ];
    for (const [way, does] of ways) {
      await stored('off', true);
      await atArch();
      await press('e');
      said(`the dark arch's card up, before ${way}: the pointer is free`, !noticeSays() ? 'no card came'
        : pointerWanted() && 'the mouse looks still');
      await does();
      said(`the dark arch's card up: ${way} puts it away`, !!noticeSays() && 'it stays');
      said(`the dark arch's card up: ${way} opens no menu`, G.menuOpen && 'the pause menu came');
      if (G.menuOpen) await press('escape');
      if (noticeSays()) await pressNotice(lab, '.bn-no');
    }
  };

  /** The game going on under the card, both ways it comes. */
  const underTheCard = async (): Promise<void> => {
    lab.drawing = false;
    asWindow = canary;
    try {
      await playsUnder();
      await putsAway();
    } finally {
      asWindow = false;
    }
  };

  /** Switched there and back over and over, drawn. */
  const overAndOver = async (): Promise<void> => {
    lab.drawing = true;
    await stored('off', true);
    await atArch();
    // (its first light in play is `lab pwa --part castle`'s: here the boot has had it lit, on in a dev build)
    const late = PIPELINES.late;
    await stored('on', true);
    await lab.step(EASED);
    const before = counts();
    let slowest = 0;
    for (let k = 0; k < TIMES * 2; k++) {
      choose(k % 2 === 1);
      for (let frame = 0; frame < BETWEEN; frame++) {
        const start = window.__labClock.realNow();
        await lab.step(1);
        slowest = Math.max(slowest, window.__labClock.realNow() - start);
      }
      const wrong = betaOn('castle') !== (k % 2 === 1);
      if (wrong && !canary) problems.push(`switched ${k + 1} times: it isn't as it was last switched`);
    }
    await lab.step(EASED);
    const planted = canary ? archNode().clone() : null;
    if (planted) G.scene.add(planted);
    const after = counts();
    planted?.removeFromParent();
    lines.push(`switched ${TIMES * 2} times: ${after.nodes} parts in the scene (${before.nodes} before), `
      + `${after.elements} elements in the page (${before.elements}), ${megabytes(after.bytes)} MB on the GPU (${
        megabytes(before.bytes)})`);
    const left = after.nodes !== before.nodes || after.elements !== before.elements;
    if (left) problems.push('switched: something is left');
    if (after.bytes > before.bytes * 1.01) problems.push('switched: more is held on the GPU');
    said('switched: no pipeline first asked for in play', PIPELINES.late > late && `${PIPELINES.late - late} were`);
    said(`switched: no frame past ${SLOW_MS} ms`, slowest > SLOW_MS && `one took ${slowest.toFixed(0)}`);
    said('switched: the arch lit again', !lit() && 'it is dark');
  };

  await toVillage(lab);
  holdHour(11);
  // (the developer mode's tab, which no player has)
  if (film) document.getElementById('dev-tab')?.classList.add('hidden');
  try {
    if (asked('arch')) await atTheArch();
    if (asked('within')) await fromWithin();
    if (asked('board')) await atItsBoard();
    if (asked('told')) await toldOnce();
    if (asked('under')) await underTheCard();
    if (asked('over')) await overAndOver();
  } finally {
    if (was.choice === null) localStorage.removeItem(ENTRY);
    else localStorage.setItem(ENTRY, was.choice);
    if (was.told === null) localStorage.removeItem(TOLD);
    else localStorage.setItem(TOLD, was.told);
    readBetasAgain();
    lab.drawing = was.drawing;
  }
  if (!canary) return { text: lines.join('\n'), problems, moments };
  const plants: [Part, string][] = [
    ['arch', 'the arch lights'], ['within', 'back before the arch'], ['within', 'its ward let go'],
    ['board', 'nothing of the board stays up'], ['told', 'told, isn\'t again'], ['under', 'it\'s no dialog'],
    ['under', 'the mouse looks'], ['under', 'Escape pauses'], ['over', 'something is left'],
  ];
  const wanted = plants.filter(([part]) => asked(part)).map(([, what]) => what);
  const missed = wanted.filter((what) => !problems.some((problem) => problem.includes(what)));
  lines.push(`canary: ${wanted.length - missed.length} of ${wanted.length} caught`);
  return { text: lines.join('\n'), problems: missed.map((what) => `canary: "${what}" went unseen`), moments };
}
