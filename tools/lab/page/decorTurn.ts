// `lab decor --turn`: a curio turned on its display spot in the player's house, to any angle (from play, Kenneth's:
// "allow to rotate item around... If new item is swapped for old one, rotation resets to defult"; from Victor's
// review of #1321: "Can we make it a smooth turn using a mouse hold and drag? ... rotate to any angle"). First every
// curio on a spot of each kind at every `STEP` degrees: where the room says a turn fits (world/homeDecor.ts
// `turnFits`), the piece stood so must reach no further than its spot's share of the top, read off its box as drawn,
// the way `decorRecords.ts` holds a piece to its spot; where it says one doesn't, it must reach past it; and a turn
// dragged on past what fits (`turnToward`) stops where it still fits, a degree short of where it wouldn't. Then the
// spot's card: its drag, prompt, keys and touch (`decorTurnDrag.ts`); another curio put on the spot by Place starts
// its own way; a save from before free turns (quarter turns) stands each piece at its right angles, and is written as
// angles from then on; one from before turns its own way. Last, a curio beside an empty spot's card is turned from
// it (`decorTurnOthers.ts`). `--canary` stands one piece past what the room allows, holds the drag dead, drops a
// turn from the save, keeps a turn on a spot whose curio was swapped, and takes the shown spot's piece alone: each
// must be caught.
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { DECOR_IDS, DISPLAY_SPOTS, type DecorId, type SpotId } from '../../../src/data/decor';
import * as decor from '../../../src/loot/decor';
import { loadProfile, saveProfile } from '../../../src/loot/profile';
import * as home from '../../../src/world/homeDecor';
import { goUse, villageObject } from '../../../src/game/village';
import { curioSpotShown } from '../../../src/ui/screens/curioSpot/curioSpot';
import { Box3, Vec3, boundsOf } from './sceneApi.ts';
import { goInto, SETTLE, standAt, type Findings } from './decorStand';
import { angleShown, dragRead, screensRead } from './decorTurnDrag';
import { othersRead } from './decorTurnOthers';
import { standingSpots } from './standingSpots';

/** a degree (rad), and the turns read round each piece (degrees apart) */
const DEGREE = Math.PI / 180;
const STEP = 15;
/** the spot the card is read at, and how far past a share a piece may reach and still count as inside it (m) */
const SPOT: SpotId = 'mantel-3';
const SLACK = 1e-3;
/** frames for the card's walk */
const WALK_MOST = 900;
/** frames R is held to turn the spot before the swap (a third of a quarter at the game's 90° a second) */
const TURN_FRAMES = 20;

const panel = (): HTMLElement => document.querySelector<HTMLElement>('#curio-spot .cs-box')!;

/** What the canary plants were caught by. */
interface TurnCanaries { overReach: boolean; dead: boolean; unsaved: boolean; kept: boolean; beside: boolean }

/** How far piece `piece` reaches from `spot`'s middle along its top and into it, each way's farthest (m), off its box
 *  as drawn (`decorRecords.ts`' `reachOf`). */
function reachDrawn(piece: home.HomePiece, spot: SpotId): [number, number] {
  piece.piece.updateMatrixWorld(true);
  const box = boundsOf(piece.piece, new Box3(), true);
  return reachOfBox(box, spot);
}

/** How far `box` (world m) reaches from `spot`'s middle along its top and into it, each way's farthest (m). */
function reachOfBox(box: Box3, spot: SpotId): [number, number] {
  const at = DISPLAY_SPOTS[spot];
  const xs = [box.min.x - at.at[0], box.max.x - at.at[0]].map(Math.abs);
  const zs = [box.min.z - at.at[2], box.max.z - at.at[2]].map(Math.abs);
  if (Math.abs(Math.sin(at.turn * 2)) >= 0.05) return [Math.max(...xs, ...zs), Math.max(...xs, ...zs)];
  const across = Math.abs(Math.cos(at.turn)) > 0.5;
  return across ? [Math.max(...xs), Math.max(...zs)] : [Math.max(...zs), Math.max(...xs)];
}

/** `spot`'s share of its top, along and into it (m). */
function shareOf(spot: SpotId): [number, number] {
  const at = DISPLAY_SPOTS[spot];
  const square = Math.abs(Math.sin(at.turn * 2)) < 0.05;
  return square ? [at.room[0] / 2, at.room[1] / 2] : [Math.hypot(...at.room) / 2, Math.hypot(...at.room) / 2];
}

/** Whether the piece stood `degrees` on `spot` reaches no further than the spot's share, as drawn. */
function insideShare(piece: home.HomePiece, spot: SpotId, degrees: number): boolean {
  piece.piece.rotation.y = DISPLAY_SPOTS[spot].turn + degrees * DEGREE;
  return withinShare(reachDrawn(piece, spot), spot);
}

/** Whether a reach (along, into) is within `spot`'s share. */
function withinShare([along, deep]: [number, number], spot: SpotId): boolean {
  const [shareAlong, shareDeep] = shareOf(spot);
  return along <= shareAlong + SLACK && deep <= shareDeep + SLACK;
}

/** Whether the piece turned `degrees` on `spot` lies within the spot's share by the room's own rule: its box as drawn
 *  standing unturned, its corners turned (which reach further at a slant than what's drawn, so a turn refused may
 *  fit as drawn). */
function cornersInside(piece: home.HomePiece, spot: SpotId, degrees: number): boolean {
  const node = piece.piece;
  node.rotation.y = 0;
  node.updateMatrixWorld(true);
  const box = boundsOf(node, new Box3(), true);
  // (turned about its own place in the world, as the room turns it)
  const pivot = { x: node.matrixWorld.elements[12], z: node.matrixWorld.elements[14] };
  const turn = DISPLAY_SPOTS[spot].turn + degrees * DEGREE;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const turned = new Box3();
  for (const x of [box.min.x, box.max.x]) {
    for (const z of [box.min.z, box.max.z]) {
      const [dx, dz] = [x - pivot.x, z - pivot.z];
      turned.expandByPoint(new Vec3(pivot.x + dx * cos + dz * sin, box.min.y, pivot.z - dx * sin + dz * cos));
    }
  }
  return withinShare(reachOfBox(turned, spot), spot);
}

/** The piece of curio `id` the room shows on `spot`, or none. */
const pieceOn = (id: DecorId, spot: SpotId): home.HomePiece | undefined =>
  home.homeDecor().find((p) => p.id === id && p.spot === spot && p.shown);

/** One spot of each kind: spots alike in their furniture, share, way and grandness take a piece alike (the mantel's
 *  six one), so one of them is read for all. */
function spotKinds(): SpotId[] {
  const seen = new Map<string, SpotId>();
  for (const spot of standingSpots()) {
    const at = DISPLAY_SPOTS[spot];
    const key = [at.on, at.room.join('x'), at.turn.toFixed(3), 'grand' in at].join('|');
    if (!seen.has(key)) seen.set(key, spot);
  }
  return [...seen.values()];
}

/** A turn dragged half way round from the piece's own way stops where it still fits, a degree short of where it
 *  doesn't (`turnToward`), each way: the pairs where it doesn't named. */
function edgesRead(id: DecorId, spot: SpotId): string[] {
  const own = decor.facingOf(id);
  return [1, -1].flatMap((way) => {
    const stop = home.turnToward(id, spot, own, own + way * 180);
    if (!home.turnFits(id, spot, stop)) return [`${id} on ${spot} stopped at ${stop.toFixed(1)}°, which doesn't fit`];
    const further = home.turnFits(id, spot, stop + way);
    const halfWay = Math.abs(stop - own) >= 180 - 1e-6;
    return further && !halfWay ? [`${id} on ${spot} stopped at ${stop.toFixed(1)}°, short of where it fits`] : [];
  });
}

/** Every curio on a spot of each kind at every `STEP` degrees: the room's word on whether it fits against its box as
 *  drawn, and the edge a drag stops at. `canary` stands the first piece a turn refuses at that turn while the room
 *  says it fits. */
function fitsRead(f: Findings, canary: boolean): boolean {
  let caught = !canary;
  let fits = 0, refused = 0;
  const fewer = new Set<string>();
  const edges: string[] = [];
  const kinds = spotKinds();
  for (const spot of kinds) {
    for (const id of DECOR_IDS) {
      home.showHomeDecor(new Map([[spot, id]]), false);
      const piece = pieceOn(id, spot)!;
      for (let degrees = 0; degrees < 360; degrees += STEP) {
        const claim = home.turnFits(id, spot, degrees);
        const plant = !caught && claim && !home.turnFits(id, spot, degrees + STEP);
        const inside = insideShare(piece, spot, plant ? degrees + STEP : degrees);
        if (claim) fits++;
        else {
          refused++;
          fewer.add(`${id} on ${spot}`);
        }
        if (plant) caught = !inside;
        else if (claim && !inside) {
          f.problems.push(`the ${id} turned ${degrees}° on ${spot} said to fit reaches past its share`);
        }
        // (a turn refused must reach past by the room's own rule: at a slant it is warier than what's drawn)
        if (!claim && cornersInside(piece, spot, degrees)) {
          f.problems.push(`the ${id} turned ${degrees}° on ${spot} refused though it fits`);
        }
      }
      if (fewer.has(`${id} on ${spot}`)) edges.push(...edgesRead(id, spot));
    }
  }
  f.lines.push(`every curio on a spot of each kind (${kinds.join(', ')}) every ${STEP}°: ${fits} turns fit, `
    + `${refused} reach past their share (${fewer.size} curio and spot pairs with some turns refused)`);
  f.lines.push(`a drag past what fits stops at its edge: ${edges.length ? edges.join('; ') : 'every pair, both ways'}`);
  f.problems.push(...edges);
  home.showHomeDecor(new Map(), false);
  return canary && caught;
}

/** The slot given `ids` with `first` on the spot read its own way, saved, and the room shown so. */
function arranged(ids: DecorId[], first: DecorId): void {
  G.profile.decor = ids.filter((id) => id !== 'circlet');
  decor.keepArrangement(G.profile, new Map([[SPOT, first]]), new Map());
  home.showHomeDecor(decor.arrangementOf(G.profile), true, decor.turnsOf(G.profile));
}

/** The spot's card opened at `SPOT`, walked to from the room's middle as a click on it walks him. */
async function openedAt(lab: Lab): Promise<boolean> {
  await standAt(lab, 0, 1.2, Math.PI, 'top');
  goUse(villageObject(`curioSpot-${SPOT}`)!);
  return lab.until(() => curioSpotShown() === SPOT, WALK_MOST, '').then(() => true, () => false);
}

/** The turn the slot keeps on `SPOT` as stored (the hero read again from storage, as a reload reads him). */
const storedTurn = (): number | undefined => decor.turnsOf(loadProfile(G.profile.classId)).get(SPOT);

/** Another curio put on the turned spot by its card and Place (the lab's mouse), starting its own way. `canary`
 *  keeps the turn there. Place took no press here once: the stash's split, hidden, still took it where its handle
 *  last stood (`kit/split.ts`). */
async function swappedResets(lab: Lab, f: Findings, first: DecorId, other: DecorId, canary: boolean): Promise<boolean> {
  // (turned by R held, as a player turns it)
  await lab.step(TURN_FRAMES, () => ({ keys: ['r'] }));
  await lab.step(SETTLE);
  const turnedTo = storedTurn();
  await lab.clickOn(panel().querySelector<HTMLButtonElement>(`.cs-item[data-curio="${other}"]`)!);
  await lab.step(SETTLE);
  await lab.clickOn(panel().querySelector<HTMLButtonElement>('.cs-place')!);
  await lab.step(SETTLE);
  const placed = decor.arrangementOf(G.profile).get(SPOT);
  if (turnedTo === undefined) f.problems.push(`R held never turned the ${first} before the swap`);
  if (placed !== other) f.problems.push(`the ${other} chosen and Place clicked put ${placed ?? 'nothing'} on ${SPOT}`);
  if (canary) decor.keepArrangement(G.profile, decor.arrangementOf(G.profile), new Map([[SPOT, 30]]));
  const stored = storedTurn();
  const standing = angleShown(other, SPOT);
  f.lines.push(`the ${first} turned to ${turnedTo}°, then the ${other} chosen and Place clicked: `
    + `${placed ?? 'nothing'} placed, kept as ${stored ?? 'its own way'}, standing at ${standing}°`);
  const reset = stored === undefined && standing === decor.facingOf(other);
  if (!reset && !canary) f.problems.push(`the ${other} put on a turned spot kept its turn`);
  return canary && stored !== undefined;
}

/** A save from before free turns (quarter turns) stands the piece at its right angle, and is kept as angles once
 *  arranged again; one from before turns stands it its own way. */
function oldSavesRead(f: Findings, id: DecorId): void {
  G.profile.decorShown = { spots: { [SPOT]: id }, at: Date.now(), v: 2, turns: { [SPOT]: 3 } };
  saveProfile(G.profile);
  home.showHomeDecor(decor.arrangementOf(G.profile), true, decor.turnsOf(G.profile));
  const quarters = angleShown(id, SPOT);
  decor.keepArrangement(G.profile, decor.arrangementOf(G.profile));
  const written = JSON.stringify(loadProfile(G.profile.classId).decorShown);
  f.lines.push(`a save from before free turns (3 quarters): the ${id} stands at ${quarters}°, kept again as `
    + written);
  if (quarters !== 270) f.problems.push(`a save's 3 quarter turns stood the piece at ${quarters}°`);
  if (!written.includes('"angles"') || written.includes('"turns"')) f.problems.push(`kept again as ${written}`);
  G.profile.decorShown = { spots: { [SPOT]: id }, at: Date.now(), v: 2 };
  saveProfile(G.profile);
  home.showHomeDecor(decor.arrangementOf(G.profile), true, decor.turnsOf(G.profile));
  const own = angleShown(id, SPOT);
  f.lines.push(`a save from before turns: the ${id} stands at ${own}°`);
  if (own !== decor.facingOf(id)) f.problems.push('a save from before turns showed a piece turned');
}

/** The curio the card is read with: one with a front to tell (a bust, an owl, an idol, a box: none round) that fits
 *  the spot read at every turn. */
function curioToTurn(): DecorId {
  const fronted: DecorId[] = ['bust', 'owl', 'idol', 'musicBox', 'helm', 'snuffBox'];
  const turns = [...Array(360 / STEP).keys()].map((k) => k * STEP);
  const everyWay = (id: DecorId): boolean => turns.every((degrees) => home.turnFits(id, SPOT, degrees));
  return fronted.find(everyWay) ?? fronted[0];
}

/** A curio turned on its spot: the room's word on every turn, then the spot's card. */
export async function turnRead(lab: Lab, f: Findings, canary: boolean): Promise<void> {
  if (!home.turnToward || !decor.angleOf) {
    f.lines.push('this commit has no free curio turns');
    f.problems.push('this commit has no free curio turns');
    return;
  }
  const kept = { decor: G.profile.decor, decorShown: G.profile.decorShown };
  await goInto(lab, 'home');
  const caught: TurnCanaries = { overReach: fitsRead(f, canary), dead: false, unsaved: false, kept: false,
    beside: false };
  const id = curioToTurn();
  const other = DECOR_IDS.find((d) => d !== id && d !== 'circlet')!;
  arranged([id, other], id);
  if (!await openedAt(lab)) {
    f.problems.push(`the spot's card never opened at ${SPOT}`);
  } else {
    // (read once its cards' pictures have come and the camera has come to its shot)
    await lab.step(SETTLE * 4);
    const drag = await dragRead(lab, f, id, other, SPOT, canary);
    caught.dead = drag.dead;
    caught.unsaved = drag.unsaved;
    caught.kept = await swappedResets(lab, f, id, other, canary);
    await screensRead(lab, f, other, SPOT);
    await lab.step(1, () => ({ keys: ['escape'] }));
    await lab.step(SETTLE);
    caught.beside = await othersRead(lab, f, id, canary);
  }
  oldSavesRead(f, id);
  G.profile.decor = kept.decor;
  G.profile.decorShown = kept.decorShown;
  saveProfile(G.profile);
  home.showHomeDecor(decor.arrangementOf(G.profile), true, decor.turnsOf(G.profile));
  if (!canary) return;
  const said = (hit: boolean): string => (hit ? 'caught' : 'missed');
  f.lines.push(`canaries: a piece past its fit ${said(caught.overReach)}, a dead drag ${said(caught.dead)}, a turn `
    + `dropped from the save ${said(caught.unsaved)}, a turn kept through a swap ${said(caught.kept)}, the shown `
    + `spot's piece alone taken ${said(caught.beside)}`);
  if (!caught.overReach || !caught.dead || !caught.unsaved || !caught.kept || !caught.beside) {
    f.problems.push('canary: a planted fault went unseen');
  }
}
