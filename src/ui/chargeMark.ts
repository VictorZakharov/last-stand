// How far a held skill is charged, shown where the player aims (#402; from play: "when charging a skill, lets
// display a filling cursor in top down, from bottom to top... filled = charge (for all charged skills including
// ranger), in 1st and 3rd person it should display a circle around the aim, clockwise charge, full = charged").
// A drawn skill's (`SkillDef.draw`: the lightning staff's charge, the bow's draws).
// - Top-down: the game's cursor drawn by the page in place of the browser's (which the page can't draw over), dim,
//   its lit art filling it from the bottom up; where the browser's was and as large (from play: drawn half as
//   large again, and its place scaled with it, "the cursor teleports to another location", "it also changes size").
// - The close views: a ring round the crosshair, drawn clockwise from the top.
// - A weapon's strike held ready (`Brace`), in every view: a ring round the aim (the cursor from above) filling from
//   the side the blow comes from, an arrowhead there (`strikeMark.ts`).
// Each moved by transforms alone, its parts painted once (ui/styles/AGENTS.md), written only while a charge is held; nothing of it on touch in the top-down view,
// which has no cursor.
import { G } from '../state';
import { input } from '../core/input';
import { cameraYaw, viewMode } from '../core/renderer';
import { onScreen } from '../core/screenWays';
import { cachedId } from './domCache';
import type { Strike } from '../combat/heldStrikes';

/** a charge is shown once held this long (s): a tap's swapped no cursor and drew no ring for a frame or two */
const SHOWN_AFTER = 0.12;

const cursor = (): HTMLElement => cachedId('charge-cursor')!;
const ring = (): HTMLElement => cachedId('charge-ring')!;
/** the cursor's box and the lit art in it; the ring's two halves */
let box: HTMLElement | null = null, art: HTMLElement | null = null;
let right: HTMLElement | null = null, left: HTMLElement | null = null;
let shown: 'cursor' | 'ring' | null = null;
/** the ring's charge now, 0 to 1: the engine draws the ring (`aimMarks.ts`) */
export const chargeRing = { share: 0 };
/** the strike held ready, how strong it has grown (0 to 1) and where its mark stands (css px; null: the screen's middle) */
export const heldStrike: { strike: Strike | null; share: number; /** how far on into a Power Strike (0 to 1: it is one) */ peak: number; at: { x: number; y: number } | null;
  /** from above, the side of the mark the blow comes from (rad, clockwise from the right); else by the strike's kind */
  from?: number } = { strike: null, share: 0, peak: 0, at: null };
/** how far round from his line to the cursor each strike goes (rad, to his left) */
const GOES: Record<Strike, number> = { poke: 0, under: 0, right: Math.PI / 2, left: -Math.PI / 2, overhead: Math.PI };

/** The mark from above: at the cursor, the blow going the way of the drag. */
function markClicked(strike: Strike, share: number): void {
  const { pos, casting, aim } = G.player;
  if (!casting?.clicked) { Object.assign(heldStrike, { strike, share, at: input.mouse, from: undefined }); return; }
  const way = Math.atan2(aim.x - pos.x, aim.z - pos.z) + GOES[strike];
  const { x, y } = onScreen(Math.sin(way), Math.cos(way), cameraYaw());
  Object.assign(heldStrike, { strike, share, at: input.mouse, from: Math.atan2(-y, -x) });
}

/** The mark shown as `want` (none: put away). */
function show(want: typeof shown): void {
  if (want === shown) return;
  shown = want;
  cursor().classList.toggle('hidden', want !== 'cursor');
  ring().classList.toggle('hidden', want !== 'ring');
  // (the browser's cursor out of the way of the drawn one: a flag of the page's CSS alone, which no sheet reads, so
  // the kit's trees pass it by; a class on the root had every tree follow whole as a charge began and ended, #1568)
  document.documentElement.toggleAttribute('data-kit-charging', want === 'cursor');
}

/** Each frame: the local hero's charge, shown as the view has it. */
export function updateChargeMark(): void {
  const charge = G.mode === 'run' || G.mode === 'menu' ? G.player.charge : null;
  heldStrike.strike = null;
  if (!charge || charge.held < SHOWN_AFTER) { show(null); return; }
  const top = viewMode() === 'top', full = charge.share >= 1;
  if (top && input.touchMode) { show(null); return; }
  if (charge.strike) {
    heldStrike.peak = charge.peak ?? 0;
    show(null);
    if (top) markClicked(charge.strike, charge.share);
    else Object.assign(heldStrike, { strike: charge.strike, share: charge.share, at: null, from: undefined });
    return;
  }
  show(top ? 'cursor' : 'ring');
  if (top) {
    const el = cursor();
    box ??= el.querySelector<HTMLElement>('b')!;
    art ??= el.querySelector<HTMLElement>('i')!;
    el.style.transform = `translate(${input.mouse.x}px, ${input.mouse.y}px)`;
    // (the box down by what's left to charge, the art in it up as far: the art still, shown from its foot up)
    const rest = ((1 - charge.share) * 100).toFixed(1);
    box.style.transform = `translateY(${rest}%)`;
    art.style.transform = `translateY(-${rest}%)`;
  } else {
    const el = ring();
    right ??= el.querySelector<HTMLElement>('.cr-right > i')!;
    left ??= el.querySelector<HTMLElement>('.cr-left > i')!;
    // (clockwise from the top: the right half turned in over the first half of the charge, the left over the rest)
    chargeRing.share = charge.share;
    const turned = charge.share * 360;
    right.style.transform = `rotate(${Math.min(180, turned).toFixed(1)}deg)`;
    left.style.transform = `rotate(${Math.max(0, turned - 180).toFixed(1)}deg)`;
    el.classList.toggle('full', full);
  }
}
