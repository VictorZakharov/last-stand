// tools/lab ui `villageHud` and `villageHudTouch`: the village's minimap and the training's tracker under it, the hero
// in the training yard, where the touch skills show too: each within the window, the tracker under the minimap on the
// right, none over another of the corner's controls; on touch the skills hidden with him on the square first (they
// showed there and did nothing, from play). Its canary makes the tracker as tall as the window: the engine draws it,
// following the page's `#training` a frame later (`trainingPanel.ts`), so it's read after the frames that take the
// plant up. Read at once, the drawn tracker was still its own height and the canary went unseen at every screen.
// The village's name is put back up as they're read: gone 2 s after it comes, whether it was read at all was luck.
import { Vec3 } from './sceneApi.ts';
import { yardToWorld } from '../../../src/data/village';
import { restartTraining, skipTraining } from '../../../src/game/training';
import { inYard } from '../../../src/game/village';
import { updateCrestBlow } from '../../../src/ui/crestBlow';
import { groundHeight } from '../../../src/world/ground';
import { boxOf as drawnBox, type Lab, type Pictured } from './lab';
import type { TouchFound } from './uiTouch';

/** the canary's problem, and what it plants */
export const VILLAGE_HUD_CANARY = { name: 'reaches past the window', what: 'the tracker as tall as the window' };
/** the parts that must lie clear of each other, those a screen shows */
const CREST = '.menu-crest .logo';
const PARTS = [CREST, '#minimap', '#training', '#touch-village', '#touch-skills', '#bottombar'];
/** where a finger taps the world to put the page in touch mode, as shares of the window (clear of every control) */
const TAP_AT = { x: 0.4, y: 0.45 };
/** a short screen's height (css px; the short-screen layout, src/ui/AGENTS.md) */
const SHORT_SCREEN = 520;
/** frames for the village's parts and the touch controls to show */
const SHOW_FRAMES = 15;
/** where the hero stands off the yard, by the fountain (the world's metres) */
const ON_THE_SQUARE = { x: 0, z: 4 };

/** whether the touch skills showed with the hero on the square (null: not touch) */
let skillsOffTheYard: boolean | null = null;

/** what counts as shown: `visibility: hidden` too (the touch skills off the yard), which `checkVisibility` lets by */
const SHOWN = { visibilityProperty: true, opacityProperty: true };

/** `selector`'s box, or null when it shows nothing. */
function boxOf(selector: string): DOMRect | null {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element?.checkVisibility(SHOWN)) return null;
  const box = drawnBox(element);
  return box.width >= 1 && box.height >= 1 ? box : null;
}

/** What each of the skills' buttons and the village's buttons covers: the parts' own children, as `#touch-skills` and
 *  `#touch-village` are wider than what they show. */
function boxesOf(selector: string): DOMRect[] {
  const whole = boxOf(selector);
  if (!whole) return [];
  if (selector !== '#touch-skills' && selector !== '#touch-village') return [whole];
  const element = document.querySelector<HTMLElement>(selector)!;
  return [...element.children]
    .filter((child) => (child as HTMLElement).checkVisibility(SHOWN))
    .map((child) => child.getBoundingClientRect())
    .filter((box) => box.width >= 1);
}

/** Whether boxes `a` and `b` overlap. */
function overlap(a: DOMRect, b: DOMRect): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

/** The tracker begun afresh and the hero in the yard, with `touch` the page in touch mode. */
export async function openVillageHud(lab: Lab, touch: boolean): Promise<void> {
  restartTraining();
  if (touch && !document.body.classList.contains('touch')) {
    await lab.tap({ x: innerWidth * TAP_AT.x, y: innerHeight * TAP_AT.y });
  }
  lab.player.walkTo = null;
  skillsOffTheYard = null;
  if (touch) {
    await standAt(lab, ON_THE_SQUARE.x, ON_THE_SQUARE.z);
    skillsOffTheYard = boxesOf('#touch-skills').length > 0;
  }
  const [x, z] = yardToWorld(0, 0);
  await standAt(lab, x, z);
}

/** The hero stood on the square, off the yard: the village as a player first walks it, no bottom bar shown. */
export async function standOnTheSquare(lab: Lab): Promise<void> {
  lab.player.walkTo = null;
  await standAt(lab, ON_THE_SQUARE.x, ON_THE_SQUARE.z);
}

/** The hero stood at a point of the ground and the frames for the HUD to follow him run. */
async function standAt(lab: Lab, x: number, z: number): Promise<void> {
  lab.player.place(new Vec3(x, groundHeight(x, z), z), 0);
  await lab.step(SHOW_FRAMES);
}

/** The training put away for the states after. */
export function closeVillageHud(): void {
  skipTraining();
}

/** The parts' boxes against the window and each other. */
function partsFound(): TouchFound {
  const lines: string[] = [];
  const problems: string[] = [];
  const shown = PARTS.filter((selector) => boxOf(selector));
  for (const selector of shown) {
    const box = boxOf(selector)!;
    const size = `${box.width.toFixed(0)}x${box.height.toFixed(0)}`;
    lines.push(`  ${selector}: ${size} px at ${box.left.toFixed(0)}, ${box.top.toFixed(0)}`);
    if (selector === CREST && Math.abs(box.left + box.width / 2 - innerWidth / 2) > 1) {
      problems.push('villageHud: the crest is off centre');
    }
    if (box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight) {
      problems.push(`villageHud: ${selector} reaches past the window`);
    }
  }
  if (!shown.includes('#minimap')) problems.push('villageHud: no minimap shown');
  if (!shown.includes('#training')) problems.push('villageHud: no tracker shown');
  for (const [i, first] of shown.entries()) {
    for (const second of shown.slice(i + 1)) {
      const met = boxesOf(first).some((a) => boxesOf(second).some((b) => overlap(a, b)));
      if (met) problems.push(`villageHud: ${first} lies over ${second}`);
    }
  }
  const map = boxOf('#minimap');
  const tracker = boxOf('#training');
  // (a short screen has no room under it above the skill buttons: beside it there, on the right all the same)
  const placed = innerHeight <= SHORT_SCREEN ? tracker && map && tracker.right <= map.left : tracker && map
    && tracker.top >= map.bottom;
  if (map && tracker && !placed) problems.push('villageHud: the tracker is not under the minimap');
  if (skillsOffTheYard !== null) {
    if (inYard(ON_THE_SQUARE.x, ON_THE_SQUARE.z)) throw new Error('lab: the square\'s spot lies in the yard');
    lines.push(`  the touch skills on the square: ${skillsOffTheYard ? 'shown' : 'hidden'}`);
    if (skillsOffTheYard) problems.push('villageHud: the touch skills show off the yard, where he can\'t cast');
    if (!shown.includes('#touch-skills')) problems.push('villageHud: no touch skills in the yard');
  }
  return { lines, problems };
}

/** frames for the drawn tracker to follow a height given the page's */
const FOLLOWED = 3;
/** the village's name as pictured, for `villageNamePicture` */
let named: Pictured[] = [];

/** The village's name put back up, as it stands for 2 s once the village shows. Its fade in runs on the browser's
 *  time, which the lab's frames outrun: brought to its end first, or the name is laid out and not seen. */
async function nameUp(lab: Lab): Promise<void> {
  updateCrestBlow(0, false);
  const art = document.querySelector<HTMLElement>(`${CREST} .logo-art`)!;
  for (const fade of art.getAnimations()) fade.finish();
  await lab.step(SHOW_FRAMES);
  const opacity = Number(getComputedStyle(art).opacity);
  if (opacity < 1) throw new Error(`lab: villageHud: the village's name is up at ${opacity} of its opacity`);
}

/** The village with its name still up and the training's list beside it, from the square, as a first visit begins. */
export const villageNamePicture = async (): Promise<Pictured[]> => named;

/** ... pictured, and him back in the yard. The name's picture loads on the browser's time (`lab.screen` waits). */
async function nameSeen(lab: Lab): Promise<void> {
  const { x, z } = lab.player.pos;
  await standOnTheSquare(lab);
  await nameUp(lab);
  named = [await lab.screen('the-village-its-name-up', ['the village, its name still up'])];
  await standAt(lab, x, z);
}

/** The parts checked; with the canary, again the tracker as tall as the window, which must be found. */
export async function villageHudShown(canary: boolean, lab: Lab): Promise<TouchFound> {
  await nameSeen(lab);
  await nameUp(lab);
  const found = partsFound();
  if (!found.lines.some((line) => line.includes(CREST))) found.problems.push('villageHud: no village name shown');
  if (!canary) return found;
  const tracker = document.querySelector<HTMLElement>('#training')!;
  tracker.style.height = `${innerHeight * 2}px`;
  await lab.step(FOLLOWED);
  const planted = partsFound();
  tracker.style.height = '';
  await lab.step(FOLLOWED);
  return { lines: found.lines, problems: [...found.problems, ...planted.problems] };
}
