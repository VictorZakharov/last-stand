// `lab decor --turn`'s reads of the spot's card: a curio turned on its spot by hand (ui/screens/curioSpot/spotTurn.ts;
// from Victor's review of #1321: "Can we make it a smooth turn using a mouse hold and drag? ... you hover over the
// curio, it shows LMB to rotate. You press and hold and rotate to any angle"). The mouse over the piece shows the
// prompt and off it hides it; the left button dragged across turns the piece a step at a time as it moves (each
// frame's angle read off the piece in the room), the camera standing still and nothing saved till it's let go; let
// go, the turn is saved (read again from storage) and said; let go near a right angle it rests on it; held R and
// Shift R turn it too; a finger's drag turns it, its prompt the touch one; nothing turns with a curio chosen shown
// there; the prompt stands inside the window and off the card at every screen of `decorMenuText.ts`'s.
import type { Lab, PagePoint } from './lab';
import { boxOf } from './lab';
import { G } from '../../../src/state';
import { DISPLAY_SPOTS, type DecorId, type SpotId } from '../../../src/data/decor';
import * as decor from '../../../src/loot/decor';
import { loadProfile, saveProfile } from '../../../src/loot/profile';
import * as home from '../../../src/world/homeDecor';
import { SPOT_TURN, spotTurnPrompt } from '../../../src/ui/screens/curioSpot/spotTurn';
import { curioSpotShown } from '../../../src/ui/screens/curioSpot/curioSpot';
import { Box3, Vec3, boundsOf } from './sceneApi.ts';
import { SETTLE, type Findings } from './decorStand';
import { SCREENS } from './decorMenuText';

/** a degree (rad) */
const DEGREE = Math.PI / 180;
/** the drag's own rate (degrees a css px: spotTurn.ts's), and how far a frame's turn may stand off it (degrees) */
const PER_PX = 0.75;
const NEAR = 1;
/** how far the camera may move over a drag and still count as still (m, and its turn's quaternion parts) */
const STILL = 1e-3;
/** frames after a screen is changed, and the frames R is held */
const LAID_OUT = 3;
const KEY_FRAMES = 30;

/** What the drag's canaries were caught by. */
export interface DragCanaries { dead: boolean; unsaved: boolean }

const panel = (): HTMLElement => document.querySelector<HTMLElement>('#curio-spot .cs-box')!;
const said = (): string => panel().querySelector('.cs-said')?.textContent ?? '';

/** The piece of curio `id` the room shows on `spot`, or none. */
const pieceOn = (id: DecorId, spot: SpotId): home.HomePiece | undefined =>
  home.homeDecor().find((p) => p.id === id && p.spot === spot && p.shown);

/** How far the piece of `id` on `spot` stands turned from the spot's way, as kept (degrees), off its rotation. */
export function angleShown(id: DecorId, spot: SpotId): number {
  const piece = pieceOn(id, spot);
  return piece ? decor.angleOf((piece.piece.rotation.y - DISPLAY_SPOTS[spot].turn) / DEGREE) : NaN;
}

/** The turn kept on `spot` as stored (the hero read again from storage, as a reload reads him), or none. */
const storedTurn = (spot: SpotId): number | undefined => decor.turnsOf(loadProfile(G.profile.classId)).get(spot);

/** Whether two turns stand within `NEAR` of each other. */
const near = (a: number, b: number): boolean => Math.abs(decor.angleApart(a, b)) <= NEAR;

/** The piece of `id` on `spot` as seen: its box's middle on the screen (css px). */
function pieceMiddle(id: DecorId, spot: SpotId): PagePoint {
  const piece = pieceOn(id, spot)!;
  piece.piece.updateMatrixWorld(true);
  const box = boundsOf(piece.piece, new Box3(), true);
  const p = new Vec3((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, (box.min.z + box.max.z) / 2);
  p.project(G.camera);
  return { x: Math.round(((p.x + 1) / 2) * innerWidth), y: Math.round(((1 - p.y) / 2) * innerHeight) };
}

/** The camera as it stands, its place and its turn's parts, to tell whether it moved. */
function cameraNow(): number[] {
  const { position: at, quaternion: turn } = G.camera;
  return [at.x, at.y, at.z, turn.x, turn.y, turn.z, turn.w];
}

/** How far the camera moved from `before` (its largest part's change). */
const cameraMoved = (before: number[]): number => Math.max(...cameraNow().map((v, k) => Math.abs(v - before[k])));

/** Whether the prompt over the piece shows, and its box (css px). */
function prompt(): { shown: boolean; art: string | null; box: DOMRect } {
  const { label, art } = spotTurnPrompt();
  const box = label ? new DOMRect(label.box.x, label.box.y, label.box.w, label.box.h) : new DOMRect();
  return { shown: !!label?.shown && box.width > 0, art, box };
}

/** One drag of the mouse's left button: down on the piece, `dx` css px across in `steps` moves a frame each, then
 *  let go. Each step's turn is read, the store and the camera checked meanwhile; `pictured` names the steps pictured.
 *  Returns the turns read a step. */
async function mouseDrag(lab: Lab, f: Findings, id: DecorId, spot: SpotId, dx: number, steps: number,
  pictured: readonly number[] = []): Promise<number[]> {
  const start = pieceMiddle(id, spot);
  const before = { camera: cameraNow(), stored: storedTurn(spot), angle: angleShown(id, spot) };
  await lab.mouseDown(start);
  await lab.step(1);
  const angles: number[] = [];
  for (let k = 1; k <= steps; k++) {
    await lab.mouseTo({ x: start.x + Math.round((dx * k) / steps), y: start.y });
    await lab.step(1);
    angles.push(angleShown(id, spot));
    if (storedTurn(spot) !== before.stored) f.problems.push(`a drag saved a turn before it was let go (step ${k})`);
    if (pictured.includes(k)) {
      const at = Math.round(decor.angleApart(angles[k - 1], 0));
      const name = `decor-turn-drag-${at < 0 ? `less${-at}` : at}`;
      f.moments.push(await lab.screen(name, [`the ${id} mid-drag, ${at}°`]));
    }
  }
  await lab.mouseUp({ x: start.x + dx, y: start.y });
  await lab.step(SETTLE);
  const moved = cameraMoved(before.camera);
  if (moved > STILL) f.problems.push(`the camera moved ${moved.toFixed(4)} as the ${id} was dragged round`);
  if (curioSpotShown() !== spot) f.problems.push(`a drag on the ${id} took the card off ${spot}`);
  return angles;
}

/** A drag's turns, each against the drag's own rate from where it began: the steps that stand off it named. */
function offRate(angles: number[], from: number, dx: number): string[] {
  return angles.flatMap((a, k) => {
    const want = from + ((dx * (k + 1)) / angles.length) * PER_PX;
    return near(a, want) ? [] : [`step ${k + 1} at ${a.toFixed(1)}°, not ${decor.angleOf(want).toFixed(1)}°`];
  });
}

/** The mouse over the piece shows the prompt (the mouse's), off it hides it; pictured. */
async function hoverRead(lab: Lab, f: Findings, id: DecorId, spot: SpotId): Promise<void> {
  const card = boxOf(panel());
  await lab.mouseTo({ x: 12, y: Math.round(innerHeight * 0.3) });
  await lab.step(LAID_OUT);
  const off = prompt();
  await lab.mouseTo(pieceMiddle(id, spot));
  await lab.step(LAID_OUT);
  const on = prompt();
  f.lines.push(`the mouse off the ${id}: prompt ${off.shown ? 'shown' : 'hidden'}; over it: `
    + `${on.shown ? `shown (${on.art}), ${Math.round(on.box.width)}x${Math.round(on.box.height)} px` : 'hidden'}`);
  if (off.shown) f.problems.push('the turn\'s prompt showed with the mouse off the curio');
  if (!on.shown || on.art !== 'mouse') f.problems.push('the mouse over the curio showed no LMB prompt');
  if (on.shown && overlap(on.box, card)) f.problems.push('the turn\'s prompt lies over the spot\'s card');
  f.moments.push(await lab.screen('decor-turn-prompt', [`the mouse over the ${id}: LMB Rotate`]));
}

/** The left button dragged across the piece: a quarter, on, back near the quarter to rest on it. `canary` drags it
 *  first with the drag held dead, which must read as turning nothing. Returns whether the canary was caught. */
async function mouseRead(lab: Lab, f: Findings, id: DecorId, spot: SpotId, canary: boolean): Promise<DragCanaries> {
  const caught: DragCanaries = { dead: false, unsaved: false };
  if (canary) {
    SPOT_TURN.dead = true;
    const dead = await mouseDrag(lab, f, id, spot, 120, 6);
    SPOT_TURN.dead = false;
    caught.dead = offRate(dead, 0, 120).length > 0;
  }
  const first = await mouseDrag(lab, f, id, spot, 120, 6, [2, 4]);
  const firstOff = offRate(first, 0, 120);
  f.lines.push(`dragged 120 px right: ${first.map((a) => a.toFixed(1)).join(', ')}°; kept as `
    + `${storedTurn(spot) ?? 'its own way'}; said "${said()}"`);
  if (firstOff.length) f.problems.push(`the drag stood off its rate: ${firstOff.join('; ')}`);
  if (storedTurn(spot) !== 90) f.problems.push(`let go at a quarter, the save kept ${storedTurn(spot) ?? 'no turn'}`);
  if (!said().includes('faces right')) f.problems.push(`a quarter to the right was said "${said()}"`);
  f.moments.push(await lab.screen('decor-turn-drag-90', [`the ${id} let go a quarter round`]));
  await mouseDrag(lab, f, id, spot, 40, 4);
  const on = storedTurn(spot);
  f.lines.push(`dragged 40 px more: kept as ${on ?? 'its own way'}; said "${said()}"`);
  if (on === undefined || !near(on, 120)) f.problems.push(`dragged on to 120°, the save kept ${on ?? 'no turn'}`);
  if (!said().includes('120')) f.problems.push(`120° to the right was said "${said()}"`);
  await mouseDrag(lab, f, id, spot, -36, 4);
  const rested = storedTurn(spot);
  f.lines.push(`dragged 36 px back, let go at 93°: kept as ${rested ?? 'its own way'} `
    + `(${angleShown(id, spot)}° shown)`);
  if (rested !== 90 || angleShown(id, spot) !== 90) f.problems.push(`let go 3° off a quarter, it rested at ${rested}`);
  if (canary) {
    G.profile.decorShown!.angles = undefined;
    saveProfile(G.profile);
    caught.unsaved = storedTurn(spot) !== 90;
    decor.keepArrangement(G.profile, decor.arrangementOf(G.profile), new Map([[spot, 90]]));
  }
  return caught;
}

/** R held turns the piece one way and Shift R the other, kept as each is let go. */
async function keysRead(lab: Lab, f: Findings, id: DecorId, spot: SpotId): Promise<void> {
  const from = angleShown(id, spot);
  await lab.step(KEY_FRAMES, () => ({ keys: ['r'] }));
  const held = angleShown(id, spot);
  const storedHeld = storedTurn(spot);
  await lab.step(SETTLE);
  const kept = storedTurn(spot);
  await lab.step(KEY_FRAMES, () => ({ keys: ['shiftleft', 'r'] }));
  await lab.step(SETTLE);
  const back = storedTurn(spot);
  f.lines.push(`R held ${KEY_FRAMES} frames: ${from}° to ${held}°, kept as ${kept}; `
    + `Shift R as long: kept as ${back}`);
  if (!(decor.angleApart(held, from) > 20)) f.problems.push(`R held turned the ${id} ${from}° to ${held}°`);
  if (storedHeld !== from) f.problems.push('R held saved a turn before it was let go');
  if (kept === undefined || !near(kept, held)) f.problems.push(`let go, R's turn was kept as ${kept ?? 'none'}`);
  if (back === undefined || !near(back, from)) {
    f.problems.push(`Shift R turned it back to ${back ?? 'none'}, not ${from}`);
  }
}

/** A finger's drag across the piece turns it, the prompt the touch one, the camera still. */
async function touchRead(lab: Lab, f: Findings, id: DecorId, spot: SpotId): Promise<void> {
  const start = pieceMiddle(id, spot);
  const camera = cameraNow();
  const from = angleShown(id, spot);
  await lab.touchDown(start);
  await lab.step(1);
  for (let k = 1; k <= 3; k++) {
    await lab.touchMove({ x: start.x + 20 * k, y: start.y });
    await lab.step(1);
  }
  const art = prompt();
  await lab.touchUp();
  await lab.step(SETTLE);
  const kept = storedTurn(spot);
  const moved = cameraMoved(camera);
  f.lines.push(`a finger dragged 60 px right: ${from}° to ${kept ?? 'its own way'}; its prompt `
    + `${art.shown ? art.art : 'hidden'}; the camera moved ${moved.toFixed(4)}`);
  if (kept === undefined || !near(kept, from + 60 * PER_PX)) {
    f.problems.push(`a finger's drag kept ${kept ?? 'no turn'}`);
  }
  if (!art.shown || art.art !== 'touch') f.problems.push('a finger on the curio showed no Drag prompt');
  if (moved > STILL) f.problems.push(`the camera moved ${moved.toFixed(4)} under a finger's drag`);
  f.moments.push(await lab.screen('decor-turn-touch', [`the ${id} turned by a finger`]));
  // (the mouse in hand again)
  await lab.mouseTo({ x: 2, y: 2 });
  await lab.mouseTo({ x: 4, y: 4 });
  await lab.step(LAID_OUT);
}

/** With another curio chosen and shown on the spot, a drag there turns nothing and keeps nothing. */
async function chosenRead(lab: Lab, f: Findings, other: DecorId, spot: SpotId): Promise<void> {
  // (a card each time: the cards are made again as the card is drawn)
  const card = (): HTMLButtonElement => panel().querySelector<HTMLButtonElement>(`.cs-item[data-curio="${other}"]`)!;
  await lab.clickOn(card());
  await lab.step(SETTLE);
  const stored = storedTurn(spot);
  const angle = angleShown(other, spot);
  await mouseDrag(lab, f, other, spot, 120, 4);
  const turned = angleShown(other, spot);
  f.lines.push(`the ${other} chosen and shown there, dragged: ${angle}° to ${turned}°, kept as ${storedTurn(spot)}`);
  if (turned !== angle) f.problems.push(`a curio chosen and shown on the spot turned under a drag (${turned}°)`);
  if (storedTurn(spot) !== stored) f.problems.push('a drag over a curio chosen kept a turn');
  await lab.clickOn(card());
  await lab.step(SETTLE);
}

/** Whether two boxes overlap by more than a pixel. */
function overlap(a: DOMRect, b: DOMRect): boolean {
  return a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
}

/** The prompt at each screen: shown over the piece (by the mouse, or by touch in hand), inside the window, off the
 *  card. */
export async function screensRead(lab: Lab, f: Findings, id: DecorId, spot: SpotId): Promise<void> {
  const was = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
  for (const { screen, touch } of SCREENS) {
    await lab.showOn(screen);
    await lab.step(SETTLE * 2);
    if (touch) {
      const name = boxOf(panel().querySelector('.cs-spot-name')!);
      await lab.tap({ x: name.left + name.width / 2, y: name.top + name.height / 2 });
    } else {
      await lab.mouseTo(pieceMiddle(id, spot));
    }
    await lab.step(LAID_OUT);
    const shown = prompt();
    const box = shown.box;
    const outside = box.left < -1 || box.top < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1;
    const onCard = overlap(box, boxOf(panel()));
    const size = `${screen.width}x${screen.height}`;
    f.lines.push(`the prompt at ${size}${touch ? ' by touch' : ''}: ${shown.shown ? `${shown.art}, `
      + `${Math.round(box.width)}x${Math.round(box.height)} px${outside ? ', outside the window' : ''}`
      + `${onCard ? ', over the card' : ''}` : 'hidden'}`);
    if (!shown.shown) f.problems.push(`the turn's prompt at ${size} never showed`);
    if (shown.shown && outside) f.problems.push(`the turn's prompt at ${size} leaves the window`);
    if (shown.shown && onCard) f.problems.push(`the turn's prompt at ${size} lies over the card`);
    f.moments.push(await lab.screen(`decor-turn-prompt-${size}`, [`the prompt at ${size}`]));
  }
  await lab.showOn(was);
  await lab.mouseTo({ x: 2, y: 2 });
  await lab.mouseTo({ x: 4, y: 4 });
  await lab.step(LAID_OUT);
}

/** The spot's card, open on `spot` with `id` standing there its own way and `other` in storage: every read above but
 *  the screens' (`screensRead`, run last: a touch screen's tap leaves the mouse unheard for the reads after it). */
export async function dragRead(lab: Lab, f: Findings, id: DecorId, other: DecorId, spot: SpotId,
  canary: boolean): Promise<DragCanaries> {
  await hoverRead(lab, f, id, spot);
  const caught = await mouseRead(lab, f, id, spot, canary);
  await keysRead(lab, f, id, spot);
  await touchRead(lab, f, id, spot);
  await chosenRead(lab, f, other, spot);
  return caught;
}
