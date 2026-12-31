// A co-op guest's joining bar and the host's word of who it waits for (#561: party members "may see none while
// waiting for the battle to begin"). The guest's bar (`#readying.join`, ui/readying.ts `showJoining`) must show from
// the host's start till its run has begun, on top of whatever it has open, and be drawn in the frame before its run
// begins, its fight warm or not; the host's countdown line names the guest it waits for, and the guest's party frame
// there says how far along it is (`Readying 50%`, from the guest's `rdy` reports). Read by node/coop.mjs.
//
// The bar is drawn by the engine (`ui/readyingSheet.ts`, #973), its page element out of sight (`.kit-mirror`), so
// it's read on top where it's drawn (`coverAtMiddle`): read off the page, the element at the screen's middle was
// never the bar, and every coop scenario failed its start on "under something", on main too.

import { G } from '../../../src/state';
import { engineCanvas } from '../../../src/engine/index';
import { uiHit } from '../../../src/engine/ui';
import { everyLayer, LAYERS, layer, Panel } from '../../../src/ui/kit/panel';
import { drawnFor } from '../../../src/ui/kit/press';
import { showJoining } from '../../../src/ui/readying';
import type { Lab } from './lab';

/** What a game shows of a guest joining a run, this frame. */
export interface JoinState {
  /** the joining bar shown here, what it says, how far it's filled (0 to 1), and whether it's what lies at the middle
   *  of the screen (over the hall, the save slots, the dialogs) */
  shown: boolean;
  label: string;
  share: number;
  onTop: boolean;
  /** what lies over the bar at the screen's middle where it isn't on top ('' where it is) */
  cover: string;
  /** the run's objective line (the held countdown's "Waiting for Guest…"), '' out of a run */
  line: string;
  /** each party frame's state line, by the name it shows ("Readying 50%") */
  cards: Record<string, string>;
}

/** What a game saw of its joining bar since `coopJoinAfresh`: the frames it showed in, and whether it showed in the
 *  frame drawn just before the run began here (null: no run began). */
export interface JoinSeen { frames: number; asRunBegan: boolean | null }

const bar = (): HTMLElement | null => document.getElementById('readying');
const shownNow = (): boolean => {
  const el = bar();
  return (
    !!el && el.classList.contains('on') && el.classList.contains('join') && getComputedStyle(el).display !== 'none'
  );
};

let seen: JoinSeen = { frames: 0, asRunBegan: null };
let lastMode = '';
let lastShown = false;

/** Every frame the lab steps (page/coop.ts `coopFrames`): the joining bar counted, and read as the run begins. */
export function watchJoin(): void {
  const shown = shownNow();
  if (shown) seen.frames++;
  if (G.mode === 'run' && lastMode === 'menu' && seen.asRunBegan === null) seen.asRunBegan = lastShown || shown;
  lastMode = G.mode;
  lastShown = shown;
}

/** Counting the joining bar afresh (before the host's start). */
export function coopJoinAfresh(): void {
  seen = { frames: 0, asRunBegan: null };
  lastMode = G.mode;
  lastShown = shownNow();
}

/** Collect the recorded join progress on this page. */
export const coopJoinSeen = (): JoinSeen => ({ ...seen });

/** A page element's name for a report line: its id, else its tag and first class. */
function named(element: Element): string {
  if (element.id) return `#${element.id}`;
  const first = element.classList[0];
  return first ? `${element.tagName.toLowerCase()}.${first}` : element.tagName.toLowerCase();
}

/** The z of the layer `panel` is drawn in (`kit/panelLayers.ts`), or null where it's in none. */
function layerOf(panel: Panel): number | null {
  const layers = everyLayer();
  for (let at: Panel | null = panel; at; at = at.parent) {
    const found = layers.find(([, layerPanel]) => layerPanel === at);
    if (found) return found[0];
  }
  return null;
}

/** The panel drawn for a page element (the kit's screens' stand-ins) whose id is `id`, or the canary's cover. */
function panelOf(id: number): Panel | null {
  if (cover?.id === id) return cover;
  for (const element of document.querySelectorAll('.kit-mirror, .kit-mirror *')) {
    const panel = drawnFor(element);
    if (panel?.id === id) return panel;
  }
  return null;
}

/**
 * What lies over the joining bar at the screen's middle as the player sees it, or '' where nothing does: its framed
 * box must be drawn there, no page element seen over the engine's canvas may lie there, and the topmost panel there
 * that takes the pointer (a dialog, a card) must be on a layer under the bar's: the bar's own take none, so the
 * engine's hit there is what lies under it, the lobby's panels.
 */
function coverAtMiddle(el: HTMLElement): string {
  const x = innerWidth / 2;
  const y = innerHeight / 2;
  const box = el.querySelector('.rd-box');
  const drawn = box ? drawnFor(box) : null;
  const at = drawn?.seen ? drawn.rect() : null;
  if (!drawn || !at) return 'no box of the bar drawn';
  if (x < at.x || y < at.y || x >= at.x + at.w || y >= at.y + at.h) return 'its box drawn off the middle';
  const page = document.elementFromPoint(x, y);
  if (page && page !== engineCanvas() && !page.closest('.kit-mirror')) return `the page's ${named(page)}`;
  const hit = uiHit(x, y);
  if (hit === null) return '';
  const hitPanel = panelOf(hit);
  const hitLayer = hitPanel ? layerOf(hitPanel) : null;
  if (hitLayer === null) return `the engine's panel ${hit}, of no page element`;
  const own = layerOf(drawn) ?? 0;
  return hitLayer > own ? `the engine's panel ${hit} on layer ${hitLayer}, over the bar's ${own}` : '';
}

/** Read the current joining and waiting indicators. */
export function joinNow(): JoinState {
  const el = bar();
  const shown = shownNow();
  const over = el && shown ? coverAtMiddle(el) : '';
  const cards: Record<string, string> = {};
  for (const frame of document.querySelectorAll('#party > *')) {
    const name = frame.querySelector('.pf-name')?.textContent ?? '';
    if (name) cards[name] = frame.querySelector('.pf-state')?.textContent ?? '';
  }
  return {
    shown,
    label: el?.querySelector('.rd-sub')?.textContent ?? '',
    share: Number(el?.style.getPropertyValue('--p') || 0),
    onTop: shown && !!el && over === '',
    cover: over,
    line: G.mode === 'run' ? document.querySelector('.obj-line .obj-text')?.textContent ?? '' : '',
    cards,
  };
}

/** The guest's fight's warm-up `share` of the way (its bar fills, and its reports tell the host). */
export async function coopReadyingShare(_lab: Lab, { share }: { share: number }): Promise<void> {
  const warm = await import('../../../src/game/warm');
  warm.warming('fight', share);
}

/** The canary: the guest's joining bar taken off the screen every frame, which must be caught. */
export function coopHideJoining(lab: Lab): void {
  if (!lab.beforeFrame.includes(hide)) lab.beforeFrame.push(hide);
}
/** The canary's hook taken off again. */
export function coopShowJoining(lab: Lab): void {
  const at = lab.beforeFrame.indexOf(hide);
  if (at >= 0) lab.beforeFrame.splice(at, 1);
}
function hide(): void { bar()?.classList.remove('on', 'join'); }

/** the cover canary's panel, while it's planted */
let cover: Panel | null = null;

/**
 * The cover canary: the joining bar shown again (the hiding hook off, the bar painted by `showJoining`, which paints
 * it only as it's told) and a panel that takes the pointer laid over the
 * whole screen on the drag's layer, the topmost; read a few frames on, then taken away and the bar hidden again.
 * Whether it read the bar as on top (it must not) and what it said lay over it.
 */
export async function coopCoverJoining(lab: Lab): Promise<{ onTop: boolean; cover: string; shown: boolean }> {
  coopShowJoining(lab);
  showJoining(true);
  cover = new Panel(layer(LAYERS.drag), COVER_BOX, COVER_LOOK, 'ui');
  await lab.step(COVER_FRAMES);
  const read = joinNow();
  cover.remove();
  cover = null;
  coopHideJoining(lab);
  await lab.step(1);
  return { onTop: read.onTop, cover: read.cover, shown: read.shown };
}

/** the cover canary's panel: the whole screen, dimmed, taking the pointer */
const COVER_BOX = { position: 'absolute', inset: 0 } as const;
const COVER_LOOK = { fill: 'rgba(0,0,0,.4)', hits: true };
/** the frames the cover canary's panel and the bar shown again are given to be drawn */
const COVER_FRAMES = 3;
