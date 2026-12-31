// `lab village`'s items dragged with a real mouse (from play, on main: "when dragging weapon into off hand it
// freezes", "dragging weapon from main hand to inventory freezes too", "these drag rectangles stayed after closing
// inventory"): at the chest, what the hero wears in a slot is dragged to the stash and comes off, a stash item is
// dragged onto its slot and goes on, and no drag's picture is left on the screen after either. The kit plays HTML's
// drag and drop from the pointer's own events (`src/ui/kit/forward.ts`), and it told a drop with the data of a drag
// it had already let go: the drop threw, nothing landed and the picture stayed. `canary` lets the worn item go on
// its own slot, which must be read as still worn, and holds every frame of its swaps, each read as past its limit.
import { middleOf } from './lab';
import type { Lab, PagePoint } from './lab';
import { G } from '../../../src/state';
import { input, overPanels } from '../../../src/core/input';
import { makeItem } from '../../../src/loot/items';
import { equipItem } from '../../../src/loot/profile';
import { CLASSES } from '../../../src/data/classes';
import { CHEST } from '../../../src/data/village';
import { faceCamera, saveCamera, settleCamera } from '../../../src/core/renderer';
import { groundHeight } from '../../../src/world/ground';
import { project } from '../../../src/ui/floaters';
import { openPanels, renderMenu } from '../../../src/ui/menus';
import { clearGround, dropPreview, groundDrops } from '../../../src/game/groundItems';
import { drawFrame, pixelLight, type Canvas } from './light';
import { LAYERS, layer } from '../../../src/ui/kit/panelLayers';
import { perfClock } from '../../../src/ui/perfHud';
import { picturesLoaded } from '../../../src/ui/kit/svgArt';
import { PIPELINES } from '../../../src/engine/pipelinesAside';
import { viewBy } from './villageHallCull';
import {
  CELL_LEAST_PX, cellsInOrder, dragged, FRAME_MOST_MS, leastSlowest, MADE_AGAIN, overEveryTime, PANELS_MOST, PULL,
  realNow, rightClicked, timedSaid, timeFrames, type DropTimed,
} from './villageDragTimed';
import type { LightsChecked } from './villageLights';
import type { Slot } from '../../../src/types';

/** the frames the panels are given to show the filled stash before a drag */
const SETTLE = 12;
/** how many items the inventory holds while it's dragged in: a player's late in a save (54 of 60 in the report,
 *  when the stash was one store), with a slot free for the worn item taken off and one for the shield a two-hander
 *  puts back (a full inventory takes nothing: with one free, the right click took nothing off and timed that) */
const STASH_HELD = 38;

/** The stash filled to `STASH_HELD` with items of the hero's class; the items added, to take out after. */
function fillStash(): Set<string> {
  const added = new Set<string>();
  const cls = CLASSES[G.profile.classId];
  while (G.profile.inventory.length < STASH_HELD) {
    const item = makeItem({ rarity: 'magic', ilvl: 5, cls });
    G.profile.inventory.push(item);
    added.add(item.id);
  }
  return added;
}

/** The first slot the hero wears something in. */
function wornSlot(): Slot {
  const worn = Object.entries(G.profile.equipped).find(([, item]) => item);
  if (!worn) throw new Error('lab: village: the hero wears nothing to drag');
  return worn[0] as Slot;
}

/** The page's element at `selector`, which must be there. */
function part(selector: string): HTMLElement {
  const found = document.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`lab: village: no ${selector} on the page`);
  return found;
}

/** The pictures of drags on the screen now: none once a drag is over. */
function dragPictures(): number {
  return layer(LAYERS.drag).inside.length;
}

/** A real right press at `at`, held and let go: whether the game took it as a press on the world (the button down
 *  for it, as a skill's key is read). */
async function rightPressTaken(lab: Lab, at: PagePoint): Promise<boolean> {
  await lab.mouseDown(at, 'right');
  const taken = input.mouse.right;
  await lab.mouseUp(at, 'right');
  await lab.step(2);
  return taken;
}

/** A place on the screen with none of the UI's panels under it (css px). */
function worldPoint(): PagePoint {
  const tried: [number, number][] = [[0.2, 0.5], [0.1, 0.35], [0.3, 0.7], [0.15, 0.8]];
  const spot = tried.find(([across, down]) => !overPanels.at(innerWidth * across, innerHeight * down));
  if (!spot) throw new Error('lab: village: no place on the screen clear of the panels to press');
  return { x: innerWidth * spot[0], y: innerHeight * spot[1] };
}

/**
 * A right click on what the hero wears and on an inventory item, at the chest (from play: "when using right click to
 * remove/add, it says can only cast skills in training yard, we need to suppress that here"): each is the panels',
 * taking the item off into the inventory and wearing it again (a right click on a stored piece wears it; Shift moves
 * it between the stores at the chest, since 57146eb86), and the game takes neither as a press on the world, which
 * casts or says where skills are cast. `canary` presses on the world, which must be read as taken.
 */
export async function rightClickIsPanels(lab: Lab, canary: boolean): Promise<LightsChecked> {
  await viewBy(lab, 'top');
  const slot = wornSlot();
  const item = G.profile.equipped[slot]!;
  const slotAt = `.eslot[data-slot="${slot}"]`;
  openPanels('chest');
  await lab.step(SETTLE);
  try {
    if (canary) {
      const taken = await rightPressTaken(lab, worldPoint());
      const line = `a right press on the world: ${taken ? 'taken by the game' : 'not taken'}`;
      return { lines: [line], problems: [], caught: taken, moments: [] };
    }
    const offTaken = await rightPressTaken(lab, middleOf(part(slotAt)));
    const cameOff = !G.profile.equipped[slot];
    // (the piece taken off, by its own id: the first stored piece of its slot may be another)
    const back = document.querySelector<HTMLElement>(`#inventory .sitem[data-item="${item.id}"]`);
    const onTaken = back ? await rightPressTaken(lab, middleOf(back)) : false;
    const wornAgain = G.profile.equipped[slot]?.id === item.id;
    const said = (taken: boolean): string =>
      taken ? 'taken by the game as a press on the world' : "the panels' alone";
    const line =
      `a right click on the worn ${slot}: ${cameOff ? 'came off' : 'still worn'}, ${said(offTaken)}; ` +
      `on it in the inventory: ${wornAgain ? 'worn again' : 'not worn'}, ${said(onTaken)}`;
    const fine = cameOff && wornAgain && !offTaken && !onTaken;
    return { lines: [line], problems: fine ? [] : [line], caught: null, moments: [] };
  } finally {
    const stored = [...G.profile.inventory, ...G.profile.stash].some((one) => one.id === item.id);
    if (G.profile.equipped[slot]?.id !== item.id && stored) {
      equipItem(G.profile, item.id, slot);
    }
    openPanels(null);
  }
}

/** the swaps of a round, as they're said */
const SWAPS = ['taken off', 'put on', 'right-click off', 'right-click on'] as const;
/** how long the canary holds every frame (ms) */
const CANARY_HOLD_MS = 40;

/** A round of swaps in one slot: what it did and how each was timed (null: nothing there to swap). */
interface SwapRound {
  timed: Record<typeof SWAPS[number], DropTimed | null>;
  cameOff: boolean;
  wentOn: boolean;
  /** whether the right click took it off (null: nothing worn to click) */
  clickedOff: boolean | null;
  /** the drag's pictures left on the screen after each drag */
  leftAfterOff: number;
  leftAfterOn: number;
  /** the items the inventory held between the two */
  held: number;
}

/** The first piece for `slot` in the inventory that can be dragged. */
const storedFor = (slot: Slot): HTMLElement | null =>
  document.querySelector<HTMLElement>(`#inventory .sitem[data-slot="${slot}"][draggable="true"]`);

/** What the hero wears in `slot` taken off and put back on, by a drag and then by a right click, each timed. */
async function swapRound(lab: Lab, slot: Slot): Promise<SwapRound> {
  const slotAt = `.eslot[data-slot="${slot}"]`;
  const worn = G.profile.equipped[slot];
  const off = await dragged(lab, middleOf(part(slotAt)), middleOf(part('#inventory')));
  // (by its id: let go on a stored piece of its slot, the two swap, that one worn in its place, since b50aba123)
  const cameOff = G.profile.equipped[slot]?.id !== worn?.id;
  const leftAfterOff = dragPictures();
  const held = G.profile.inventory.length;
  const back = storedFor(slot);
  const on = back ? await dragged(lab, middleOf(back), middleOf(part(slotAt))) : null;
  const nowWorn = G.profile.equipped[slot];
  // (a two-hander dragged onto a shield-bearer puts the shield back into the stash, keeping stash.length equal)
  const wentOn = on !== null && Boolean(nowWorn) && !G.profile.inventory.some((one) => one.id === nowWorn!.id);
  const leftAfterOn = dragPictures();
  // (steady-state right-click off and on: the exact action from play that dropped 144 Hz to 70–115 fps)
  const rightOff = nowWorn ? await rightClicked(lab, middleOf(part(slotAt))) : null;
  const clickedOff = nowWorn ? !G.profile.equipped[slot] : null;
  const rightBack = storedFor(slot);
  const rightOn = rightBack ? await rightClicked(lab, middleOf(rightBack)) : null;
  const timed = { 'taken off': off, 'put on': on, 'right-click off': rightOff, 'right-click on': rightOn };
  return { timed, cameOff, wentOn, clickedOff, leftAfterOff, leftAfterOn, held };
}

/** The swaps made in a round, and again while one of them has held a frame past its limit every time
 *  (`villageDragTimed.ts`). */
async function swapRounds(lab: Lab, slot: Slot): Promise<SwapRound[]> {
  const rounds = [await swapRound(lab, slot)];
  const overStill = (): boolean => SWAPS.some((swap) => overEveryTime(rounds.map((round) => round.timed[swap])));
  while (overStill() && rounds.length <= MADE_AGAIN) rounds.push(await swapRound(lab, slot));
  return rounds;
}

/** What's wrong with one swap of the rounds made, its frames judged by the quickest making of it. */
function swapWrong(swap: typeof SWAPS[number], rounds: readonly SwapRound[]): string[] {
  const problems: string[] = [];
  const makings = rounds.map((round) => round.timed[swap]);
  const [timed] = makings;
  if (!timed) return problems;
  if (overEveryTime(makings)) {
    problems.push(`an item ${swap} held a frame ${leastSlowest(makings).toFixed(1)} ms or more each of `
      + `${makings.length} times (${timed.parts}), ${FRAME_MOST_MS} at most`);
  }
  if (timed.removed > PANELS_MOST) {
    problems.push(`an item ${swap} had ${timed.removed} panels taken away and made again, `
      + `${PANELS_MOST} at most (the stash's cells and equipment slots kept in place)`);
  }
  if (timed.cells < STASH_HELD || timed.outOfOrder > 0) {
    problems.push(`an item ${swap} left ${timed.outOfOrder} of the stash's ${timed.cells} cells drawn `
      + 'out of their order');
  }
  if (timed.collapsed > 0) {
    problems.push(`an item ${swap} left ${timed.collapsed} of the stash's ${timed.cells} cells collapsed `
      + `under ${CELL_LEAST_PX} px`);
  }
  return problems;
}

/** The canary: the worn item let go on its own slot must be read as still worn, and swaps with every frame held
 *  `CANARY_HOLD_MS` as past their limit each time. */
async function dragCanary(lab: Lab, slot: Slot, itemId: string): Promise<LightsChecked> {
  const worn = middleOf(part(`.eslot[data-slot="${slot}"]`));
  await dragged(lab, worn, { x: worn.x + PULL, y: worn.y });
  const cameOff = G.profile.equipped[slot]?.id !== itemId;
  const hold = (): void => {
    const until = realNow() + CANARY_HOLD_MS;
    while (realNow() < until) { /* the page held, as slow work of the game's own holds it */ }
  };
  lab.beforeFrame.push(hold);
  let rounds: SwapRound[];
  try {
    rounds = await swapRounds(lab, slot);
  } finally {
    lab.beforeFrame.splice(lab.beforeFrame.indexOf(hold), 1);
  }
  const over = SWAPS.filter((swap) => overEveryTime(rounds.map((round) => round.timed[swap])));
  const line = `the worn ${slot} let go on its own slot: ${cameOff ? 'came off' : 'still worn'}; every frame held `
    + `${CANARY_HOLD_MS} ms: ${over.length} of ${SWAPS.length} swaps past their limit each of ${rounds.length} times`;
  return { lines: [line], problems: [], caught: !cameOff && over.length === SWAPS.length, moments: [] };
}

/** What the hero wears dragged to the stash and a stash item dragged onto its slot, each landing, no picture left. */
export async function itemsDragged(lab: Lab, canary: boolean): Promise<LightsChecked> {
  await viewBy(lab, 'top');
  const slot = wornSlot();
  const item = G.profile.equipped[slot]!;
  const filled = fillStash();
  const madeBefore = PIPELINES.made;
  openPanels('chest');
  renderMenu();
  await lab.step(SETTLE);
  // (let the 54 newly-created stash item SVGs finish decoding and painting so the idle chest baseline is truly settled)
  await picturesLoaded();
  await lab.step(4);
  const madeOpening = PIPELINES.made - madeBefore;
  // (the frames' parts timed by the browser's clock: the lab's stands still within a frame)
  const clock = perfClock.now;
  perfClock.now = realNow;
  try {
    if (canary) return await dragCanary(lab, slot, item.id);
    const opened = cellsInOrder();
    const idle = await timeFrames(lab);
    const rounds = await swapRounds(lab, slot);
    const [{ timed, cameOff, wentOn, leftAfterOff, leftAfterOn, held }] = rounds;
    const madeDragging = PIPELINES.made - madeBefore - madeOpening;
    const line = `the worn ${slot} dragged to the stash: ${cameOff ? 'came off' : 'still worn'}, `
      + `${leftAfterOff} of the drag's pictures left; a stash ${slot} dragged onto its slot: `
      + `${wentOn ? 'went on' : timed['put on'] ? 'stayed in the stash' : 'none in the stash to drag'}, `
      + `${leftAfterOn} left`;
    const fine = cameOff && wentOn && leftAfterOff === 0 && leftAfterOn === 0;
    const lines = [
      line,
      `the stash holding ${held} items`,
      `idle chest frame: median ${idle.median.toFixed(1)} ms, slowest ${idle.slowest.toFixed(1)} ms (${idle.parts})`,
      ...SWAPS.flatMap((swap) => rounds.flatMap(({ timed: made }, k) =>
        (made[swap] ? [`${swap}${k ? ', made again' : ''}: ${timedSaid(made[swap])}`] : []))),
      `pipelines made: ${madeOpening} opening the chest, ${madeDragging} by the drops`,
    ];
    const problems = fine ? [] : [line];
    if (rounds.some((round) => round.clickedOff === false)) {
      problems.push(`a right click on the worn ${slot} took nothing off, so its frames say nothing`);
    }
    if (opened.cells < STASH_HELD || opened.outOfOrder > 0 || opened.collapsed > 0) {
      problems.push(`opening the chest left ${opened.outOfOrder} of the stash's ${opened.cells} cells out of order `
        + `and ${opened.collapsed} collapsed under ${CELL_LEAST_PX} px`);
    }
    for (const swap of SWAPS) problems.push(...swapWrong(swap, rounds));
    // (pictured after both drops: a cell made while the sheet held what was shown must show once it lets go)
    const after = await lab.screen('the stash after an item taken off and put on', []);
    return { lines, problems, caught: null, moments: [after] };
  } finally {
    perfClock.now = clock;
    G.profile.inventory = G.profile.inventory.filter((one) => !filled.has(one.id));
    // (the hero as he was: the item he wore back on him, whatever a drag put there)
    if (G.profile.equipped[slot]?.id !== item.id && G.profile.inventory.some((one) => one.id === item.id)) {
      equipItem(G.profile, item.id, slot);
    }
    openPanels(null);
  }
}

/** Peak luminance gain (after − before) in a CSS-px box around world `(x,
 * y, z)`, proving additive VFX actually drew. */
function fxGlowAt(before: Canvas, after: Canvas, x: number, y: number, z: number, radiusPx = 42): number {
  const s = project(x, y, z);
  if (s.behind) return 0;
  const cx = Math.round((s.x / innerWidth) * (after.width - 1));
  // (`Canvas.pixels` reads from the bottom row up)
  const cy = Math.round((1 - s.y / innerHeight) * (after.height - 1));
  const rx = Math.max(4, Math.round((radiusPx / innerWidth) * after.width));
  const ry = Math.max(4, Math.round((radiusPx / innerHeight) * after.height));
  let peak = 0;
  for (let row = Math.max(0, cy - ry); row <= Math.min(after.height - 1, cy + ry); row += 2) {
    for (let col = Math.max(0, cx - rx); col <= Math.min(after.width - 1, cx + rx); col += 2) {
      const at = (row * after.width + col) * 4;
      const gain = pixelLight(after, at) - pixelLight(before, at);
      if (gain > peak) peak = gain;
    }
  }
  return peak;
}

/** A real-mouse drag from `from` to `to`, waiting two frames for the drop to settle. */
async function dragDrop(lab: Lab, from: PagePoint, to: PagePoint): Promise<void> {
  await lab.mouseDown(from);
  await lab.mouseTo({ x: from.x + PULL, y: from.y });
  await lab.mouseTo({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 });
  await lab.mouseTo(to);
  await lab.mouseUp(to);
  await lab.step(4);
}

/**
 * Stash and equipped items dragged out onto the game field with a real mouse show a world-space landing preview ghost
 * while held, then arc through the air and land with visible shard/glow/beam FX at the previewed spot — including on
 * the elevated terrace by the stash chest and on subsequent drops after clearing the floor + switching view (catching
 * `draws.ts` dropping an `InstancedMesh` whose `count` transitioned 0 → >0). Dropping over a non-accepting part of the
 * panel keeps the item in the stash and clears the preview. `canary` blocks canvas drops so the check must catch it.
 */
export async function itemsDroppedToFloor(lab: Lab, canary: boolean): Promise<LightsChecked> {
  await viewBy(lab, 'top');
  clearGround();
  // (stand by the stash chest on the terrace facing north — the player's actual spot when dragging from stash/chest)
  const chestX = CHEST.x, chestZ = CHEST.z + 0.9;
  const savedPos = G.player.pos.clone(), savedFacing = G.player.facing;
  const restoreCam = saveCamera();
  G.player.place(savedPos.clone().set(chestX, groundHeight(chestX, chestZ), chestZ), Math.PI);
  faceCamera(Math.PI);
  settleCamera(G.player.pos);
  await lab.step(12);
  const slot = wornSlot();
  const worn = G.profile.equipped[slot]!;
  const cls = CLASSES[G.profile.classId];
  const stashItem = makeItem({ rarity: 'epic', ilvl: 5, cls });
  const keepItem = makeItem({ rarity: 'magic', ilvl: 5, cls });
  G.profile.inventory.push(stashItem, keepItem);
  const blockDrop = (e: Event): void => {
    if (e.target === G.renderer.domElement) e.stopImmediatePropagation();
  };
  if (canary) document.addEventListener('dragover', blockDrop, true);
  try {
    openPanels('chest');
    renderMenu();
    await lab.step(SETTLE);
    const floor = { x: innerWidth * 0.42, y: innerHeight * 0.58 };
    const panelHead = middleOf(part('.stash-head'));
    // (1) stash item dropped over a non-accepting part of the panel stays in the stash
    const keepAt = `#inventory .sitem[data-slot="${keepItem.slot}"][draggable="true"]`;
    const keepCell = document.querySelector<HTMLElement>(keepAt);
    if (!keepCell) throw new Error('lab: village: no stash item to drag onto panel header');
    const stashBeforePanel = G.profile.inventory.length;
    await dragDrop(lab, middleOf(keepCell), panelHead);
    const stayedOnPanel = G.profile.inventory.length === stashBeforePanel && groundDrops().length === 0
      && dragPictures() === 0 && !dropPreview();
    // (2) hold stash item mid-drag over the terrace: preview ghost appears, clears over panel, reappears on floor
    const cleanChest = drawFrame(lab);
    const firstCell = document.querySelector<HTMLElement>('#inventory .sitem[draggable="true"]');
    if (!firstCell) throw new Error('lab: village: no stash item to drag onto floor');
    const stashCountBefore = G.profile.inventory.length;
    G.player.walkTo = null;
    const fromCell = middleOf(firstCell);
    await lab.mouseDown(fromCell);
    await lab.mouseTo({ x: fromCell.x + PULL, y: fromCell.y });
    await lab.mouseTo(floor);
    await lab.step(6);
    const pvHeld = dropPreview();
    const previewPic = canary ? null : await lab.screen('drop preview ghost held on terrace', []);
    const previewGain = pvHeld
      ? fxGlowAt(cleanChest, drawFrame(lab), pvHeld.x, groundHeight(pvHeld.x, pvHeld.z) + 0.34, pvHeld.z)
      : 0;
    // moving back over the panel header clears the preview; returning to the floor restores it
    await lab.mouseTo(panelHead);
    await lab.step(2);
    const previewClearedOnPanel = !dropPreview();
    await lab.mouseTo(floor);
    await lab.step(2);
    const pvBeforeDrop = dropPreview();
    await lab.mouseUp(floor);
    await lab.step(12);
    const previewClearedOnDrop = !dropPreview();
    const stashDropped = G.profile.inventory.length === stashCountBefore - 1 && groundDrops().length === 1;
    const walked = Boolean(G.player.walkTo);
    const leftAfterStash = dragPictures();
    if (canary) {
      const line = `canary (canvas dragover blocked): preview ${pvHeld ? 'shown' : 'absent'}, stash item ` +
        `${stashDropped ? 'dropped' : 'stayed in stash'}`;
      return { lines: [line], problems: [], caught: !stashDropped && !pvHeld, moments: [] };
    }
    const drop1 = groundDrops()[0];
    const landedAtPreview = Boolean(
      pvBeforeDrop && drop1 && Math.hypot(drop1.x - pvBeforeDrop.x, drop1.z - pvBeforeDrop.z) < 0.05
    );
    const onTerrace1 = Boolean(drop1 && groundHeight(drop1.x, drop1.z) >= 1.5);
    const midAirPic = await lab.screen('terrace drop 1 mid-air', []);
    await lab.step(40);
    const landed1Gain = drop1
      ? fxGlowAt(cleanChest, drawFrame(lab), drop1.x, groundHeight(drop1.x, drop1.z) + 0.34, drop1.z)
      : 0;
    const landed1Pic = await lab.screen('terrace drop 1 landed', []);
    // (3) clear floor (count -> 0) + view switch (frameKey change), then drop worn item in Inventory (I) mode:
    //     proves shard/glow/beam redraw cleanly after InstancedMesh count 0 -> >0 and stay clear of the hall wall
    clearGround();
    openPanels(null);
    await viewBy(lab, 'third');
    await viewBy(lab, 'top');
    faceCamera(Math.PI);
    settleCamera(G.player.pos);
    openPanels('inventory');
    await lab.step(SETTLE);
    const cleanInv = drawFrame(lab);
    await dragDrop(lab, middleOf(part(`.eslot[data-slot="${slot}"]`)), { x: innerWidth * 0.48, y: innerHeight * 0.48 });
    const wornDropped = !G.profile.equipped[slot] && groundDrops().some((d) => d.item.id === worn.id);
    const leftAfterWorn = dragPictures();
    await lab.step(45);
    const drop2 = groundDrops()[0];
    const landed2Gain = drop2
      ? fxGlowAt(cleanInv, drawFrame(lab), drop2.x, groundHeight(drop2.x, drop2.z) + 0.34, drop2.z)
      : 0;
    const landed2Pic = await lab.screen('terrace drop 2 after clear+viewSwitch', []);
    const line =
      `drag to floor: preview ${pvHeld ? `shown (+${previewGain.toFixed(2)} lum)` : 'missing'} ` +
      `(panel clear ${previewClearedOnPanel ? 'ok' : 'stuck'}, drop clear ${previewClearedOnDrop ? 'ok' : 'stuck'}), ` +
      `stash ${stashDropped ? 'dropped' : 'stayed'} (${landedAtPreview ? 'at preview' : 'drifted'}, ` +
      `${onTerrace1 ? 'terrace' : 'off-terrace'}, +${landed1Gain.toFixed(2)} lum, ${leftAfterStash} ghosts, ` +
      `${walked ? 'walked' : 'no walk'}), worn after clear+viewSwitch ${wornDropped ? 'dropped' : 'stayed'} ` +
      `(+${landed2Gain.toFixed(2)} lum, ${leftAfterWorn} ghosts), over panel header ` +
      `${stayedOnPanel ? 'kept' : 'dropped'}`;
    const problems: string[] = [];
    if (!stayedOnPanel) problems.push('dropping over panel header did not keep item in stash');
    if (!pvHeld || previewGain < 0.05)
      problems.push(`drop preview ghost not visible while dragging (+${previewGain.toFixed(3)} lum)`);
    if (!previewClearedOnPanel || !previewClearedOnDrop)
      problems.push('drop preview ghost stayed visible after leaving floor or dropping');
    if (!stashDropped || walked || leftAfterStash > 0)
      problems.push('stash drag to floor failed or left ghost / started walk');
    if (!landedAtPreview) problems.push('drop did not land at the previewed location');
    if (!onTerrace1) problems.push('terrace drop raycast missed the terrace height');
    if (landed1Gain < 0.08) problems.push(`drop 1 landed FX not visible (+${landed1Gain.toFixed(3)} lum)`);
    if (!wornDropped || leftAfterWorn > 0) problems.push('worn item drag to floor in I mode failed');
    if (landed2Gain < 0.04)
      problems.push(`drop 2 FX missing after clear + view switch (+${landed2Gain.toFixed(3)} lum)`);
    return {
      lines: [line],
      problems,
      caught: null,
      moments: [...(previewPic ? [previewPic] : []), midAirPic, landed1Pic, landed2Pic],
    };
  } finally {
    if (canary) document.removeEventListener('dragover', blockDrop, true);
    clearGround();
    G.player.walkTo = null;
    G.player.place(savedPos, savedFacing);
    restoreCam();
    G.profile.inventory = G.profile.inventory.filter((one) => one.id !== stashItem.id && one.id !== keepItem.id);
    if (!G.profile.equipped[slot]) {
      G.profile.equipped[slot] = worn;
      G.player.recomputeStats(G.profile.equipped);
    }
    openPanels(null);
    renderMenu();
  }
}
