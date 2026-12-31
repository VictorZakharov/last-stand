// What the furniture's states of `lab ui` share (`uiStates/furniture*.ts`): Odo's furniture list opened, the
// profile kept and put back round a part, the part's own canary planted, and the helpers its steps read the page by.
// A part is a state of its own, chosen by its name: they were one state that picked its part by the screen's size
// (1152 by 660 the shop's details, 960 square the exhibits...), so no size could be run for what it checked.
import { drawnAt } from '../../../../src/ui/kit/press';
import type { FurnitureId } from '../../../../src/furniture/data/furniture';
import { stageCamera } from '../../../../src/core/renderer';
import { holdShopClock, shopNow } from '../../../../src/game/decorShop';
import { writeHome } from '../../../../src/game/rooms';
import { saveProfile } from '../../../../src/loot/profile';
import { G } from '../../../../src/state';
import { furnitureNode } from '../../../../src/furniture/world/furniture';
import { posingNow } from '../../../../src/furniture/world/furnitureWorker';
import { goInto, standAt } from '../decorStand';
import type { Lab, Pictured } from '../lab';
import { caught, type Found, type Planted, type Steps } from '../uiKit';
import { closeDecorState, openDecorState, SCREEN_CANARY, screenShown } from '../uiScreens';

/** A part's canary: what it plants (put back by the function `plant` returns) and the problem it must cause. */
export interface PartCanary extends Planted {
  plant(lab: Lab): () => void;
  /** the step it's planted at (`reached`), where planted from the part's start it would stop an earlier step: the
   *  order's clock held from the start stopped its daily restock, and the receipt it was for was never read */
  at?: CanaryStep;
}

/** the steps of the parts a canary may be planted at */
export type CanaryStep = 'bought';

/** the canary waiting for its step, and the lab to plant it on, while a canary run's part is under way */
let waiting: { canary: PartCanary; lab: Lab; takeOut?: () => void } | null = null;

/** The part has reached `step`: a canary waiting for it is planted now. */
export function reached(step: CanaryStep): void {
  if (waiting && waiting.canary.at === step && !waiting.takeOut) waiting.takeOut = waiting.canary.plant(waiting.lab);
}

/** One part of the furniture's checks: its place among the states, its steps and its canary. */
export interface FurniturePart {
  /** where it runs among `lab ui`'s states */
  order: number;
  /** the screen it's pictured on (`Steps.screen`) */
  screen?: string;
  /** its steps, from Odo's furniture list open: a problem pushed to `found` or thrown fails it */
  run(lab: Lab, found: Found): Promise<void>;
  canary: PartCanary;
}

/** real frames given the worker to answer a pose, at most */
const POSE_FRAMES = 30;

/**
 * `frames` of the game stepped, then the browser let go till the worker's pose is in: a moving piece (a bird, a
 * fountain) is posed by the furniture's worker, its answer a message
 * (src/furniture/world/furnitureWorker.ts), and `lab.step`
 * never lets the browser go, so read after it alone every joint stood at its first pose. Waited for, not given a
 * frame: the worker's answer may take more than one, and the readings then depend on the machine.
 */
export async function stepPosed(lab: Lab, frames: number): Promise<void> {
  await lab.step(frames);
  for (let wait = 0; wait < POSE_FRAMES && posingNow(); wait++) await window.__labClock.realFrame();
}

/** the pictures the part under way took */
export const pictures: Pictured[] = [];

/** The element `selector` names (it must be there). */
export const el = (selector: string): HTMLElement => document.querySelector<HTMLElement>(selector)!;

/** Arrange Home's button for `key`. */
export const action = (key: string): string => `#arrange [data-action="${key}"]`;

/** the frames a part waits at most for the list's portraits to load */
const CARDS_MOST = 90;

/** Frames on, the browser let go, till every card of Odo's list shows its portrait. */
export async function waitCards(lab: Lab): Promise<void> {
  for (let i = 0; i < CARDS_MOST; i++) {
    const images = [...document.querySelectorAll<HTMLImageElement>('.db-card img')];
    if (images.length > 0 && images.every((image) => image.complete && image.naturalWidth)) break;
    await lab.step(2);
    await window.__labClock.realFrame();
  }
  await lab.step(8);
}

/** the frames a freshly opened card is given to be drawn where it will stay */
const CARD_FRAMES = 8;

/** Odo's card drawn for a few frames, the browser let go between them: on a busy PC its tab, clicked the moment the
 *  card showed, took no click, and the parts then read the curio's card for the furniture's list. */
async function settled(lab: Lab): Promise<void> {
  for (let i = 0; i < CARD_FRAMES; i++) {
    await lab.step(1);
    await window.__labClock.realFrame();
  }
}

/** the frames a preview's new picture may take */
const PREVIEW_MOST = 60;

/** Frames on till the order's preview shows a picture other than `previous`. */
export async function previewFrame(lab: Lab, previous?: string): Promise<void> {
  const pic = el('.db-pic');
  for (let i = 0; i < PREVIEW_MOST; i++) {
    await lab.step(2);
    await window.__labClock.realFrame();
    if (pic.dataset.frame && pic.dataset.frame !== previous) return;
  }
  throw new Error(`No new showroom picture after ${previous}`);
}

/** Whether the screen is upright, as a phone held is: there the preview is turned by a finger. */
const upright = (): boolean => innerWidth < innerHeight;

/** The order's preview turned by a drag across it over `frames` frames, each a new picture (pictured past one). */
export async function turnPreview(lab: Lab, frames: number): Promise<void> {
  await previewFrame(lab);
  const target = el('.db-pic');
  const rect = drawnAt(target);
  if (!rect || rect.w < 100) throw new Error('Missing large furniture preview');
  const start = { x: rect.x + .16 * rect.w, y: rect.y + .38 * rect.h };
  const touch = upright();
  if (touch) await lab.touchDown(start);
  else await lab.mouseDown(start);
  let at = start;
  for (let i = 1; i <= frames; i++) {
    const before = target.dataset.frame;
    const t = i / frames;
    at = { x: start.x + rect.w * .91 * t, y: start.y + rect.h * (.13 * Math.sin(t * Math.PI * 2) - .07 * t) };
    if (touch) await lab.touchMove(at);
    else await lab.mouseTo(at);
    await previewFrame(lab, before);
    if (frames > 1) pictures.push(await lab.screenNow(`turn-${String(i - 1).padStart(2, '0')}`));
  }
  if (touch) await lab.touchUp();
  else await lab.mouseUp(at);
}

/** A box to crop a picture to: the middle square of the screen, `share` of its shorter side. */
export function squareCrop(share = .8): { x: number; y: number; width: number; height: number } {
  const size = Math.floor(Math.min(innerWidth, innerHeight) * share);
  const x = Math.floor((innerWidth - size) / 2);
  const y = Math.floor((innerHeight - size) / 2);
  return { x, y, width: size, height: size };
}

/** A `lab.beforeFrame` hook run till the function returned takes it out. */
export function everyFrame(lab: Lab, hook: () => void): () => void {
  lab.beforeFrame.push(hook);
  return () => {
    const at = lab.beforeFrame.indexOf(hook);
    if (at >= 0) lab.beforeFrame.splice(at, 1);
  };
}

/** A canary that holds the shop's clock where it stands every frame: no receipt counts down, no order comes. */
export function clockHeld(name: string, at?: CanaryStep): PartCanary {
  return {
    name,
    at,
    what: 'the shop\'s clock held still every frame',
    plant(lab) {
      const at = shopNow();
      return everyFrame(lab, () => holdShopClock(at));
    },
  };
}

/** A canary that keeps the shop's clock short of `ms` past where it stands: what's due by then never comes. */
export function clockShort(name: string, ms: number, at?: CanaryStep): PartCanary {
  return {
    name,
    at,
    what: `the shop's clock kept under ${ms / 1000} s on`,
    plant(lab) {
      const most = shopNow() + ms - 1;
      return everyFrame(lab, () => {
        if (shopNow() > most) holdShopClock(most);
      });
    },
  };
}

/** A canary that marks piece `id` stored every frame, so the room hides it and its clock stands still. */
export function pieceHidden(name: string, id: FurnitureId): PartCanary {
  return {
    name,
    what: `the ${id} hidden as stored every frame`,
    plant(lab) {
      const node = furnitureNode(id);
      const stored = node.userData.stored;
      const takeOut = everyFrame(lab, () => {
        node.userData.stored = true;
      });
      return () => {
        takeOut();
        node.userData.stored = stored;
      };
    },
  };
}

/** Out of Odo's shop to the Homestead, the hero stood clear of the floor the pieces are pictured on. */
export async function atHome(lab: Lab): Promise<void> {
  await lab.press('Escape');
  await lab.step(6);
  if (!el('#merchant').classList.contains('hidden')) await lab.press('Escape');
  await goInto(lab, 'home');
  await standAt(lab, 3.8, -1.6, 0);
}

/** the farthest a piece's camera stands off in the Homestead (m) */
const FARTHEST = 4.5;

/** A camera `distance` off with a lens of `fov` degrees brought within the room, its lens widened to frame as much:
 *  farther off, tall and wide pieces were looked at from beyond the wall, and their pictures were black. */
export function fromInside(distance: number, fov: number): { distance: number; fov: number } {
  if (distance <= FARTHEST) return { distance, fov };
  const half = Math.tan((fov / 2) * Math.PI / 180) * distance;
  return { distance: FARTHEST, fov: 2 * Math.atan(half / FARTHEST) * 180 / Math.PI };
}

/** `steps` run in the Homestead (`atHome`), the camera and the room's layout given back after. */
export async function inHome(lab: Lab, steps: () => Promise<void>): Promise<void> {
  await atHome(lab);
  try {
    await steps();
  } finally {
    stageCamera(null, true);
    writeHome();
  }
}

/** the profile's fields a part changes, as they were before it */
type Kept = Pick<typeof G.profile, 'furniture' | 'furnitureOrders' | 'inventory' | 'curioOrders' | 'decor'
  | 'decorShown' | 'odoSold' | 'merchant'>;

/** The profile's fields a part changes, kept to put back. */
function keep(): Kept {
  const { furniture, furnitureOrders, inventory, curioOrders, decor, decorShown, odoSold, merchant } = G.profile;
  return { furniture, furnitureOrders, inventory, curioOrders, decor, decorShown, odoSold, merchant };
}

/** the furniture list's screen, as the decor states check it */
const LIST = {
  named: 'Furniture', root: '#merchant', box: '#decor-buy .db-box',
  controls: '#decor-buy .db-card, #decor-buy .db-list-close', least: 3,
};

/** The steps of `lab ui`'s state for `part`: Odo's furniture list opened, checked, then the part run on it. */
export function furnitureState(part: FurniturePart): Steps {
  return {
    order: part.order,
    screen: part.screen,
    async open(lab) {
      pictures.length = 0;
      await openDecorState(lab);
      await settled(lab);
      await lab.clickOn(el('[data-tab="furniture"]'));
      await waitCards(lab);
    },
    async check(canary, lab) {
      const found = await screenShown('furniture', LIST, canary, lab);
      if (!canary && found.problems.length) return found;
      const kept = keep();
      waiting = canary ? { canary: part.canary, lab } : null;
      if (waiting && !part.canary.at) waiting.takeOut = part.canary.plant(lab);
      try {
        await part.run(lab, found);
      } catch (error) {
        // (a canary's plant may stop a part at any step: what stopped it is its problem)
        if (!canary) throw error;
        found.problems.push(error instanceof Error ? error.message : String(error));
      } finally {
        waiting?.takeOut?.();
        waiting = null;
        Object.assign(G.profile, kept);
      }
      return found;
    },
    async pictures() {
      return pictures;
    },
    async close(lab) {
      await closeDecorState(lab);
      saveProfile(G.profile);
    },
    canary: caught(SCREEN_CANARY, part.canary),
  };
}
