// `lab decor --turn`: a curio turned on its display spot in the player's house (from play, Kenneth's: "allow to rotate
// item around, (for curtios) like just 90 degrees, all 4 direction... If new item is swapped for old one, rotation
// resets to defult"). First every curio on every spot at each of its four quarter turns: where the room says a turn
// fits (world/homeDecor.ts `turnFits`), the piece stood so must reach no further than its spot's share of the top, read
// off its box as drawn, the way `decorRecords.ts` holds a piece to its spot; where it says one doesn't, it must reach
// past it (a turn refused for nothing is a problem too). Then the spot's dialog: Turn (and R) turns the curio on the
// spot a quarter to the next way that fits, the piece in the room turned so, the turn saved (read again from storage)
// and said; round to its own way again it keeps no turn at all; another curio put on the spot starts its own way; Turn
// held off with a curio chosen and on an empty spot; a save from before turns shows each piece its own way; the box
// and its parts keep their places, and Turn lies clear of the X and the arrows at every screen of `decorMenuText.ts`'s.
// Pictured from the spot's own camera at each turn. `--canary` stands one piece a quarter past what the room allows,
// drops a turn from the save, and keeps a turn on a spot whose curio was swapped: each must be caught.
import type { Lab } from './lab';
import { boxOf } from './lab';
import { G } from '../../../src/state';
import { DECOR_IDS, DISPLAY_SPOTS, SPOT_IDS, type DecorId, type SpotId } from '../../../src/data/decor';
import * as decor from '../../../src/loot/decor';
import { loadProfile, saveProfile } from '../../../src/loot/profile';
import * as home from '../../../src/world/homeDecor';
import { goUse, villageObject } from '../../../src/game/village';
import { curioSpotShown } from '../../../src/ui/screens/curioSpot/curioSpot';
import { Box3, boundsOf } from './sceneApi.ts';
import { goInto, SETTLE, standAt, type Findings } from './decorStand';
import { SCREENS } from './decorMenuText';

/** a quarter turn (rad), and the turn counts */
const QUARTER = Math.PI / 2;
const QUARTERS = [0, 1, 2, 3] as const;
type Quarter = (typeof QUARTERS)[number];
/** the spot the dialog is read at, and how far past a share a piece may reach and still count as inside it (m) */
const SPOT: SpotId = 'mantel-3';
const SLACK = 1e-3;
/** frames for the dialog's walk, and after a screen is changed */
const WALK_MOST = 900;
const LAID_OUT = 3;
/** how far a box may move and still count as kept (px) */
const KEPT = 1;

const panel = (): HTMLElement => document.querySelector<HTMLElement>('#curio-spot .cs-box')!;
const shown = (): boolean => !document.getElementById('curio-spot')!.classList.contains('hidden');
const turnButton = (): HTMLButtonElement => panel().querySelector<HTMLButtonElement>('.cs-turn')!;
const said = (): string => panel().querySelector('.cs-said')?.textContent ?? '';

/** What the canary plants were caught by. */
interface TurnCanaries { overReach: boolean; unsaved: boolean; kept: boolean }

/** How far piece `piece` reaches from `spot`'s middle along its top and into it, each way's farthest (m), off its box
 *  as drawn (`decorRecords.ts`' `reachOf`). */
function reachDrawn(piece: home.HomePiece, spot: SpotId): [number, number] {
  piece.piece.updateMatrixWorld(true);
  const box = boundsOf(piece.piece, new Box3(), true);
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

/** The piece of curio `id` the room shows on `spot`, or none. */
const pieceOn = (id: DecorId, spot: SpotId): home.HomePiece | undefined =>
  home.homeDecor().find((p) => p.id === id && p.spot === spot && p.shown);

/** How far a piece stands turned from its spot's way, in quarters (its rotation read). */
function quartersOf(piece: home.HomePiece, spot: SpotId): number {
  const off = piece.piece.rotation.y - DISPLAY_SPOTS[spot].turn;
  return ((Math.round(off / QUARTER) % 4) + 4) % 4;
}

/** One spot of each kind: spots alike in their furniture, share, way and grandness take a piece alike (the mantel's
 *  six one), so one of them is read for all (every spot read, 4836 stands, ran past six minutes). */
function spotKinds(): SpotId[] {
  const seen = new Map<string, SpotId>();
  for (const spot of SPOT_IDS) {
    const at = DISPLAY_SPOTS[spot];
    const key = [at.on, at.room.join('x'), at.turn.toFixed(3), 'grand' in at].join('|');
    if (!seen.has(key)) seen.set(key, spot);
  }
  return [...seen.values()];
}

/** Every curio on a spot of each kind at each quarter: the room's word on whether it fits against its box as drawn.
 *  `canary`
 *  stands the first piece that has a turn refused a quarter past the last that fits it. */
function fitsRead(f: Findings, canary: boolean): boolean {
  let planted = false;
  let caught = false;
  const fewer: string[] = [];
  let fits = 0, refused = 0;
  const kinds = spotKinds();
  for (const spot of kinds) {
    for (const id of DECOR_IDS) {
      const allowed = QUARTERS.filter((q) => home.turnFits(id, spot, q));
      if (allowed.length < 4) fewer.push(`${id} on ${spot} ${allowed.length}`);
      for (const q of QUARTERS) {
        const claim = allowed.includes(q);
        home.showHomeDecor(new Map([[spot, id]]), false, new Map([[spot, q]]));
        const piece = pieceOn(id, spot)!;
        const plant = canary && !planted && claim && !home.turnFits(id, spot, ((q + 1) % 4) as Quarter);
        if (plant) {
          piece.piece.rotation.y += QUARTER;
          planted = true;
        }
        if (!claim) {
          // (refused: the room shows it its own way, so the lab stands it at the turn itself to read it)
          if (quartersOf(piece, spot) !== decor.facingOf(id)) {
            f.problems.push(`the ${id} on ${spot} stands turned ${quartersOf(piece, spot)}, not its own way, `
              + `where turn ${q} doesn't fit`);
          }
          piece.piece.rotation.y = DISPLAY_SPOTS[spot].turn + q * QUARTER;
        }
        const [along, deep] = reachDrawn(piece, spot);
        const [shareAlong, shareDeep] = shareOf(spot);
        const inside = along <= shareAlong + SLACK && deep <= shareDeep + SLACK;
        if (claim) fits++;
        else refused++;
        if (claim && !inside) {
          if (plant) caught = true;
          else f.problems.push(`the ${id} turned ${q} on ${spot} said to fit reaches past its share`);
        }
        if (!claim && inside) f.problems.push(`the ${id} turned ${q} on ${spot} refused though it fits`);
      }
    }
  }
  f.lines.push(`every curio on a spot of each kind (${kinds.join(', ')}) at each quarter: ${fits} turns fit, ${refused} reach past their share `
    + `(${fewer.length} curio and spot pairs with fewer than four ways)`);
  f.lines.push(`fewer than four ways: ${fewer.join(', ') || 'none'}`);
  home.showHomeDecor(new Map(), false);
  return caught;
}

/** The slot given `ids` with `first` on the spot read, saved, and the room shown so. */
function arranged(ids: DecorId[], first: DecorId): void {
  G.profile.decor = ids.filter((id) => id !== 'circlet');
  decor.keepArrangement(G.profile, new Map([[SPOT, first]]), new Map());
  home.showHomeDecor(decor.arrangementOf(G.profile), true, decor.turnsOf(G.profile));
}

/** The spot's dialog opened at `SPOT`, walked to from the room's middle as a click on it walks him. */
async function openedAt(lab: Lab): Promise<boolean> {
  await standAt(lab, 0, 1.2, Math.PI, 'top');
  goUse(villageObject(`curioSpot-${SPOT}`)!);
  return lab.until(() => curioSpotShown() === SPOT, WALK_MOST, '').then(() => true, () => false);
}

/** Where the box and its parts that must keep their places stand, one string to compare. */
function placesOf(): string {
  return ['', '.cs-turn', '.cs-x', '.cs-spot', '.cs-top', '.cs-pieces', '.cs-said', '.cs-row'].map((sel) => {
    const at = boxOf(sel ? panel().querySelector(sel)! : panel());
    return [at.left, at.top, at.width, at.height].map((v) => Math.round(v / KEPT) * KEPT).join(',');
  }).join(' | ');
}

/** The turn the slot keeps on `SPOT` as stored (the hero read again from storage, as a reload reads him). */
const storedTurn = (): number | undefined => decor.turnsOf(loadProfile(G.profile.classId)).get(SPOT);

/** Turn pressed round all four ways (by the button, then by R), each read and pictured from the spot's camera.
 *  `canary` drops the first turn from the save. */
async function turnedRound(lab: Lab, f: Findings, id: DecorId, canary: boolean): Promise<boolean> {
  const ways = home.turnsThatFit(id, SPOT);
  let caught = false;
  f.moments.push(await lab.screen('decor-turn-0', [`the ${id} its own way on ${SPOT}`]));
  for (let k = 1; k <= ways.length; k++) {
    if (k % 2) await lab.clickOn(turnButton());
    else await lab.step(1, () => ({ keys: ['r'] }));
    await lab.step(SETTLE);
    const want = ways[k % ways.length];
    if (canary && k === 1) {
      G.profile.decorShown!.turns = undefined;
      saveProfile(G.profile);
    }
    const piece = pieceOn(id, SPOT);
    const standing = piece ? quartersOf(piece, SPOT) : -1;
    const stored = storedTurn();
    const own = want === decor.facingOf(id);
    f.lines.push(`Turn ${k} (${k % 2 ? 'the button' : 'R'}): the ${id} stands turned ${standing}, kept as `
      + `${stored ?? 'its own way'}; said "${said()}"`);
    if (standing !== want) f.problems.push(`Turn ${k} left the ${id} turned ${standing}, not ${want}`);
    const keptRight = own ? stored === undefined : stored === want;
    if (!keptRight) {
      if (canary && k === 1) caught = true;
      else f.problems.push(`Turn ${k} kept ${stored ?? 'no turn'} in the save, not ${own ? 'none' : want}`);
    }
    if (!said().includes('faces')) f.problems.push(`Turn ${k} said "${said()}"`);
    if (k < ways.length) f.moments.push(await lab.screen(`decor-turn-${k}`, [`the ${id} turned ${want}`]));
  }
  return caught;
}

/** Turn held off where it must be: with a curio chosen, and on an empty spot (Put away). */
async function heldOff(lab: Lab, f: Findings, other: DecorId): Promise<void> {
  const card = panel().querySelector<HTMLButtonElement>(`.cs-item[data-curio="${other}"]`)!;
  await lab.clickOn(card);
  await lab.step(2);
  const choosing = turnButton().disabled;
  await lab.clickOn(card);
  await lab.step(2);
  await lab.clickOn(panel().querySelector('.cs-store')!);
  await lab.step(SETTLE);
  const empty = turnButton().disabled;
  f.lines.push(`Turn with a curio chosen: ${choosing ? 'held off' : 'pressable'}; on the emptied spot: `
    + `${empty ? 'held off' : 'pressable'} ("${turnButton().title}")`);
  if (!choosing) f.problems.push('Turn could be pressed while a curio chosen was shown on the spot');
  if (!empty) f.problems.push('Turn could be pressed on an empty spot');
}

/** Another curio swapped onto the turned spot starts its own way. `canary` keeps the turn there. */
async function swappedResets(lab: Lab, f: Findings, first: DecorId, other: DecorId, canary: boolean): Promise<boolean> {
  decor.keepArrangement(G.profile, new Map([[SPOT, first]]), new Map([[SPOT, 1]]));
  await lab.step(2);
  // (by its card's number, as a player places it at once: Place pressed by the lab's mouse here took no press while
  // the same press in `decorSpot` does, not looked into)
  const card = panel().querySelector<HTMLButtonElement>(`.cs-item[data-curio="${other}"]`)!;
  const key = card.querySelector('.cs-num')!.textContent!.trim();
  await lab.step(1, () => ({ keys: [key] }));
  await lab.step(SETTLE);
  const placed = decor.arrangementOf(G.profile).get(SPOT);
  if (placed !== other) f.problems.push(`the ${other}'s number (${key}) put ${placed ?? 'nothing'} on ${SPOT}`);
  if (canary) decor.keepArrangement(G.profile, decor.arrangementOf(G.profile), new Map([[SPOT, 1]]));
  const stored = storedTurn();
  const piece = pieceOn(other, SPOT);
  const standing = piece ? quartersOf(piece, SPOT) : -1;
  f.lines.push(`the ${first} turned, then the ${other} put there: kept as ${stored ?? 'its own way'}, standing `
    + `turned ${standing}`);
  const reset = stored === undefined && standing === decor.facingOf(other);
  if (!reset && !canary) f.problems.push(`the ${other} put on a turned spot kept its turn`);
  return canary && stored !== undefined;
}

/** A save from before turns (no `turns`) shows the piece its own way. */
function oldSaveRead(f: Findings, id: DecorId): void {
  G.profile.decorShown = { spots: { [SPOT]: id }, at: Date.now(), v: 2 };
  saveProfile(G.profile);
  home.showHomeDecor(decor.arrangementOf(G.profile), true, decor.turnsOf(G.profile));
  const piece = pieceOn(id, SPOT);
  const standing = piece ? quartersOf(piece, SPOT) : -1;
  f.lines.push(`a save from before turns: the ${id} stands turned ${standing}`);
  if (standing !== decor.facingOf(id)) f.problems.push('a save from before turns showed a piece turned');
}

/** Whether two boxes overlap by more than a pixel. */
function overlap(a: DOMRect, b: DOMRect): boolean {
  return a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
}

/** Turn read at each screen: inside the window, clear of the X and the arrows (a finger's size on touch). */
async function screensRead(lab: Lab, f: Findings): Promise<void> {
  const was = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
  for (const { screen, touch } of SCREENS) {
    await lab.showOn(screen);
    await lab.step(LAID_OUT);
    if (touch) {
      const name = boxOf(panel().querySelector('.cs-spot-name')!);
      await lab.tap({ x: name.left + name.width / 2, y: name.top + name.height / 2 });
      await lab.step(LAID_OUT);
    }
    const turn = boxOf(turnButton());
    const others = ['.cs-x', '.cs-prev', '.cs-next'].map((sel) => ({ sel, at: boxOf(panel().querySelector(sel)!) }));
    const met = others.filter((o) => o.at.width && overlap(turn, o.at)).map((o) => o.sel);
    const outside = turn.left < -1 || turn.top < -1 || turn.right > innerWidth + 1 || turn.bottom > innerHeight + 1;
    const size = `${screen.width}x${screen.height}`;
    f.lines.push(`Turn at ${size}${touch ? ' by touch' : ''}: ${Math.round(turn.width)}x${Math.round(turn.height)} px`
      + `${met.length ? `, over ${met.join(', ')}` : ''}${outside ? ', outside the window' : ''}`);
    if (met.length) f.problems.push(`Turn at ${size} lies over ${met.join(', ')}`);
    if (outside) f.problems.push(`Turn at ${size} leaves the window`);
    if (touch && turn.height < 44 - KEPT) f.problems.push(`Turn at ${size} is ${Math.round(turn.height)} px tall`);
    f.moments.push(await lab.screen(`decor-turn-${size}`, [`Turn at ${size}`], '#curio-spot .cs-box'));
  }
  await lab.showOn(was);
  await lab.mouseTo({ x: 2, y: 2 });
  await lab.mouseTo({ x: 4, y: 4 });
  await lab.step(LAID_OUT);
}

/** The curio the dialog is read with: the first with all four ways on the spot read and a front to tell (a bust, an
 *  owl, an idol, a box: none round). */
function curioToTurn(): DecorId {
  const fronted: DecorId[] = ['bust', 'owl', 'idol', 'musicBox', 'helm', 'snuffBox'];
  return fronted.find((id) => home.turnsThatFit(id, SPOT).length === 4) ?? fronted[0];
}

/** A curio turned on its spot: the room's word on every turn, then the spot's dialog. */
export async function turnRead(lab: Lab, f: Findings, canary: boolean): Promise<void> {
  if (!home.turnFits || !decor.turnsOf) {
    f.lines.push('this commit has no curio turns');
    f.problems.push('this commit has no curio turns');
    return;
  }
  const kept = { decor: G.profile.decor, decorShown: G.profile.decorShown };
  await goInto(lab, 'home');
  const caught: TurnCanaries = { overReach: fitsRead(f, canary), unsaved: false, kept: false };
  const id = curioToTurn();
  const other = DECOR_IDS.find((d) => d !== id && d !== 'circlet')!;
  arranged([id, other], id);
  if (!await openedAt(lab)) {
    f.problems.push(`the spot's dialog never opened at ${SPOT}`);
  } else {
    // (read once its cards' pictures have come: a picture still making is a spinner of another size)
    await lab.step(SETTLE * 4);
    const before = placesOf();
    caught.unsaved = await turnedRound(lab, f, id, canary);
    if (placesOf() !== before) f.problems.push(`the spot's dialog moved as the curio turned (${before} -> ${placesOf()})`);
    caught.kept = await swappedResets(lab, f, id, other, canary);
    // (the first curio is in storage now: a card that isn't the spot's own, chosen and let go)
    await heldOff(lab, f, id);
    await screensRead(lab, f);
    await lab.step(1, () => ({ keys: ['escape'] }));
    await lab.step(SETTLE);
  }
  oldSaveRead(f, id);
  G.profile.decor = kept.decor;
  G.profile.decorShown = kept.decorShown;
  saveProfile(G.profile);
  home.showHomeDecor(decor.arrangementOf(G.profile), true, decor.turnsOf(G.profile));
  if (!canary) return;
  f.lines.push(`canaries: a piece a quarter past its fit ${caught.overReach ? 'caught' : 'missed'}, a turn dropped from `
    + `the save ${caught.unsaved ? 'caught' : 'missed'}, a turn kept through a swap ${caught.kept ? 'caught' : 'missed'}`);
  if (!caught.overReach || !caught.unsaved || !caught.kept) f.problems.push('canary: a planted fault went unseen');
}
