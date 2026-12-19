// tools/lab ui `status`, `statusTouch` and `statusLobby`: the HUD's status row (src/ui/statusRow.ts) as the hero is
// held by vines (from play: "should display current status effects on hero.. and their count, for example how many
// vines (why they cannot move) etc ... in fights only ofc... above health bar").
// - status, statusTouch: in a run, three of the Barkhide Hulk's vines laid across where he stands (the game's own
//   `vineAt`, as the Hulk's throw lays them), his ward up and the tavern's ale in him. The row must show each effect
//   the game has on him and no other, vines first with his count of them (×3) and their time left as his own
//   `rootedUntil` says, within the window, clear of the bars and the skill bar, above the health bar or in the
//   corner beside the bar on a desktop
//   (under the bars on touch, where they stand at the top), and the vines' tooltip must open (the mouse's hover, a
//   tap), its words naming each skill on his bar that frees him and no shot where his bar has none (a mage was
//   told "an arrow cuts a vine"). It writes the page only as what it shows changes, and its frame's call is timed.
// - statusLobby: the hero held by a vine in the village: the row stays empty (a fight's alone).
// - statusAlt: the vines' tooltip under the cursor drawn while Alt is held in a close view (`uiStatusAlt.ts`).
// Canaries: the row's vine count written one short (a row that fell behind the game), the vines' words as every hero
// once read them (a dash and an arrow, whatever his bar), and in the village the row brought up as a fight's.
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { vineAt } from '../../../src/entities/throws';
import { aleBoost } from '../../../src/game/aleBoost';
import { STATUS, type StatusId } from '../../../src/data/statusEffects';
import { leftText } from '../../../src/ui/statusList';
import { updateStatusRow } from '../../../src/ui/statusRow';
import { hideTooltip } from '../../../src/ui/tooltip';
import { standsForAt } from '../../../src/ui/kit/press';
import { input } from '../../../src/core/input';
import { SKILL_IMPLS } from '../../../src/combat/skills';
import { SKILL_KEYS } from '../../../src/loot/loadout';
import type { Lab } from './lab';
import type { Found, Planted } from './uiKit';
import { touchMode, boxOf } from './uiTouch';

/** the vines laid across him: each from this far off (m), at these turns round him (rad), reaching past him */
const VINE_FROM = 4;
const VINE_TURNS = [0, 2.1, 4.2];
const VINE_PAST = 3;
/** the most frames the vines may take to reach him (13 m/s over 4 m: 19 frames at 60 a second) */
const VINES_IN_FRAMES = 60;
/** the ward held on him while pictured (what it takes, its time left: s) */
const WARD = { amount: 60, t: 6 };
/** the ale's waves left while pictured */
const ALE_WAVES = 2;
/** the canaries' plants */
export const STATUS_CANARIES: Record<'status' | 'words' | 'lobby', Planted> = {
  status: { name: 'vine count', what: 'the row\'s vine count written one short' },
  words: { name: 'every hero\'s words', what: 'the vines\' words every hero once read, whatever his bar' },
  lobby: { name: 'out of a fight', what: 'the row brought up in the village' },
};

/** what a state put on the hero, taken off again as it closes */
let kept: { ward: typeof G.player.ward; ale: number } | null = null;

/** An effect as the row shows it: its id, its count and its time left. */
interface RowShown { id: string; count: string; left: string }

/** What the row shows now, in its order. */
function rowShown(): RowShown[] {
  const icons = document.querySelectorAll<HTMLElement>('#buffs > .status');
  return [...icons].map((icon) => ({
    id: icon.dataset.status ?? '',
    count: icon.querySelector('.bc')?.textContent ?? '',
    left: icon.querySelector('.bt')?.textContent ?? '',
  }));
}

/** Three vines laid across where the hero stands, stepped until each holds him. */
async function rootByVines(lab: Lab): Promise<void> {
  const hero = lab.player;
  hero.walkTo = null;
  for (const turn of VINE_TURNS) {
    const ox = hero.pos.x + Math.sin(turn) * VINE_FROM;
    const oz = hero.pos.z + Math.cos(turn) * VINE_FROM;
    vineAt('barkhulk', ox, oz, turn + Math.PI, VINE_FROM + VINE_PAST);
  }
  await lab.until(() => hero.vines === VINE_TURNS.length, VINES_IN_FRAMES, 'the three vines never all held him');
}

/** The run's state: in touch mode for `statusTouch`, the hero warded, the ale in him and three vines holding him. */
export async function openStatus(lab: Lab, touch: boolean): Promise<void> {
  if (touch) await touchMode(lab);
  kept = { ward: G.player.ward, ale: aleBoost.waves };
  G.player.ward = { ...WARD };
  aleBoost.waves = ALE_WAVES;
  await rootByVines(lab);
}

/** The state's plants taken off the hero, the vines let go and the tooltip put away. */
export async function closeStatus(lab: Lab): Promise<void> {
  if (kept) {
    G.player.ward = kept.ward;
    aleBoost.waves = kept.ale;
  }
  kept = null;
  G.player.letGo();
  hideTooltip();
  await lab.step(1);
}

/** The effects the game has on him that the state put there, in the row's order, as the row must show them. */
function wanted(): RowShown[] {
  const hero = G.player;
  const rows: RowShown[] = [];
  rows.push({ id: 'vines', count: `×${hero.vines}`, left: leftText(hero.rootedUntil - G.time) });
  if (hero.ward) rows.push({ id: 'ward', count: String(Math.ceil(hero.ward.amount)), left: leftText(hero.ward.t) });
  rows.push({ id: 'ale', count: String(aleBoost.waves), left: '' });
  return rows;
}

/** Rows as a report's line says them. */
const text = (rows: RowShown[]): string =>
  rows.map((row) => `${row.id} ${row.count || '-'} ${row.left || '-'}`).join(', ');

/** Whether boxes `a` and `b` overlap. */
const overlap = (a: DOMRect, b: DOMRect): boolean =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** what the row may never lie over */
const CLEAR_OF = ['#hotbar', '.bar.energy', '#frenzy', '#touch-skills', '#minimap-wrap', '#btn-pause', '#btn-view'];
/** the least an icon may measure on touch (css px): a finger's tap, as the choice's buttons on touch */
const FINGER_PX = 32;

/** Whether `box` lies wholly in the window. */
const inWindow = (box: DOMRect): boolean =>
  box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight;

/** the bars an icon's count or time left may never lie on, by what a problem calls them */
const BARS: Record<string, string> = {
  '.bar.life': 'the health bar',
  '.bar.energy': 'the energy bar',
  '#hotbar': 'the hotbar',
};

/** Each icon's count and time left (which the row's box leaves out) against the bars and the other icons: the time
 *  left under the health bar was hidden by it, and a count's pill over the icon's corner lay on the next icon and up
 *  against the energy bar on a phone. A count must lie within its own icon. */
function partsClear(say: (problem: string) => void): void {
  const icons = [...document.querySelectorAll<HTMLElement>('#buffs > .status')];
  const bars = Object.entries(BARS).map(([selector, name]) => ({ name, box: boxOf(selector) }));
  for (const icon of icons) {
    const own = icon.getBoundingClientRect();
    const others = icons.filter((other) => other !== icon).map((other) => other.getBoundingClientRect());
    for (const part of icon.querySelectorAll<HTMLElement>('.bc, .bt')) {
      if (!part.textContent) continue;
      const box = part.getBoundingClientRect();
      const what = `the ${icon.dataset.status} icon's ${part.classList.contains('bc') ? 'count' : 'time left'}`;
      for (const bar of bars) if (bar.box && overlap(box, bar.box)) say(`${what} lies on ${bar.name}`);
      if (others.some((other) => overlap(box, other))) say(`${what} lies on another icon`);
      const inside = box.left >= own.left && box.right <= own.right && box.top >= own.top && box.bottom <= own.bottom;
      if (part.classList.contains('bc') && !inside) say(`${what} leaves its icon`);
    }
  }
}

/** The row's box against the window and the bars, and against the health bar where it must stand. */
function placed(touch: boolean, say: (problem: string) => void): string {
  const row = boxOf('#buffs');
  if (!row) {
    say('the row shows nothing');
    return 'row: none';
  }
  if (!inWindow(row)) say('the row leaves the window');
  for (const other of CLEAR_OF) {
    const box = boxOf(other);
    if (box && overlap(row, box)) say(`the row lies over ${other}`);
  }
  const life = boxOf('.bar.life');
  if (life && overlap(row, life)) say('the row lies over the health bar');
  partsClear(say);
  // (a desktop's: in the window's corner left of the bar where the bar leaves it the room, `statusRowPlace.ts`)
  const bar = boxOf('#bottombar');
  const beside = !!bar && row.right <= bar.left + 0.5;
  const above = !life || row.bottom <= life.top;
  if (!touch && !beside && !above) say('the row is neither above the health bar nor in the corner beside the bar');
  const icon = boxOf('#buffs > .status');
  if (touch && icon && icon.width < FINGER_PX) {
    say(`an icon is ${icon.width.toFixed(0)} px, under a finger's ${FINGER_PX}`);
  }
  const size = `${Math.round(row.width)}x${Math.round(row.height)}`;
  const where = `row ${Math.round(row.left)},${Math.round(row.top)} ${size}, icons ${icon?.width.toFixed(0) ?? '-'} px`;
  return life ? `${where}; health bar ${Math.round(life.left)},${Math.round(life.top)}` : where;
}

/** The middle of effect `id`'s icon in the row, or null when it shows none. */
export function iconAt(id: StatusId): { x: number; y: number } | null {
  const box = boxOf(`#buffs > [data-status="${id}"]`);
  return box ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : null;
}

/** The name the tooltip shows, or '' while it's hidden. */
export function tooltipName(): string {
  const tip = document.querySelector<HTMLElement>('#tooltip');
  if (!tip || tip.classList.contains('hidden')) return '';
  return tip.querySelector('.tt-name')?.textContent ?? '';
}

/** What the tooltip says the effect does, or '' while it's hidden. */
function tooltipWords(): string {
  const tip = document.querySelector<HTMLElement>('#tooltip');
  if (!tip || tip.classList.contains('hidden')) return '';
  return tip.querySelector('.tt-desc')?.textContent ?? '';
}

/** An effect's tooltip as it opened: its name and its words. */
interface TipRead {
  name: string;
  words: string;
  /** where none showed, what stood at the icon as it was pointed at */
  why?: string;
}

/** What stood at `at` as the tooltip was asked for: whether the game was in touch mode, the page's element there
 *  and the element the kit draws there, so a tooltip that never showed says what took the pointer. */
function standingAt(at: { x: number; y: number }): string {
  const page = document.elementFromPoint(at.x, at.y);
  const drawn = standsForAt(at.x, at.y);
  return `touch mode ${input.touchMode}, the page's ${nameOf(page)}, the kit's ${nameOf(drawn)}`;
}

/** An element named as a selector would (`div#buffs.ghost`), or none. */
function nameOf(element: Element | null): string {
  if (!element) return 'none';
  const id = element.id ? `#${element.id}` : '';
  const classes = [...element.classList].map((name) => `.${name}`).join('');
  return `${element.tagName.toLowerCase()}${id}${classes}`;
}

/** Effect `id`'s tooltip opened as a player opens it (a finger's tap on touch, the mouse moved over it), and what it
 *  says; the tooltip put away after. */
async function tooltipOf(lab: Lab, id: StatusId, touch: boolean): Promise<TipRead> {
  const at = iconAt(id);
  if (!at) return { name: '', words: '' };
  if (touch) await lab.tap(at);
  else await lab.mouseTo(at);
  await lab.step(1);
  const read: TipRead = { name: tooltipName(), words: tooltipWords() };
  if (!read.name) read.why = standingAt(at);
  hideTooltip();
  if (!touch) await lab.mouseTo({ x: innerWidth / 2, y: innerHeight / 3 });
  return read;
}

/** the vines' words every hero read before they were his own bar's (the canary's) */
const EVERY_HEROS_WORDS = 'Vines hold your feet: you can’t walk, but you can still fight. Any dash tears you free; '
  + 'an arrow cuts a vine.';

/** The skills on the hero's bar that free him from a vine: those that dash and those whose shot cuts one. */
function freersOnBar(): { dashes: string[]; cuts: string[] } {
  const freers = { dashes: [] as string[], cuts: [] as string[] };
  for (const key of SKILL_KEYS) {
    const def = G.player.skillAt(key)?.def;
    const impl = def ? SKILL_IMPLS[def.impl] : undefined;
    if (!def || !impl) continue;
    if (impl.dashes) freers.dashes.push(def.name);
    if (impl.cutsVines) freers.cuts.push(def.name);
  }
  return freers;
}

/** The vines' words read against his bar: each skill that frees him named, a shot or an arrow spoken of only where
 *  his bar has a shot that cuts. Says each fault, and returns a line of what the words named. */
function wordsJudged(words: string, say: (problem: string) => number): string {
  const freers = freersOnBar();
  for (const name of [...freers.dashes, ...freers.cuts]) {
    if (!words.includes(name)) say(`the vines' tooltip names not ${name}, on his bar to free him: "${words}"`);
  }
  if (!freers.cuts.length && /\b(shot|arrow)/i.test(words)) {
    say(`the vines' tooltip speaks of a shot, and his bar has none that cuts a vine: "${words}"`);
  }
  const named = [...freers.dashes, ...freers.cuts];
  return `words: ${named.length ? named.join(', ') : 'no way out on his bar'} (${words.length} characters)`;
}

/** the frames the row's writes are counted over, held by the vines (their hold is 1.5 s) */
const WRITES_FRAMES = 30;
/** the row's calls timed, and the most a call may take at the median (ms: a hundredth of a 144 Hz frame's 6.9) */
const TIMED_CALLS = 1000;
const CALL_BUDGET_MS = 0.07;

/** How many of the row's fields changed between `before` and `after` (an effect come or gone counts its three). */
function changed(before: RowShown[], after: RowShown[]): number {
  const fields = (rows: RowShown[]): string[] => rows.flatMap((row) => [`${row.id}`, `${row.id}#${row.count}`,
    `${row.id}@${row.left}`]);
  const was = new Set(fields(before));
  return fields(after).filter((field) => !was.has(field)).length;
}

/** The row's writes to the page over `WRITES_FRAMES` frames against what it showed changing: it may write nothing
 *  else. */
async function writesCounted(lab: Lab, say: (problem: string) => void): Promise<string> {
  const row = document.getElementById('buffs')!;
  let writes = 0;
  const watch = new MutationObserver((records) => {
    writes += records.length;
  });
  watch.observe(row, { subtree: true, childList: true, characterData: true, attributes: true });
  let shown = rowShown();
  let changes = 0;
  await lab.step(WRITES_FRAMES, undefined, () => {
    const now = rowShown();
    changes += changed(shown, now);
    shown = now;
  });
  writes += watch.takeRecords().length;
  watch.disconnect();
  if (writes > changes) {
    say(`the row wrote the page ${writes} times over ${WRITES_FRAMES} frames for ${changes} changes`);
  }
  return `writes: ${writes} over ${WRITES_FRAMES} frames, for ${changes} changes shown`;
}

/** The row's call each frame timed by the browser's clock, nothing changing: its median against `CALL_BUDGET_MS`. */
function costTimed(say: (problem: string) => void): string {
  const now = window.__labClock.realNow;
  const times: number[] = [];
  for (let call = 0; call < TIMED_CALLS; call++) {
    const start = now();
    updateStatusRow(G.player, true);
    times.push(now() - start);
  }
  times.sort((a, b) => a - b);
  const median = times[Math.floor(times.length / 2)];
  if (median > CALL_BUDGET_MS) say(`the row's call takes ${median.toFixed(3)} ms a frame, over ${CALL_BUDGET_MS}`);
  return `cost: a frame's call ${median <= CALL_BUDGET_MS ? 'within' : 'over'} ${CALL_BUDGET_MS} ms at the median`;
}

/** The row read against the game's state; with the canary, again with its vine count written one short. */
export async function statusShown(canary: boolean, touch: boolean, lab: Lab): Promise<Found> {
  const problems: string[] = [];
  const say = (problem: string): number => problems.push(`status: ${problem}`);
  const want = wanted();
  const lines = [`  the game: ${text(want)}`, `  the row: ${text(rowShown())}`, `  ${placed(touch, say)}`];
  const judge = (shown: RowShown[], tag: string): void => {
    if (text(shown) !== text(want)) say(`the row shows ${text(shown)}, not ${text(want)}${tag}`);
  };
  judge(rowShown(), '');
  if (G.player.vines !== VINE_TURNS.length) say(`${G.player.vines} vines hold him, not ${VINE_TURNS.length}`);
  const tip = await tooltipOf(lab, 'vines', touch);
  lines.push(`  tooltip: ${tip.name || 'none'}, ${wordsJudged(tip.words, say)}`);
  if (tip.name !== STATUS.vines.name) {
    const why = tip.why ? ` (${tip.why})` : '';
    say(`the vines' tooltip names "${tip.name}", not ${STATUS.vines.name}${why}`);
  }
  if (canary) {
    const count = document.querySelector<HTMLElement>('#buffs > [data-status="vines"] .bc');
    if (count) count.textContent = `×${G.player.vines - 1}`;
    judge(rowShown(), ` (${STATUS_CANARIES.status.name} planted)`);
    const planted = ` (${STATUS_CANARIES.words.name} planted)`;
    wordsJudged(EVERY_HEROS_WORDS, (problem) => say(`${problem}${planted}`));
    // (the row's own next frame writes the count right again)
    await lab.step(1);
  }
  lines.push(`  ${await writesCounted(lab, say)}`, `  ${costTimed(say)}`);
  return { lines, problems };
}

/** The village's state: the hero held by a vine where he stands, which the row must not show. */
export async function openStatusLobby(lab: Lab): Promise<void> {
  const hero = lab.player;
  const at = new Vec3(hero.pos.x + VINE_FROM, 0, hero.pos.z);
  vineAt('barkhulk', at.x, at.z, -Math.PI / 2, VINE_FROM + VINE_PAST);
  await lab.until(() => hero.vines > 0, VINES_IN_FRAMES, 'the vine never held him in the village');
}

/** The row in the village: empty; with the canary, brought up as a fight's, which must be found. */
export function statusLobbyShown(canary: boolean): Found {
  const problems: string[] = [];
  const shownNow = (): string => text(rowShown());
  const lines = [`  ${G.player.vines} vine(s) hold him; the row: ${shownNow() || 'empty'}`];
  if (G.player.vines < 1) problems.push('statusLobby: no vine held him');
  if (shownNow()) problems.push(`statusLobby: the row shows ${shownNow()} in the village`);
  if (canary) {
    updateStatusRow(G.player, true);
    if (shownNow()) problems.push(`statusLobby: the row shows ${shownNow()} ${STATUS_CANARIES.lobby.name}`);
    updateStatusRow(G.player, false);
  }
  return { lines, problems };
}
