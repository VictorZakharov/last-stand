// `lab ui`'s `decisionWaves` state (`../uiKit.ts` `Steps`): the choice after a wave at waves of every length, a
// boss's own wave among them (#1095: at wave 54 "Face wave 55 (Ossuary Twins)" widened Continue past the choice's
// frame, Bank pushed out of its other side). At each: both buttons wholly inside the choice, as wide, as tall and at
// the same height as each other, their words inside them and readable, and as tall at every wave as at the first.
// A picture at each. A canary: the choice made too narrow for its words to stay readable, which must be found.
import { G } from '../../../../src/state';
import { measure, type TextStyle } from '../../../../src/ui/overlay/paint';
import { uiScales } from '../../../../src/ui/scale';
import { showDecision } from '../../../../src/ui/hud';
import { closeDecision, LEAST_LABEL_SIZE, unfolded } from '../uiDecision';
import { caught } from '../uiKit';
import type { Found, Steps } from '../uiKit';
import type { Clip, Lab, Pictured } from '../lab';

/** A box on the screen (css px). */
type Box = { x: number; y: number; w: number; h: number };
interface DrawnButton { label: string; stake: string; box: Box | null; labelBox: Box | null; stakeBox: Box | null;
  labelSize?: number }
/** The choice drawn by the engine (src/ui/decisionPanel.ts). */
interface DecisionPanel { decisionShown(): { box: Box | null; inner: Box | null; buttons: DrawnButton[] } | null }
const PANEL = Object.values(import.meta.glob<DecisionPanel>('../../../../src/ui/decisionPanel.ts', { eager: true }))[0];

/** the waves broken before each choice: a number of each length, either side of a boss's wave (every 5th) */
const WAVES = [1, 9, 10, 99, 100, 999];
/** frames for the page's choice to reach the drawn one and be laid out again (a fitted label reads its last layout) */
const FOLLOW_FRAMES = 4;
/** the choice's width the canary sets (css px): its labels fitted far below readable */
const CANARY_WIDTH = '300px';
const CANARY = { name: 'too small to read', what: 'the choice too narrow for its words' };

/** A label's style as the choice draws it at `size` (`followButton` in src/ui/decisionPanel.ts). */
function labelStyle(size: number): TextStyle {
  return { face: 'display', size, color: '#fff', weight: 700, spacing: 1 };
}

/** A box's left edge and width, as a report's words (css px). */
function across1(box: Box): string {
  return `x ${Math.round(box.x)}, ${Math.round(box.w)} wide`;
}

/** Whether `inner` lies across `outer`'s width, to a pixel. */
function across(inner: Box, outer: Box): boolean {
  return inner.x >= outer.x - 1 && inner.x + inner.w <= outer.x + outer.w + 1;
}

/** Whether `inner` lies within `outer`, to a pixel. */
function within(inner: Box, outer: Box): boolean {
  return inner.x >= outer.x - 1 && inner.y >= outer.y - 1 && inner.x + inner.w <= outer.x + outer.w + 1
    && inner.y + inner.h <= outer.y + outer.h + 1;
}

/** The choice after wave `wave` shown and laid out. */
async function atWave(lab: Lab, wave: number): Promise<void> {
  if (G.run) G.run.wave = wave;
  showDecision();
  await lab.step(FOLLOW_FRAMES);
}

/** The drawn choice's buttons at this wave checked, as lines and problems; their height for the next wave's. */
function read(wave: number, heights: number[] | null, found: Found, tag = ''): number[] | null {
  const drawn = PANEL?.decisionShown();
  if (!drawn?.box) {
    found.problems.push(`decisionWaves: no choice drawn after wave ${wave}`);
    return heights;
  }
  const [bank, cont] = drawn.buttons;
  const name = `after wave ${wave}${tag}`;
  found.lines.push(
    `  ${name}: "${bank.label}" | "${cont.label}" (${cont.stake}), sizes ${bank.labelSize ?? 15}` +
      ` / ${cont.labelSize ?? 15} px`
  );
  found.lines.push(
    `    the choice ${across1(drawn.box)}, its room ${drawn.inner ? across1(drawn.inner) : 'none'}, the buttons ` +
      `${bank.box ? across1(bank.box) : 'none'} and ${cont.box ? across1(cont.box) : 'none'}`
  );
  const room = drawn.inner ?? drawn.box;
  for (const b of drawn.buttons) {
    if (!b.box) continue;
    if (!within(b.box, drawn.box) || !across(b.box, room)) {
      found.problems.push(`decisionWaves ${name}: "${b.label}" reaches past the choice`);
    }
    // (its words as wide as they're drawn, against its box less its padding: a label too long for its button is
    // cut off by the box, its own panel no wider than the button)
    const words = measure(b.label, labelStyle(b.labelSize ?? 15)).w * uiScales.hud;
    if (words > b.box.w - 2 * 18 * uiScales.hud + 1) {
      found.problems.push(`decisionWaves ${name}: "${b.label}"'s words run past it (${Math.round(words)} px in `
        + `${Math.round(b.box.w)})`);
    }
    for (const part of [b.labelBox, b.stakeBox]) {
      if (part && !within(part, b.box)) found.problems.push(`decisionWaves ${name}: "${b.label}"'s words run past it`);
    }
    if ((b.labelSize ?? 15) < LEAST_LABEL_SIZE) {
      found.problems.push(`decisionWaves ${name}: "${b.label}" is too small to read (${b.labelSize} px)`);
    }
  }
  if (!bank.box || !cont.box) return heights;
  if (Math.abs(bank.box.w - cont.box.w) > 1) {
    found.problems.push(
      `decisionWaves ${name}: the buttons aren't as wide (${Math.round(bank.box.w)} and ${Math.round(cont.box.w)} px)`
    );
  }
  if (Math.abs(bank.box.y - cont.box.y) > 1 || Math.abs(bank.box.h - cont.box.h) > 1) {
    found.problems.push(`decisionWaves ${name}: the buttons don't line up (top ${bank.box.y} and ${cont.box.y}, `
      + `${bank.box.h} and ${cont.box.h} px tall)`);
  }
  const now = [bank.box.h, cont.box.h, drawn.box.h];
  if (heights && now.some((h, i) => Math.abs(h - heights[i]) > 1)) {
    found.problems.push(
      `decisionWaves ${name}: the choice's height moved (${heights.join(', ')} to ${now.join(', ')})`
    );
  }
  return heights ?? now;
}

/** Each wave's choice checked; with the canary, the last again with the choice made narrow. */
async function check(canary: boolean, lab: Lab): Promise<Found> {
  const found: Found = { lines: [], problems: [] };
  let heights: number[] | null = null;
  for (const wave of WAVES) {
    await atWave(lab, wave);
    if (wave === WAVES[0]) await unfolded(lab);
    heights = read(wave, heights, found);
  }
  if (canary) {
    const box = document.getElementById('decision')!;
    box.style.width = CANARY_WIDTH;
    await lab.step(FOLLOW_FRAMES);
    read(WAVES[WAVES.length - 1], null, found, ' (canary)');
    box.style.width = '';
    await lab.step(FOLLOW_FRAMES);
  }
  return found;
}

/** A picture of the choice at each wave, clipped round it. */
async function pictures(lab: Lab): Promise<Pictured[]> {
  const shots: Pictured[] = [];
  for (const wave of WAVES) {
    await atWave(lab, wave);
    const box = PANEL?.decisionShown()?.box;
    const pad = 16;
    const clip: Clip | undefined = box ? { x: Math.max(0, box.x - pad), y: Math.max(0, box.y - pad),
      width: Math.min(innerWidth, box.w + pad * 2), height: Math.min(innerHeight, box.h + pad * 2) } : undefined;
    shots.push(await lab.screen(`decision-wave-${wave}`, [`after wave ${wave}`], clip));
  }
  return shots;
}

const STATE: Steps = {
  order: 383,
  inRun: true,
  open: async (lab: Lab) => {
    showDecision();
    await unfolded(lab);
  },
  close: closeDecision,
  check,
  pictures,
  canary: caught(CANARY),
};
export default STATE;
