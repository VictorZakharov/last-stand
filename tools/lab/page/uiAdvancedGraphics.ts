// Advanced graphics, through the pause menu's real choices and a change of preset.
import { readCookie, removeCookie, writeCookie } from '../../../src/core/cookies';
import { lampShadowsAllowed } from '../../../src/core/lamps';
import { advancedSetting, qualityLevel, qualitySetting } from '../../../src/core/quality';
import * as renderer from '../../../src/core/renderer';
import * as particlesModule from '../../../src/fx/particles';
import { isTouch } from '../../../src/ui/touch';
import { boxOf, elementUnder, revealOf, type Lab, type Pictured } from './lab';
import { openPause } from './uiPause';
import type { Found } from './uiKit';

// (an A/B copies this page's code into main's tree, which has no `smokeEnabled`: read it off the namespace, and the
// other side runs without the smoke control, saying so, as `shakeNow` does below)
const { burst, particles } = particlesModule;
const smokeEnabledHere = (particlesModule as unknown as { smokeEnabled?: () => boolean }).smokeEnabled;

const COOKIE = 'last-stand-advanced';
const SHAKE_COOKIE = 'last-stand-screen-shake';
const CHOICES = {
  bloomShare: 0,
  grassSpread: 2,
  floorPlants: false,
  simpleTrees: false,
  particles: 0.5,
  smoke: false,
  lampShadows: false,
} as const;
type Key = keyof typeof CHOICES;
const KEYS = Object.keys(CHOICES) as Key[];

/** The keys this tree's page has a control for: the A/B's other side lacks the new ones, and says so. */
const keysHere = (): Key[] => KEYS.filter((key) => !!document.querySelector(`#opt-adv-${key}`));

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
/** The Advanced graphics at Very low with every row on Auto: Smoke reads on there, as at every level. */
export async function pictureVeryLowSmoke(lab: Lab): Promise<Pictured[]> {
  const previousQuality = qualitySetting();
  openPause('performance', false);
  await press(lab, target('#opt-quality button[data-q="verylow"]'));
  openPause('settings', false);
  const smoke = smokeEnabledHere ? smokeEnabledHere() : undefined;
  const shot = await lab.screen('very low smoke on', [`Very low, Smoke on Auto (smoke ${smoke ? 'on' : 'off'})`]);
  openPause('performance', false);
  target(`#opt-quality button[data-q="${previousQuality}"]`).click();
  openPause('settings', false);
  return smoke === false ? [] : [shot];
}

/** the rows whose buttons are Auto, On and Off, as Smoke's: each button stands in the same column as theirs */
const ON_OFF_ROWS = ['bloomShare', 'floorPlants', 'lampShadows'] as const;
/** how far apart a column's buttons may stand, css px (a pixel's rounding either side) */
const COLUMN_SLACK = 1.5;

/** Smoke as the level leaves it: Auto, On and Off like every row, Auto lit, smoke spawning, its buttons in line. */
function checkSmokeOnByDefault(lines: string[], problems: string[]): void {
  const smoke = smokeEnabledHere?.() ?? false;
  const lit = document.querySelector<HTMLElement>('#opt-adv-smoke button.active');
  const labels = [...document.querySelectorAll<HTMLElement>('#opt-adv-smoke button')].map((b) => b.textContent);
  const litLabel = lit?.textContent ?? 'nothing';
  lines.push(`  Very low by default: smoke ${smoke ? 'on' : 'off'}, ${litLabel} lit of ${labels.join('/')}`);
  if (!smoke) problems.push('Smoke was off at Very low by default: it is on at every level');
  if (labels.join('/') !== 'Auto/On/Off') problems.push(`Smoke's buttons are ${labels.join('/')}, not Auto/On/Off`);
  if (lit?.textContent !== 'Auto') problems.push(`Smoke lit ${litLabel} at Very low by default, not Auto`);
  const off = smokeColumnsOff();
  const said = Number.isFinite(off) ? `${off.toFixed(1)} px off their columns at most` : 'not as many buttons';
  lines.push(`  Smoke's buttons against ${ON_OFF_ROWS.join(', ')}: ${said}`);
  if (off > COLUMN_SLACK) problems.push(`Smoke's buttons stand out of line with the rows round it (${said})`);
}

/** How far Smoke's buttons stand from the same buttons of the other Auto/On/Off rows, at most (left and right edges). */
function smokeColumnsOff(): number {
  const edges = (key: string): number[] => [...document.querySelectorAll<HTMLElement>(`#opt-adv-${key} button`)]
    .flatMap((button) => {
      const box = boxOf(button);
      return [box.x, box.x + box.width];
    });
  const smoke = edges('smoke');
  let most = 0;
  for (const key of ON_OFF_ROWS) {
    const row = edges(key);
    if (row.length !== smoke.length) return Infinity;
    row.forEach((edge, at) => { most = Math.max(most, Math.abs(edge - smoke[at])); });
  }
  return most;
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
  return `bloom ${renderer.bloomDrawn() ? 'on' : 'off'}, lamp shadows ${lampShadowsAllowed() ? 'on' : 'off'}, ${spawned}/8 particles${smokeEnabledHere ? `, smoke ${smokeEnabledHere() ? 'on' : 'off'}` : ''}`;
}

/** Check each choice in the UI and cookie, then verify live overrides outlast a preset change and Auto clears them. */
export async function checkAdvancedGraphics(lab: Lab, canary: boolean): Promise<Found> {
  const lines: string[] = [];
  const problems: string[] = [];
  const previousQuality = qualitySetting();
  const previousCookie = readCookie(COOKIE);
  const keys = keysHere();
  for (const key of KEYS) if (!keys.includes(key)) lines.push(`  ${key}: not in this tree`);
  const previousChoices = new Map(keys.map((key) => [key, advancedSetting(key)]));
  const checkOutputs = (phase: string, expected: string): void => {
    const actual = outputs(lab);
    lines.push(`  ${phase}: ${actual}`);
    if (actual !== expected) problems.push(`${phase}: expected ${expected}, got ${actual}`);
  };
  const choosePreset = async (level: 'high' | 'medium' | 'verylow'): Promise<void> => {
    openPause('performance', false);
    await press(lab, target(`#opt-quality button[data-q="${level}"]`));
    if (qualityLevel() !== level) problems.push(`the ${level} preset did not take effect`);
    openPause('settings', false);
  };
  try {
    await choosePreset('high');
    for (const key of keys) {
      await press(lab, target(`#opt-adv-${key} button[data-v="${CHOICES[key]}"]`));
    }
    if (canary) {
      target('#opt-adv-bloomShare button[data-v="0"]').classList.remove('active');
      target('#opt-adv-bloomShare button[data-v="1"]').classList.add('active');
    }
    const kept = JSON.parse(readCookie(COOKIE) ?? '{}') as Record<string, unknown>;
    for (const key of keys) {
      if (!selectionOk(key, String(CHOICES[key]))) problems.push(`${key} selection did not show the clicked choice`);
      if (kept[key] !== CHOICES[key]) problems.push(`${key} did not save the clicked value and type`);
    }
    const overridden = `bloom off, lamp shadows off, 4/8 particles${smokeEnabledHere ? ', smoke off' : ''}`;
    checkOutputs('High overridden', overridden);
    await choosePreset('medium');
    checkOutputs('Medium overridden', overridden);

    for (const key of keys) {
      await press(lab, target(`#opt-adv-${key} button[data-v=""]`));
      if (!selectionOk(key, '')) problems.push(`${key} did not select Auto`);
    }
    const cleared = JSON.parse(readCookie(COOKIE) ?? '{}') as Record<string, unknown>;
    for (const key of keys) {
      if (key in cleared) problems.push(`${key} remained in the cookie after Auto`);
    }
    checkOutputs('Medium restored by Auto', `bloom on, lamp shadows on, 8/8 particles${smokeEnabledHere ? ', smoke on' : ''}`);
    // (Smoke is on at every level: at Very low its Auto is lit and it spawns, only Off turns it off)
    await choosePreset('verylow');
    if (smokeEnabledHere) checkSmokeOnByDefault(lines, problems);
    await checkShake(lab, lines, problems);
    lines.push(`  ${keys.length} controls checked for selected buttons and typed cookie values`);
  } finally {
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
