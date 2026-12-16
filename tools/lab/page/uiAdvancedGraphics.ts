// Advanced graphics, through the pause menu's real choices and a change of preset.
import { readCookie, removeCookie, writeCookie } from '../../../src/core/cookies';
import { RUST } from '../../../src/engine';
import { lampShadowsAllowed } from '../../../src/core/lamps';
import { advancedSetting, qualityLevel, qualitySetting } from '../../../src/core/quality';
import * as renderer from '../../../src/core/renderer';
import { burst, particles } from '../../../src/fx/particles';
import { isTouch } from '../../../src/ui/touch';
import { boxOf, elementUnder, revealOf, type Lab, type Pictured } from './lab';
import { airCellsTold } from './airSwitch';
import { openPause } from './uiPause';
import type { Found } from './uiKit';

const COOKIE = 'last-stand-advanced';
const GRAIN_COOKIE = 'last-stand-film-grain';
const SHAKE_COOKIE = 'last-stand-screen-shake';
const CHOICES = {
  bloomShare: 0,
  grassSpread: 2,
  floorPlants: false,
  simpleTrees: false,
  particles: 0.5,
  lampShadows: false,
  airCells: 0,
} as const;
type Key = keyof typeof CHOICES;
const KEYS = Object.keys(CHOICES) as Key[];

/** The selected-button regression the lab must detect independently of the saved setting. */
export const ADVANCED_CANARY = { name: 'bloomShare selection', what: 'a wrong selected Bloom button' };

/** Resolve UI targets strictly so missing controls cannot pass as untested. */
function target(selector: string): HTMLElement {
  const node = document.querySelector<HTMLElement>(selector);
  if (!node) throw new Error(`lab: missing Advanced graphics control ${selector}`);
  return node;
}

/** frames for the UI kit to draw a control scrolled into view */
const REVEAL_FRAMES = 2;

/** Press the displayed control with the current input method and its real browser hit target. */
async function press(lab: Lab, node: HTMLElement): Promise<void> {
  if (!isTouch()) {
    await lab.clickOn(node);
    return;
  }
  // (laid out by the UI kit first, as the menu may have opened this frame: a box not yet laid out has nothing to
  // scroll to; then drawn scrolled in its next frames)
  await lab.step(REVEAL_FRAMES);
  revealOf(node);
  await lab.step(REVEAL_FRAMES);
  const box = boxOf(node);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  if (!node.contains(elementUnder(x, y))) {
    throw new Error(`lab: Advanced graphics control ${node.textContent} cannot be tapped`);
  }
  await lab.tap({ x, y });
}

/** Open the native disclosure so the UI lab can picture the controls before changing them. */
export async function openAdvancedGraphics(lab: Lab): Promise<void> {
  openPause('settings', false);
  await press(lab, target('.opt-advanced summary'));
  if (!target('.opt-advanced').hasAttribute('open')) throw new Error('lab: Advanced graphics did not expand');
}

/** Close the disclosure so it does not affect other pause-menu states. */
export function closeAdvancedGraphics(): void {
  target('.opt-advanced').removeAttribute('open');
}

/** Read the active choice from the rendered control, including the empty value for Auto. */
function selectionOk(key: Key, value: string): boolean {
  const selected = document.querySelectorAll<HTMLButtonElement>(`#opt-adv-${key} .active`);
  return selected.length === 1 && selected[0].dataset.v === value;
}

/** Read the pressed Screen shake button (`on`/`off`), one exactly. */
function shakeSelection(): string | null {
  const selected = document.querySelectorAll<HTMLButtonElement>(`#opt-shake .active`);
  return selected.length === 1 ? selected[0].dataset.g ?? null : null;
}

/** Screen shake's control pressed to `on`, false where this tree has no such control (the A/B's other side). */
export async function setShakeShown(lab: Lab, on: boolean): Promise<boolean> {
  const button = document.querySelector<HTMLElement>(`#opt-shake button[data-g="${on ? 'on' : 'off'}"]`);
  if (!button) return false;
  await press(lab, button);
  return true;
}

/** Screen shake's Off and On pressed through its control: the lit button, the kept cookie, and what `addShake`
 *  does to the camera's shake meanwhile. Skipped where this tree has no such control (the A/B's other side has
 *  neither it nor the reading: `shakeNow` is read off the renderer's namespace, undefined there). */
async function checkShake(lab: Lab, lines: string[], problems: string[]): Promise<void> {
  if (!document.querySelector('#opt-shake')) {
    lines.push('  shake: not in this tree');
    return;
  }
  // (`shakeNow` is this tree's alone: read off the namespace, where the other side has none)
  const shakeNow = (renderer as unknown as { shakeNow?: () => number }).shakeNow;
  if (!shakeNow) {
    lines.push('  shake: its control without its reading');
    problems.push('shake: its control without its reading');
    return;
  }
  const previousSelection = shakeSelection();
  const previousCookie = readCookie(SHAKE_COOKIE);
  try {
    await setShakeShown(lab, false);
    if (shakeSelection() !== 'off') problems.push('shake Off did not show as selected');
    if (readCookie(SHAKE_COOKIE) !== 'off') problems.push('shake Off did not save to its cookie');
    const held = shakeNow();
    renderer.addShake(0.5);
    lines.push(`  shake off: an addShake held the camera's shake at ${held}`);
    if (shakeNow() !== held) problems.push('shake Off still shook the camera');
    await setShakeShown(lab, true);
    if (shakeSelection() !== 'on') problems.push('shake On did not show as selected');
    if (readCookie(SHAKE_COOKIE) !== 'on') problems.push('shake On did not save to its cookie');
    const before = shakeNow();
    renderer.addShake(0.5);
    const after = shakeNow();
    lines.push(`  shake on: an addShake moved the camera's shake from ${before} to ${after}`);
    if (after !== Math.min(1.2, before + 0.5)) problems.push('shake On shook the camera by the wrong amount');
  } finally {
    if (previousSelection === 'on' || previousSelection === 'off') await setShakeShown(lab, previousSelection === 'on');
    if (previousCookie === null) removeCookie(SHAKE_COOKIE);
    else writeCookie(SHAKE_COOKIE, previousCookie);
  }
}

/** Screen shake's Off pictured over the open Advanced graphics, left On as it was. */
export async function pictureShakeOff(lab: Lab): Promise<Pictured[]> {
  if (!(await setShakeShown(lab, false))) return [];
  const shot = await lab.screen('shake off', ['Screen shake Off: blows and skills no longer shake the camera']);
  await setShakeShown(lab, true);
  removeCookie(SHAKE_COOKIE);
  return [shot];
}
/** Read the outputs affected by Bloom, Lamp shadows and Particles on the live game. */
function outputs(lab: Lab): string {
  const previous = particles.glow.stagedCount;
  let spawned: number;
  try {
    burst(lab.player.pos, { count: 8 });
    spawned = particles.glow.stagedCount - previous;
  } finally {
    // (the burst's staged spawns dropped before the engine is sent them)
    particles.glow.stagedCount = previous;
  }
  const lamps = lampShadowsAllowed() ? 'on' : 'off';
  const air = airCellsTold() > 0 ? 'on' : 'off';
  return `bloom ${renderer.bloomDrawn() ? 'on' : 'off'}, lamp shadows ${lamps}, air ${air}, ${spawned}/8 particles`;
}

/** Check each choice in the UI and cookie, then verify live overrides outlast a preset change and Auto clears them. */
export async function checkAdvancedGraphics(lab: Lab, canary: boolean): Promise<Found> {
  const lines: string[] = [];
  const problems: string[] = [];
  const previousQuality = qualitySetting();
  const grainCookie = readCookie(GRAIN_COOKIE);
  const grainWas = target('#opt-grain .active').dataset.g;
  const checkGrain = async (on: boolean, click = true): Promise<void> => {
    const choice = on ? 'on' : 'off';
    const button = target('#opt-grain button[data-g="' + choice + '"]');
    if (click) await press(lab, button);
    await lab.step(2);
    const selected = document.querySelectorAll('#opt-grain .active');
    if (selected.length !== 1 || selected[0] !== button) problems.push('Film grain selection mismatch');
    if (readCookie(GRAIN_COOKIE) !== choice) problems.push('Film grain did not persist ' + choice);
    if (RUST.bridge?.levels.grainOn !== on) problems.push('The paused scene did not receive grain ' + choice);
    lines.push('  film grain ' + choice + ' at ' + qualityLevel() + (click ? ' after click' : ' after preset change'));
  };
  const previousCookie = readCookie(COOKIE);
  const previousChoices = new Map(KEYS.map((key) => [key, advancedSetting(key)]));
  const checkOutputs = async (phase: string, expected: string): Promise<void> => {
    // (a frame drawn first: the air's cells reach the engine, and `airCellsTold`, as a frame is drawn, and read
    // at once the air was the choice before's)
    await lab.step(1);
    const actual = outputs(lab);
    lines.push(`  ${phase}: ${actual}`);
    if (actual !== expected) problems.push(`${phase}: expected ${expected}, got ${actual}`);
  };
  const choosePreset = async (level: 'high' | 'medium'): Promise<void> => {
    openPause('performance', false);
    await press(lab, target(`#opt-quality button[data-q="${level}"]`));
    if (qualityLevel() !== level) problems.push(`the ${level} preset did not take effect`);
    openPause('settings', false);
  };
  try {
    await choosePreset('high');
    if (grainCookie === null && grainWas !== 'off') problems.push('Film grain defaulted to On');
    await checkGrain(true);
    for (const key of KEYS) {
      await press(lab, target(`#opt-adv-${key} button[data-v="${CHOICES[key]}"]`));
    }
    if (canary) {
      target('#opt-adv-bloomShare button[data-v="0"]').classList.remove('active');
      target('#opt-adv-bloomShare button[data-v="1"]').classList.add('active');
    }
    const kept = JSON.parse(readCookie(COOKIE) ?? '{}') as Record<string, unknown>;
    for (const key of KEYS) {
      if (!selectionOk(key, String(CHOICES[key]))) problems.push(`${key} selection did not show the clicked choice`);
      if (kept[key] !== CHOICES[key]) problems.push(`${key} did not save the clicked value and type`);
    }
    await checkOutputs('High overridden', 'bloom off, lamp shadows off, air off, 4/8 particles');
    await choosePreset('medium');
    await checkGrain(true, false);
    await checkGrain(false);
    await checkOutputs('Medium overridden', 'bloom off, lamp shadows off, air off, 4/8 particles');

    for (const key of KEYS) {
      await press(lab, target(`#opt-adv-${key} button[data-v=""]`));
      if (!selectionOk(key, '')) problems.push(`${key} did not select Auto`);
    }
    const cleared = JSON.parse(readCookie(COOKIE) ?? '{}') as Record<string, unknown>;
    for (const key of KEYS) {
      if (key in cleared) problems.push(`${key} remained in the cookie after Auto`);
    }
    await checkOutputs('Medium restored by Auto', 'bloom on, lamp shadows on, air on, 8/8 particles');
    await checkShake(lab, lines, problems);
    lines.push(`  ${KEYS.length} controls checked for selected buttons and typed cookie values`);
  } finally {
    target('#opt-grain button[data-g="' + grainWas + '"]').click();
    if (grainCookie === null) removeCookie(GRAIN_COOKIE);
    else writeCookie(GRAIN_COOKIE, grainCookie);
    // Use the original controls to restore their labels as well as the runtime settings.
    for (const [key, value] of previousChoices) {
      target(`#opt-adv-${key} button[data-v="${value ?? ''}"]`).click();
    }
    if (previousCookie === null) removeCookie(COOKIE);
    else writeCookie(COOKIE, previousCookie);
    target(`#opt-quality button[data-q="${previousQuality}"]`).click();
  }
  return { lines, problems };
}
