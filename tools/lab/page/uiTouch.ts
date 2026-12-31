// tools/lab ui `hudTouch` and `decisionTouch`: the run's HUD on a touch screen, as a phone held sideways shows it.
// - hudTouch: the touch HUD's corners against the screen's edges. The top corners sit at the edge, clear of a camera
//   cutout's safe area (a cutout sits in the middle of a phone's short side held sideways, and the minimap's corner
//   never took it): on the owner's phone the pause button, the menu button and the bars stood a cutout's inset and a
//   margin in from the left edge, the minimap a margin from the right. The pause button stands beside the minimap
//   (#245: in the top left corner it lay under the performance overlay). And none of the corners' controls over
//   another.
// - decisionTouch: the choice after a wave on a short screen (height 520 or less): within the window's top share, its
//   buttons a finger's height. It covered the top 40% of the owner's phone, over the hero.
// A canary each: the pause button moved a cutout's inset away from the minimap, the choice's padding doubled.
import * as village from '../../../src/game/village';
import { G } from '../../../src/state';
import { showDecision } from '../../../src/ui/hud';
import { makeItem } from '../../../src/loot/items';
import type { RarityId } from '../../../src/types';
import { boxOf as drawnBox, type Lab, type PagePoint } from './lab';
import { closeDecision, labelsOnOneLine, unfolded } from './uiDecision';

/** What a state found besides its boxes: lines for its report, and its problems. */
export interface TouchFound {
  lines: string[];
  problems: string[];
}

/** the most a top corner's control may stand in from its edge of the window (css px) */
const EDGE_PX = 24;
/** the most the pause button may stand from the minimap's side (css px) */
const BESIDE_PX = 24;
/** the touch HUD's controls round the screen's corners, which none may lie over another */
const CORNERS = ['#btn-pause', '#btn-full', '#btn-view', '#btn-scores', '#bottombar', '#minimap-wrap', '#touch-skills'];
/** a short screen's height (css px; the short-screen layout, src/ui/AGENTS.md) */
export const SHORT_SCREEN = 520;
/** the most of a short screen's height the choice after a wave may reach down */
const DECISION_SHARE = 0.3;
/** the least height of the choice's buttons (css px): a finger's */
const BUTTON_PX = 28;
/** where a finger taps the world to put the page in touch mode, as shares of the window (clear of every control), the
 *  first with nothing of the village's to use under it (`clearTap`) */
const TAPS_AT = [{ x: 0.5, y: 0.4 }, { x: 0.4, y: 0.3 }, { x: 0.6, y: 0.3 }, { x: 0.4, y: 0.6 }, { x: 0.6, y: 0.6 }];
/** frames run after the tap, for the touch controls to show */
const TOUCH_FRAMES = 2;
/** the run's bag as the choice shows it: a rare and a common, as on the owner's phone (their chips beside the risk) */
const BAG: RarityId[] = ['rare', 'common'];
/** what the canaries plant: the pause button a cutout's inset away from the minimap, the choice's padding doubled */
const CANARY_INSET_PX = 40;
const CANARY_PADDING = '40px 22px';
/** the problems each canary must raise */
export const TOUCH_CANARIES = {
  hudTouch: { name: 'from the minimap', what: 'the pause button moved away from the minimap' },
  decisionTouch: { name: 'reaches down', what: 'the choice padded twice over' },
};

/**
 * Where the world is tapped (css px): in the village the first of `TAPS_AT` the mouse finds nothing to use at. A tap on
 * an object uses it: by the campfire, where a game may open, it opened Play together over the lobby, over what the
 * state then did and over the states after it (`skillTipsTouch`, `buttonsTouch`: #1632).
 */
async function clearTap(lab: Lab): Promise<PagePoint> {
  const taps = TAPS_AT.map((at) => ({ x: innerWidth * at.x, y: innerHeight * at.y }));
  // (a tree that doesn't say what's pointed at, an A/B's older commit, is tapped as before)
  if (G.mode !== 'menu' || typeof village.objectPointedNow !== 'function') return taps[0];
  for (const tap of taps) {
    await lab.mouseTo(tap);
    if (!village.objectPointedNow()) return tap;
  }
  throw new Error('lab: ui: every place a finger would tap the world has something to use under it');
}

/** The page put in touch mode by a finger's tap on the world, as a player's first touch puts it (if it isn't). */
export async function touchMode(lab: Lab): Promise<void> {
  if (document.body.classList.contains('touch')) return;
  await lab.tap(await clearTap(lab));
  await lab.step(TOUCH_FRAMES);
}

/** where the mouse is moved to take the page out of touch mode (shares of the window): away from any tap there, so
 *  the game doesn't take it for a finger's echo (`pointerMode.ts`) */
const MOUSE_BACK = [{ x: 0.37, y: 0.41 }, { x: 0.39, y: 0.43 }];

/** The page out of touch mode, by the mouse moved as a player's hand goes back to it (if it's in it): a state that
 *  left it there had every desktop state after it judged as touch (`statusManyChat` read the touch row as a
 *  desktop's, the chat's button was its touch size). Throws where the page stays in it. */
export async function mouseBack(lab: Lab): Promise<void> {
  if (!document.body.classList.contains('touch')) return;
  for (const at of MOUSE_BACK) await lab.mouseTo({ x: innerWidth * at.x, y: innerHeight * at.y });
  await lab.step(TOUCH_FRAMES);
  if (document.body.classList.contains('touch'))
    throw new Error('lab: ui: the mouse moved left the page in touch mode');
}

/** `selector`'s element's box, or null when it shows nothing. */
export function boxOf(selector: string): DOMRect | null {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element?.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return null;
  // (where the engine draws it, for a page's element it draws in its place)
  const box = drawnBox(element);
  return box.width >= 1 && box.height >= 1 ? box : null;
}

/** The screen's safe-area insets as the page reads them (`env(safe-area-inset-*)`, css px). */
function safeArea(): { left: number; right: number } {
  const probe = document.createElement('div');
  probe.style.cssText = 'position: fixed; visibility: hidden; '
    + 'padding-left: env(safe-area-inset-left, 0px); padding-right: env(safe-area-inset-right, 0px)';
  document.body.append(probe);
  const style = getComputedStyle(probe);
  const insets = { left: parseFloat(style.paddingLeft), right: parseFloat(style.paddingRight) };
  probe.remove();
  return insets;
}

/** Whether boxes `a` and `b` overlap. */
function overlap(a: DOMRect, b: DOMRect): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

/** Each pair of the corners' controls shown where one lies over the other. */
function overlapping(): string[] {
  const shown = CORNERS.map((selector) => ({ selector, box: boxOf(selector) })).filter((part) => part.box);
  const pairs: string[] = [];
  for (let i = 0; i < shown.length; i++) {
    for (let j = i + 1; j < shown.length; j++) {
      if (overlap(shown[i].box!, shown[j].box!)) pairs.push(`${shown[i].selector} over ${shown[j].selector}`);
    }
  }
  return pairs;
}

/** The pause button beside the minimap, in the top right corner: its line added to `lines`, and its problems. */
function pauseBeside(lines: string[]): string[] {
  const pause = boxOf('#btn-pause');
  const minimap = boxOf('#minimap-wrap');
  if (!pause) return ['hudTouch: no pause button shown'];
  if (!minimap) return ['hudTouch: no minimap shown'];
  const gap = minimap.left - pause.right;
  lines.push(`  #btn-pause from the minimap: ${gap.toFixed(1)} px`);
  if (gap <= BESIDE_PX) return [];
  return [`hudTouch: the pause button stands ${gap.toFixed(1)} px from the minimap (${BESIDE_PX} at most)`];
}

/** The touch HUD's top corners against the window's edges: lines and problems. */
function cornersFound(): TouchFound {
  const insets = safeArea();
  const lines = [`  the safe area's insets: ${insets.left} px left, ${insets.right} px right`];
  const problems: string[] = [];
  if (!document.body.classList.contains('touch')) problems.push('hudTouch: the tap left the page out of touch mode');
  for (const selector of ['#btn-view', '#btn-scores', '#bottombar']) {
    const box = boxOf(selector);
    if (!box) continue;
    lines.push(`  ${selector} from the left edge: ${box.left.toFixed(1)} px`);
  }
  problems.push(...pauseBeside(lines));
  const map = boxOf('#minimap');
  if (map) {
    const gap = innerWidth - map.right;
    lines.push(`  #minimap from the right edge: ${gap.toFixed(1)} px`);
    if (gap > EDGE_PX) problems.push(`hudTouch: the minimap stands in from the right edge ${gap.toFixed(1)} px`);
  }
  for (const pair of overlapping()) problems.push(`hudTouch: ${pair}`);
  return { lines, problems };
}

/** The run's HUD in touch mode. */
export async function openHudTouch(lab: Lab): Promise<void> {
  await touchMode(lab);
}

/** The touch HUD's corners checked; with the canary, again with the pause button moved in, which must be found. */
export function hudTouchShown(canary: boolean): TouchFound {
  const found = cornersFound();
  if (!canary) return found;
  const pause = document.getElementById('btn-pause')!;
  pause.style.marginRight = `${CANARY_INSET_PX}px`;
  const planted = cornersFound();
  pause.style.marginRight = '';
  return { lines: found.lines, problems: [...found.problems, ...planted.problems] };
}

/** The choice after a wave in touch mode, the run's bag holding `BAG`, its details unfolded and its opening over. */
export async function openDecisionTouch(lab: Lab): Promise<void> {
  await touchMode(lab);
  if (G.run) G.run.bag = BAG.map((rarity) => makeItem({ slot: 'weapon', rarity }));
  showDecision();
  for (const animation of document.getElementById('decision')!.getAnimations({ subtree: true })) animation.finish();
  await unfolded(lab);
}

/** The choice put away again. */
export function closeDecisionTouch(): void {
  closeDecision();
  if (G.run) G.run.bag = [];
}

/** The choice's box against a short screen's top share, and its buttons' height: lines and problems. */
async function choiceFound(lab: Lab): Promise<TouchFound> {
  const box = boxOf('#decision');
  if (!box) return { lines: [], problems: ['decisionTouch: the choice after a wave isn\'t shown'] };
  const share = box.bottom / innerHeight;
  const size = `${box.width.toFixed(0)}x${box.height.toFixed(0)} px`;
  const lines = [`  the choice: ${size}, down to ${(share * 100).toFixed(1)}% of the window's height`];
  const problems: string[] = [];
  if (innerHeight <= SHORT_SCREEN && share > DECISION_SHARE) {
    problems.push(`decisionTouch: the choice reaches down ${(share * 100).toFixed(1)}% of a short screen `
      + `(${DECISION_SHARE * 100}% at most)`);
  }
  for (const button of document.querySelectorAll<HTMLElement>('#decision .dc-buttons .btn')) {
    const height = drawnBox(button).height;
    lines.push(`  ${button.textContent?.trim()}: ${height.toFixed(1)} px tall`);
    if (height < BUTTON_PX) {
      problems.push(`decisionTouch: a button ${height.toFixed(1)} px tall (${BUTTON_PX} at least)`);
    }
  }
  const labels = await labelsOnOneLine('decisionTouch', lab);
  lines.push(...labels.lines);
  problems.push(...labels.problems);
  if (box.right > innerWidth || box.left < 0) problems.push('decisionTouch: the choice reaches past the window');
  for (const selector of CORNERS) {
    const other = boxOf(selector);
    if (other && overlap(box, other)) problems.push(`decisionTouch: the choice lies over ${selector}`);
  }
  return { lines, problems };
}

/** The choice checked; with the canary, again padded twice over, which must be found. */
export async function decisionTouchShown(canary: boolean, lab: Lab): Promise<TouchFound> {
  const found = await choiceFound(lab);
  if (!canary || innerHeight > SHORT_SCREEN || !G.run) return found;
  const box = document.getElementById('decision')!;
  box.style.padding = CANARY_PADDING;
  // (the choice drawn by the engine follows its page's padding the next frame)
  await lab.step(2);
  const planted = await choiceFound(lab);
  box.style.padding = '';
  await lab.step(2);
  return { lines: found.lines, problems: [...found.problems, ...planted.problems] };
}
