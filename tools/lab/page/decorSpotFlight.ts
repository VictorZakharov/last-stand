// `lab decor --spot`'s camera and preview (decorSpot.ts runs it; from Victor's review of #1076: "show dialog on side,
// and have camera animate/fly to that location", "item should be visible in real room"): with the spot's dialog up,
// the camera is staged and has flown to frame the spot in what the panel leaves of the screen (in front of it, inside
// the window, left of the panel); a stored curio chosen stands on the spot in the room at once while the slot's
// arrangement is untouched, and let go again the spot shows what stands there; the room pictured whole. Esc gives the
// camera back to the hero's view and shows the hero again. Its canaries give the camera back as the dialog opens and
// put the room back as a curio is chosen.
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { DISPLAY_SPOTS, type DecorId, type SpotId } from '../../../src/data/decor';
import { arrangementOf } from '../../../src/loot/decor';
// (by their modules whole: an A/B against a commit before the side dialog copies this module into its tree, where
// `cameraStaged` and `homeToWorld` aren't, and a named import of an export it hasn't got stops the page loading)
import * as renderer from '../../../src/core/renderer';
import * as homeDecorWorld from '../../../src/world/homeDecor';
import type { Findings } from './decorStand';

/** frames the camera is given to fly to the spot (its glide is most of the way in about a second) */
const FLIGHT = 150;
/** frames stepped after a card is clicked */
const CHOSEN = 2;
/** the least the spot stands inside the window and left of the panel (css px) */
const MARGIN = 8;

const panel = (): HTMLElement => document.querySelector<HTMLElement>('#curio-spot .cs-box')!;
const cardOf = (id: DecorId): HTMLElement =>
  panel().querySelector<HTMLElement>(`.cs-item[data-curio="${id}"]`)!;
const arranged = (): string => JSON.stringify([...arrangementOf(G.profile)]);

/** The spot's top on the screen (css px), and whether it's in front of the camera. */
function onScreen(spot: SpotId): { x: number; y: number; ahead: boolean } {
  const point = new Vec3(...DISPLAY_SPOTS[spot].at);
  const ndc = (homeDecorWorld.homeToWorld?.(point) ?? point).project(G.camera);
  return { x: ((ndc.x + 1) / 2) * innerWidth, y: ((1 - ndc.y) / 2) * innerHeight, ahead: ndc.z < 1 };
}

/** Whether a staged shot has the camera (never, on a commit before the side dialog). */
const staged = (): boolean => renderer.cameraStaged?.() ?? false;

/** Whether curio `id` is shown standing on `spot` in the room. */
const standsOn = (id: DecorId, spot: SpotId): boolean =>
  homeDecorWorld.homeDecor().some((piece) => piece.id === id && piece.spot === spot && piece.shown);

/** The camera's flight and the preview read with the dialog up on `spot`, `stored` a curio in storage. */
export async function flightRead(lab: Lab, f: Findings, spot: SpotId, stored: DecorId, canary: boolean): Promise<void> {
  if (canary) renderer.stageCamera(null, true);
  await lab.step(FLIGHT);
  const at = onScreen(spot);
  const edge = panel().getBoundingClientRect().left;
  const framed = at.ahead && at.x > MARGIN && at.x < edge - MARGIN && at.y > MARGIN && at.y < innerHeight - MARGIN;
  f.lines.push(`the camera ${staged() ? 'staged' : 'the hero\'s'}: ${spot} at ${Math.round(at.x)}, `
    + `${Math.round(at.y)} of ${innerWidth}x${innerHeight}, the panel from ${Math.round(edge)}`);
  if (!staged()) f.problems.push('the spot\'s dialog left the camera on the hero');
  if (!framed) f.problems.push(`the spot's dialog's camera doesn't frame ${spot} beside the panel`);
  const before = arranged();
  await lab.clickOn(cardOf(stored));
  if (canary) homeDecorWorld.showHomeDecor(arrangementOf(G.profile));
  await lab.step(CHOSEN);
  const previewed = standsOn(stored, spot);
  const kept = arranged() === before;
  f.lines.push(`the ${stored} chosen: ${previewed ? 'standing on the spot in the room' : 'not in the room'}, the `
    + `arrangement ${kept ? 'untouched' : 'changed'}`);
  if (!previewed) f.problems.push(`the ${stored} chosen isn't shown on ${spot} in the room`);
  if (!kept) f.problems.push('choosing a curio changed the arrangement before Place here');
  await lab.step(FLIGHT);
  f.moments.push(await lab.screen('decor-spot-room', [`the ${stored} chosen, shown on ${spot} in the room`]));
  await lab.clickOn(cardOf(stored));
  await lab.step(CHOSEN);
  const back = !standsOn(stored, spot) && standsOn(arrangementOf(G.profile).get(spot)!, spot);
  f.lines.push(`let go: the spot shows ${back ? 'what stands there' : 'the preview still'}`);
  if (!back) f.problems.push(`the ${stored} let go still shows on ${spot}`);
}

/** The spot framed on the screen shown (`size`), in what the dialog leaves: left of the side panel, above an upright
 *  screen's sheet; the screen pictured whole. */
export async function framedRead(lab: Lab, f: Findings, spot: SpotId, size: string): Promise<void> {
  await lab.step(FLIGHT);
  const at = onScreen(spot);
  const box = panel().getBoundingClientRect();
  const sheet = innerHeight > innerWidth;
  const right = sheet ? innerWidth : box.left;
  const foot = sheet ? box.top : innerHeight;
  const framed = at.ahead && at.x > MARGIN && at.x < right - MARGIN && at.y > MARGIN && at.y < foot - MARGIN;
  f.lines.push(`the camera at ${size}: ${spot} at ${Math.round(at.x)}, ${Math.round(at.y)}, the room left `
    + `${Math.round(right)} by ${Math.round(foot)}`);
  if (!framed) f.problems.push(`the spot's dialog's camera doesn't frame ${spot} beside the panel at ${size}`);
  f.moments.push(await lab.screen(`decor-spot-room-${size}`, [`the room beside the spot's dialog at ${size}`]));
}

/** The camera and the hero given back as the dialog closed. */
export function closedRead(f: Findings): void {
  const hero = G.player.obj.visible;
  f.lines.push(`closed: the camera ${staged() ? 'still staged' : 'the hero\'s'}, the hero ${hero ? 'shown' : 'hidden'}`);
  if (staged()) f.problems.push('the spot\'s dialog closed with the camera still staged');
  if (!hero) f.problems.push('the spot\'s dialog closed with the hero hidden');
}

/** Whether each planted fault of the camera and the preview was caught. */
export function flightCanaries(f: Findings): Record<string, boolean> {
  return {
    'the camera given back as the dialog opens': f.problems.some((p) => p.includes('left the camera on the hero')),
    'the room put back as a curio is chosen': f.problems.some((p) => p.includes('isn\'t shown on')),
  };
}
