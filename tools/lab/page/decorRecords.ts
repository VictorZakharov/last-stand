// `lab decor`'s house of records: the curios on the room's own furniture (`src/world/homeDecor.ts`, its display spots
// `DISPLAY_SPOTS` in `src/data/decor.ts`) and the placement menu (`src/ui/screens/curios/`). The piece bought stands on
// its own spot and no other shows. Every piece owned: the first `DISPLAY_MOST` stand on their spots, the rest in
// storage; each one shown rests on its spot's top by its lowest point, its middle on the spot's, within the spot's
// share of the top, furniture under every corner of it (rays down at its corners meet the top, nothing else first),
// every part of it on another down to its holder, none in another and none near a trophy's place. The menu opened by E
// at the curios lectern: a curio from storage put on a spot sends what was
// there to storage, kept in the profile as saved
// and shown in the room; a curio from storage onto an empty spot with the most shown is refused and said; Put away
// stores one. Pictured: the room from above, the mantel, each bookcase's top and the desk walking up and from above,
// the menu, each piece shown close up.
import { Box3, Mesh, Node, Raycaster, Vec3, boundsOf } from './sceneApi.ts';
import { boxOf, elementUnder, middleOf, realWait, revealOf, type Lab } from './lab';
import { G } from '../../../src/state';
import { DECOR, DECOR_IDS, DISPLAY_MOST, DISPLAY_SPOTS, type DecorId, type SpotId } from '../../../src/data/decor';
import { furnitureDressed } from './decorFurniture';
import { LEDGER } from '../../../src/data/houses/records';
import { loadProfile, saveProfile } from '../../../src/loot/profile';
import { arrangementOf, decorOf, keepArrangement, placed } from '../../../src/loot/decor';
import { labelSays, objectNear, villageObject } from '../../../src/game/village';
import { spotAvailable } from '../../../src/furniture/world/furniture';
import { homeDecor, showHomeDecor, unmergedPiece, type HomePiece } from '../../../src/world/homeDecor';
import { countedFrame } from './villageHallCull';
import { shot, type Aim } from './decorShots';
import { lectersRead } from './decorLecterns';
import { menuListsRead, poolRead } from './decorPool';
import { menuTextRead, mouseBack, tappedIn, turnTo } from './decorMenuText';
import { answerReplace, replaceRead } from './decorReplace';
import { stoneToneRead } from './decorTone';
import { goInto, SETTLE, standAt, type Findings } from './decorStand';
import { autoAndNames } from './decorAuto';
import { caseShelvesRead } from './decorCaseShelves';
import { builtRoom } from './roomFrame';

/** how far a piece's foot may stand off its spot's top, and how far apart two parts may be and still rest one on the
 *  other (m) */
const ON_SPOT = 0.002;
const TOUCHING = 0.0015;
/** a ray down at a piece's corner: how far in from the corner, and how far over the top it may first meet something */
const CORNER_IN = 0.012;
const UNDER = 0.004;
/** the least a piece stands from a trophy's place (m), and how far the canary lifts one off its spot */
const CLEAR_OF_TROPHIES = 1.0;
const LIFTED = 0.05;
/** a close-up's least distance from a piece's middle (m), its distance for each metre of the piece's size, the way back
 *  to its camera from before the piece and from over it (in the piece's frame: +z its front), its field of view */
const CLOSE = 0.32;
const CLOSE_PER_SIZE = 2.6;
/** the sheet of every piece: a closer frame */
const SHEET_PER_SIZE = 1.9;
const CLOSE_FROM = new Vec3(0, 0.45, 1);
const CLOSE_OVER = new Vec3(0, 1.8, 0.7);
/** the sheet's third view: before it and off to its right, as a player walking up to it sees it */
const CLOSE_QUARTER = new Vec3(0.75, 0.45, 0.75);
/** and from its side, level: a neck's length and a ring's band read in profile */
const CLOSE_SIDE = new Vec3(1, 0.15, 0);
/** the sheet's fourth: as a player standing in the room sees it, from a few paces before it at a man's eye */
const ROOM_VIEW = { from: new Vec3(0.3, 0.75, 1), distance: 1.8, fov: 50 };
const CLOSE_FOV = 35;
/** where the hero stands to see the room from above (by its door, facing in) */
const TOP_STAND = { at: [0, 2.6] as [number, number], facing: Math.PI };

/** Every mesh's world box under `root`. */
function boxesOf(root: Node): Box3[] {
  root.updateMatrixWorld(true);
  const boxes: Box3[] = [];
  root.traverse((part) => {
    if ((part as Mesh).isMesh) boxes.push(boundsOf(part));
  });
  return boxes;
}

/**
 * How many parts of piece `id` (built unmerged, a mesh a part) rest on nothing: parts whose boxes touch are joined, and
 * every part must join the one at its foot.
 */
export function hangingParts(id: DecorId): number {
  const built = unmergedPiece(id);
  if (!built) throw new Error('lab: decor: the house of records has no curios built');
  const boxes = boxesOf(built);
  const joined = new Set<number>();
  boxes.forEach((box, i) => {
    if (box.min.y <= ON_SPOT) joined.add(i);
  });
  for (let grew = true; grew;) {
    grew = false;
    boxes.forEach((box, i) => {
      if (joined.has(i)) return;
      const grown = box.clone().expandByScalar(TOUCHING);
      if ([...joined].some((j) => grown.intersectsBox(boxes[j]))) {
        joined.add(i);
        grew = true;
      }
    });
  }
  return boxes.length - joined.size;
}

/** Whether `object` and all over it are shown. */
function shownAll(object: Node): boolean {
  for (let o: Node | null = object; o; o = o.parent) if (!o.visible) return false;
  return true;
}

/** Whether `object` is `group` or within it. */
function within(object: Node, group: Node): boolean {
  for (let o: Node | null = object; o; o = o.parent) if (o === group) return true;
  return false;
}

/** How many of rays down at `box`'s four corners (a little in) and its middle meet, first of what's shown and not the
 *  piece, something within `UNDER` of `top`: furniture under the piece where it stands. */
function cornersOnTop(piece: Node, box: Box3, top: number): number {
  const room = G.arena.shownGroup();
  room.updateMatrixWorld(true);
  const xs = [box.min.x + CORNER_IN, box.max.x - CORNER_IN];
  const zs = [box.min.z + CORNER_IN, box.max.z - CORNER_IN];
  const points = [...xs.flatMap((x) => zs.map((z) => [x, z])), [(xs[0] + xs[1]) / 2, (zs[0] + zs[1]) / 2]];
  return points.filter(([x, z]) => {
    const ray = new Raycaster(new Vec3(x, box.max.y + 0.01, z), new Vec3(0, -1, 0), 0, 1);
    const hit = ray.intersectObject(room, true).find((h) => shownAll(h.object) && !within(h.object, piece));
    return !!hit && Math.abs(hit.point.y - top) <= UNDER;
  }).length;
}

/** How far a piece reaches from its spot's middle along the top and into it, each way's farthest (m): its box against
 *  the spot's middle, turned by the spot's turn (a lopsided piece, an open case's lid, reaches further one way). */
function reachOf(box: Box3, spot: readonly [number, number, number], turn: number): [number, number] {
  const xs = [box.min.x - spot[0], box.max.x - spot[0]].map(Math.abs);
  const zs = [box.min.z - spot[2], box.max.z - spot[2]].map(Math.abs);
  // (a spot turned off the room's axes, the table's ring: the box's farthest each way, both against the spot's reach)
  if (Math.abs(Math.sin(turn * 2)) >= 0.05) return [Math.max(...xs, ...zs), Math.max(...xs, ...zs)];
  const across = Math.abs(Math.cos(turn)) > 0.5;
  return across ? [Math.max(...xs), Math.max(...zs)] : [Math.max(...zs), Math.max(...xs)];
}

/** One piece shown on its spot read: its lines, and its problems. */
function pieceRead(f: Findings, p: HomePiece, spot: SpotId, trophyAt: Vec3[]): Box3 {
  const at = DISPLAY_SPOTS[spot];
  p.piece.updateMatrixWorld(true);
  const box = boundsOf(p.piece, new Box3(), true);
  const off = box.min.y - at.at[1];
  const middle = box.getCenter(new Vec3());
  const [along, deep] = reachOf(box, at.at, at.turn);
  const onTop = cornersOnTop(p.piece, box, at.at[1]);
  const hanging = hangingParts(p.id);
  const nearest = Math.min(...trophyAt.map((t) => t.distanceTo(middle)));
  const cm = (m: number): string => (m * 100).toFixed(1);
  f.lines.push(
    `${p.id} on ${spot}: ${(off * 1000).toFixed(1)} mm off its top, reaching ${cm(along)} cm along it and ` +
      `${cm(deep)} into it of the spot's ${cm(at.room[0] / 2)} and ${cm(at.room[1] / 2)}, ${
        onTop
      } of 5 rays on the top, ` +
      `${hanging} parts hanging, ${nearest.toFixed(2)} m from a trophy`
  );
  if (Math.abs(off) > ON_SPOT) f.problems.push(`the ${p.id} stands ${(off * 1000).toFixed(1)} mm off its spot`);
  const square = Math.abs(Math.sin(at.turn * 2)) < 0.05;
  const [shareAlong, shareDeep] = square ? [at.room[0] / 2, at.room[1] / 2]
    : [Math.hypot(...at.room) / 2, Math.hypot(...at.room) / 2];
  if (along > shareAlong + 1e-3 || deep > shareDeep + 1e-3) {
    f.problems.push(`the ${p.id} reaches past ${spot}'s share of its top`);
  }
  if (onTop < 5) f.problems.push(`the ${p.id} on ${spot} has furniture under ${onTop} of its 5 points`);
  if (hanging) f.problems.push(`the ${p.id} has ${hanging} parts resting on nothing`);
  if (nearest < CLEAR_OF_TROPHIES) f.problems.push(`the ${p.id} stands ${nearest.toFixed(2)} m from a trophy`);
  return box;
}

/** Each piece as the room has it against `want` (the arrangement it should show): shown where it should be and
 *  hidden otherwise, no more than the most shown, and with `rest`, each shown one read where it stands. */
function piecesRead(f: Findings, want: ReadonlyMap<SpotId, DecorId>, rest: boolean): void {
  const trophyAt = (builtRoom('home').trophyPlaces?.() ?? []).map((t) => t.at);
  const pieces = homeDecor();
  const shown = pieces.filter((p) => p.piece.visible);
  const wantOf = new Map([...want].map(([spot, id]) => [id, spot]));
  if (shown.length > DISPLAY_MOST) f.problems.push(`${shown.length} curios shown, more than ${DISPLAY_MOST}`);
  const boxes: { id: DecorId; box: Box3 }[] = [];
  for (const p of pieces) {
    const spot = wantOf.get(p.id) ?? null;
    if (p.piece.visible !== !!spot) f.problems.push(`the ${p.id} is ${p.piece.visible ? 'shown' : 'hidden'} wrongly`);
    if (spot && p.spot !== spot) f.problems.push(`the ${p.id} stands on ${p.spot ?? 'nothing'}, not ${spot}`);
    if (rest && p.piece.visible && p.spot) boxes.push({ id: p.id, box: pieceRead(f, p, p.spot, trophyAt) });
  }
  for (const [i, a] of boxes.entries()) {
    for (const b of boxes.slice(i + 1)) {
      if (a.box.intersectsBox(b.box)) f.problems.push(`the ${a.id} and the ${b.id} stand in each other`);
    }
  }
}

/** The room counted from above by its door with the hero hidden, so two states differ by the curios alone. */
async function counted(lab: Lab, f: Findings, state: string): Promise<string> {
  await standAt(lab, TOP_STAND.at[0], TOP_STAND.at[1], TOP_STAND.facing, 'top');
  G.player.obj.visible = false;
  await lab.step(SETTLE);
  const frame = countedFrame(lab);
  G.player.obj.visible = true;
  await lab.step(2);
  f.moments.push(await lab.screen(`decor-records-top-${state}`));
  return `${frame.draws} draws and ${frame.triangles} triangles`;
}

/** The furniture the curios stand on, each from a step back walking up to it and from over it: where it looks at, and
 *  the way back from there to the camera (into the room), each inside the room. */
const FURNITURE: Record<string, { at: [number, number, number]; back: [number, number, number]; distance: number }> = {
  mantel: { at: [3.79, 1.6, 0.25], back: [-1, 0.35, 0], distance: 2.3 },
  'bookcase by the door': { at: [-4.41, 2.75, 1.9], back: [1, 0.45, 0], distance: 1.9 },
  'bookcase by the trophies': { at: [-4.41, 2.75, -1.7], back: [1, 0.45, 0], distance: 1.9 },
  desk: { at: [3.95, 0.86, 2.2], back: [-1, 0.9, 0], distance: 1.3 },
  'round table': { at: [-4.1, 1.0, 0.1], back: [1, 0.7, 0.25], distance: 1.9 },
  'open shelf': { at: [-4.4, 0.95, -3.0], back: [1, 0.12, 0.05], distance: 1.7 },
  'stack by the bests': { at: [-4.0, 0.45, -0.75], back: [1, 0.6, -0.2], distance: 1.3 },
  'stack by the trophies': { at: [3.2, 0.45, -3.0], back: [-0.3, 0.6, 1], distance: 1.3 },
};

/** the furniture added for the curios (the round table, the open shelf, the stacks), pictured dressed and bare */
const NEW_FURNITURE = ['round table', 'open shelf', 'stack by the bests', 'stack by the trophies'] as const;

/** where the hero stands to look at the mantel and at the bookcase by the door over the shoulder (the room's frame),
 *  and what he looks at */
const WALKED_UP: Record<string, { stand: [number, number]; at: [number, number] }> = {
  mantel: { stand: [1.7, 1.1], at: [3.79, 0.25] },
  bookcase: { stand: [-2.4, 0.4], at: [-4.41, 1.9] },
};

/** The mantel and the bookcase by the door over the shoulder, as the player sees them walking up. */
async function walkedUp(lab: Lab, f: Findings, state: string): Promise<void> {
  for (const [name, { stand, at }] of Object.entries(WALKED_UP)) {
    await standAt(lab, stand[0], stand[1], Math.atan2(at[0] - stand[0], at[1] - stand[1]), 'third');
    f.moments.push(
      await lab.screen(`decor-records-third-${name}-${state}`, [`walking up to the ${name}, over the shoulder`])
    );
  }
}

/** Each piece of furniture pictured walking up to it and from over it. */
export function furniturePictured(lab: Lab, f: Findings, state: string, only?: readonly string[]): void {
  for (const [name, { at, back, distance }] of Object.entries(FURNITURE)) {
    if (only && !only.includes(name)) continue;
    const middle = new Vec3(...at);
    const level = new Vec3(...back);
    const over = new Vec3(back[0] * 0.45, 1.6, back[2] * 0.45);
    const aims: Record<string, Aim> = {
      'walking up': { at: middle, from: level, distance, fov: 50 },
      'from above': { at: middle, from: over, distance, fov: 50 },
    };
    f.moments.push(shot(lab, `decor-records-${name.replace(/ /g, '-')}-${state}`, [`the ${name}, ${state}`], aims));
  }
}

/** the two lecterns of the house of records: each one's middle (the room's frame, over its desk) and where its
 *  reader stands (the curios lectern's data/decor.ts `ARRANGE_AT`, the ledger's data/houses/records.ts) */
/** where the great ledger's reader stands: its own `stand`, or, on a tree from before it had one (main, under `--ab`),
 *  a step before it as it stood in the room's middle */
const LEDGER_SEEN: { x: number; z: number; stand?: readonly [number, number] } = LEDGER;
const LEDGER_READER: [number, number] = LEDGER_SEEN.stand
  ? [...LEDGER_SEEN.stand]
  : [LEDGER_SEEN.x, LEDGER_SEEN.z + 1.3];
const LECTERNS: Record<string, { at: [number, number, number]; reader: [number, number] }> = {
  'curios lectern': { at: [-3.7, 1.05, 2.0], reader: [-2.6, 2.0] },
  'great ledger': { at: [LEDGER.x, 1.15, LEDGER.z], reader: LEDGER_READER },
};

/** Each lectern from a step behind where its reader stands, a little over him, from his eyes and from straight above:
 *  its book's two pages, as he reads them. */
function lecternsPictured(lab: Lab, f: Findings): void {
  const aims: Record<string, Aim> = {};
  for (const [name, { at, reader }] of Object.entries(LECTERNS)) {
    const back = new Vec3(reader[0] - at[0], 0, reader[1] - at[2]).normalize();
    aims[`${name} over the shoulder`] = { at: new Vec3(...at), from: back.clone().setY(0.75), distance: 1.5, fov: 45 };
    aims[`${name} from his eyes`] = { at: new Vec3(...at), from: back.clone().setY(0.55), distance: 0.9, fov: 40 };
    aims[`${name} from above`] = {
      at: new Vec3(...at),
      from: back.clone().multiplyScalar(0.3).setY(1),
      distance: 1.3,
      fov: 40,
    };
  }
  f.moments.push(
    shot(lab, 'decor-lecterns', ['the curios lectern and the great ledger: the open books, as read'], aims)
  );
}

/** Each piece shown close up, framed on its middle from before it and from over it, turned as it stands. */
function closeUps(lab: Lab, f: Findings): void {
  for (const p of homeDecor().filter((piece) => piece.piece.visible)) {
    const box = boundsOf(p.piece, new Box3(), true);
    const at = box.getCenter(new Vec3());
    const size = box.getSize(new Vec3());
    const distance = Math.max(CLOSE, Math.max(size.x, size.y, size.z) * CLOSE_PER_SIZE);
    const turn = p.piece.rotation.y;
    const turned = (v: Vec3): Vec3 => v.clone().applyAxisAngle(new Vec3(0, 1, 0), turn);
    f.moments.push(shot(lab, `decor-close-${p.id}`, [DECOR[p.id].name], {
      front: { at, from: turned(CLOSE_FROM), distance, fov: CLOSE_FOV },
      above: { at, from: turned(CLOSE_OVER), distance, fov: CLOSE_FOV },
    }));
  }
}

const menu = (): HTMLElement => document.getElementById('curios')!;
const menuShown = (): boolean => !menu().classList.contains('hidden');
const said = (): string => menu().querySelector('.cu-said')?.textContent ?? '';

/** Curio `id`'s card in the menu (its button). */
function cardOf(id: DecorId): HTMLElement {
  const found = menu().querySelector<HTMLElement>(`.cu-line[data-curio="${id}"] .cu-item`);
  if (!found) throw new Error(`lab: decor: the menu has no card for the ${id}`);
  return found;
}

/** Spot `spot`'s marker in the menu's room. */
function markerOf(spot: SpotId): HTMLElement {
  const found = menu().querySelector<HTMLElement>(`.cu-marker[data-spot="${spot}"]`);
  if (!found) throw new Error(`lab: decor: the menu's room has no marker for ${spot}`);
  return found;
}

/** A curio then a spot chosen in the menu, as a player clicks them (a phone's tabs turned as they need). */
async function moveIn(lab: Lab, piece: DecorId, spot: SpotId): Promise<void> {
  await turnTo(lab, 'pieces', false);
  await lab.clickOn(cardOf(piece));
  await lab.step(2);
  await turnTo(lab, 'spots', false);
  await lab.clickOn(markerOf(spot));
  await lab.step(SETTLE);
  // (a filled spot asks first: Replace, as the player answers it; decorReplace.ts reads the warning itself)
  await answerReplace(lab, true);
}

/** the frames the kit takes to lay out again what changed (a scroll) */
const LAID_OUT = 3;

/** A point on the room's first wall's top left corner, bare of markers (css px). */
function cornerOf(): { x: number; y: number } {
  const wall = boxOf(menu().querySelector<HTMLElement>('.cu-wall')!);
  return { x: wall.left + 3, y: wall.top + 3 };
}

/** how many moves a drag takes from its card to its marker, past the menu's few px before a press is a drag */
const DRAG_MOVES = 6;

/** Curio `piece`'s card dragged by the mouse onto `spot`'s marker and let go. `blocked` lets the
 *  card go on bare wall, as a drop that finds no marker under it. */
async function dragOnto(lab: Lab, piece: DecorId, spot: SpotId, blocked: boolean): Promise<void> {
  revealOf(cardOf(piece));
  revealOf(markerOf(spot));
  await lab.step(LAID_OUT);
  const from = middleOf(cardOf(piece));
  // (blocked: let go on the room's bare corner, as a drop that finds no marker under it)
  await lab.mouseDown(from);
  // A press can change the input layout. Aim at the marker as drawn during the drag.
  let to = blocked ? cornerOf() : middleOf(markerOf(spot));
  for (let i = 1; i <= DRAG_MOVES; i++) {
    if (!blocked) to = middleOf(markerOf(spot));
    const t = i / DRAG_MOVES;
    await lab.mouseTo({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t });
    await lab.step(1);
  }
  const ghost = !!menu().querySelector('.cu-ghost');
  const lit = markerOf(spot).classList.contains('over');
  const hit = elementUnder(to.x, to.y)?.className;
  await lab.mouseUp(to);
  await lab.step(SETTLE);
  await answerReplace(lab, true);
  menu().dataset.labDrag = `${ghost ? 'ghost' : 'no ghost'}, ${lit ? 'lit' : `unlit over ${hit} at ${to.x},${to.y}`}`;
}

/**
 * A stored curio's card dragged onto a held spot's marker (from Kenneth's round 16: "also allow dragging a card onto a
 * marker on desktop"): its picture follows the mouse, the marker under it lit, and let go there the curio stands on it,
 * saved, what was there to storage; one dragged and let go over bare wall changes nothing. `canary` lets the card go
 * on bare wall in the marker's place.
 */
async function dragRead(lab: Lab, f: Findings, canary: boolean): Promise<void> {
  const now = spotsNow(DECOR_IDS[0]);
  const piece = now.stored[0];
  const before = JSON.stringify([...arrangementOf(G.profile)]);
  await dragOnto(lab, piece, now.held, canary);
  const saved = arrangementOf(loadProfile(G.profile.classId));
  const left = !!menu().querySelector('.cu-ghost') || menu().classList.contains('dragging');
  f.lines.push(`the ${piece} dragged onto ${now.held} (${menu().dataset.labDrag}): `
    + `${saved.get(now.held) === piece ? 'put there' : 'not put there'}, said "${said()}"`);
  if (saved.get(now.held) !== piece) f.problems.push(`the ${piece} dragged onto ${now.held} wasn't put there`);
  if (!menu().dataset.labDrag!.startsWith('ghost')) f.problems.push('a card dragged showed no picture under the mouse');
  if (left) f.problems.push('the dragged card\'s picture stayed after it was let go');
  // (dragged to the room's corner, over no marker, and let go: nothing changes)
  const after = JSON.stringify([...arrangementOf(G.profile)]);
  const other = spotsNow(DECOR_IDS[0]).stored[0];
  const corner = cornerOf();
  const from = middleOf(cardOf(other));
  await lab.mouseDown(from);
  for (let i = 1; i <= DRAG_MOVES; i++) {
    await lab.mouseTo({
      x: from.x + ((corner.x - from.x) * i) / DRAG_MOVES,
      y: from.y + ((corner.y - from.y) * i) / DRAG_MOVES,
    });
    await lab.step(1);
  }
  await lab.mouseUp(corner);
  await lab.step(SETTLE);
  const kept = JSON.stringify([...arrangementOf(G.profile)]) === after;
  f.lines.push(`the ${other} dragged to bare wall and let go: ${kept ? 'nothing moved' : 'the arrangement changed'}`);
  if (!kept) f.problems.push('a card let go over no marker changed the arrangement');
  if (before === after && !canary) f.problems.push('the drag changed nothing to check');
  const dragged = `the ${DECOR[piece].name} dragged onto ${DISPLAY_SPOTS[now.held].name}`;
  f.moments.push(await lab.screen('decor-menu-dragged', [dragged], '#curios .cu-box'));
}

/** Whether the menu's box lies within the window. */
function menuWithinWindow(): boolean {
  const box = boxOf(menu().querySelector('.cu-box')!);
  return box.left >= -1 && box.top >= -1 && box.right <= innerWidth + 1 && box.bottom <= innerHeight + 1;
}

/** How far into the nudge's glow its picture is taken (ms of the browser's time: its animation runs on the page's
 *  own clock), about its brightest (`NUDGE_MS`' 0.3). */
const NUDGE_SEEN_MS = 300;

/**
 * An empty spot clicked with no curio chosen (Kenneth's round 9: "should be more clear that you need to click item
 * ... first"): nothing moved, the line said asks for a curio first, the curios' column lit (its glow's animation
 * running), the step to take now the curios' and the box its size. `canary` takes the words and the glow back as the
 * click lands.
 */
async function chooseFirstRead(lab: Lab, f: Findings, canary: boolean, size: DOMRect): Promise<void> {
  const empty = spotsNow(DECOR_IDS[0]).empty;
  if (!empty) {
    f.problems.push('the curios menu had no empty spot to click with no curio chosen');
    return;
  }
  const before = JSON.stringify([...arrangementOf(G.profile)]);
  await turnTo(lab, 'spots', false);
  await lab.clickOn(markerOf(empty));
  const glow = menu().querySelector<HTMLElement>('.cu-nudge')!;
  if (canary) {
    menu().querySelector('.cu-said')!.textContent = '';
    glow.getAnimations().forEach((a) => a.cancel());
  }
  const lit = glow.getAnimations().some((a) => a.playState === 'running');
  const stepNow = menu().querySelector('.cu-col-pieces')!.classList.contains('now');
  const moved = JSON.stringify([...arrangementOf(G.profile)]) !== before;
  f.lines.push(
    `the menu: ${empty}'s marker clicked with no curio chosen: said "${said()}", the curios' cards ` +
      `${lit ? 'lit' : 'not lit'}, step 1 ${stepNow ? 'lit' : 'not lit'}, ` +
      `${moved ? 'the arrangement changed' : 'nothing moved'}`
  );
  if (!/choose a curio first/i.test(said()))
    f.problems.push(`a spot clicked first didn't ask for a curio: "${said()}"`);
  if (!lit) f.problems.push("a spot clicked first left the curios' column unlit");
  if (!stepNow) f.problems.push("the curios' step isn't lit with none chosen");
  if (moved) f.problems.push('an empty spot clicked with no curio chosen changed the arrangement');
  const box = boxOf(menu().querySelector('.cu-box')!);
  if (Math.abs(box.width - size.width) > 1 || Math.abs(box.height - size.height) > 1) {
    f.problems.push('the curios menu changed its size as it asked for a curio first');
  }
  await realWait(NUDGE_SEEN_MS);
  f.moments.push(await lab.screen('decor-menu-choose-first', ['an empty spot clicked first: asked for a curio'],
    '#curios .cu-box'));
  await chooseFirstTapped(lab, f, empty);
}

/** The same asked by a finger's tap on the empty spot's marker (touch mode, its markers a finger's size), then the
 *  mouse back. The page is put in touch mode first, as a phone's player's is: the first tap of all switches it, and the
 *  room is drawn again for a finger after its click, so the marker tapped is read where it stands then. */
async function chooseFirstTapped(lab: Lab, f: Findings, empty: SpotId): Promise<void> {
  await tappedIn(lab);
  menu().querySelector('.cu-said')!.textContent = '';
  await turnTo(lab, 'spots', true);
  const marker = markerOf(empty);
  revealOf(marker);
  await lab.step(LAID_OUT);
  const at = boxOf(marker);
  await lab.tap({ x: at.left + at.width / 2, y: at.top + at.height / 2 });
  await lab.step(2);
  const touch = document.body.classList.contains('touch');
  const lit = menu().querySelector<HTMLElement>('.cu-nudge')!.getAnimations().some((a) => a.playState === 'running');
  const size = boxOf(markerOf(empty)).width;
  const tip = menu().querySelector('.cu-peek:not(.hidden) .cu-peek-head')?.textContent ?? '';
  f.lines.push(`the menu by touch: ${empty}'s marker tapped with no curio chosen: said "${said()}", the cards `
    + `${lit ? 'lit' : 'not lit'}, markers ${Math.round(size)} px ${touch ? '(touch mode)' : '(not in touch mode)'}`
    + `, its card says "${tip}"`);
  if (!/choose a curio first/i.test(said())) f.problems.push(`a spot tapped first didn't ask for a curio: "${said()}"`);
  if (!lit) f.problems.push('a spot tapped first left the curios\' column unlit');
  if (tip !== DISPLAY_SPOTS[empty].name) f.problems.push(`a marker tapped showed "${tip}", not its spot's name`);
  await realWait(NUDGE_SEEN_MS);
  f.moments.push(await lab.screen('decor-menu-choose-first-touch', ['tapped first, on touch: asked for a curio'],
    '#curios .cu-box'));
  await mouseBack(lab);
}

/** The room's display spots with no curio in `shown`, but a table's top the hero hasn't stood in the room. */
const emptySpots = (shown: ReadonlyMap<SpotId, DecorId>): SpotId[] =>
  (Object.keys(DISPLAY_SPOTS) as SpotId[]).filter((spot) => !shown.has(spot) && spotAvailable(spot));

/** The first spot holding a curio other than `not`, and an empty spot, in the arrangement now. */
function spotsNow(not: DecorId): { held: SpotId; empty: SpotId | null; stored: DecorId[] } {
  const shown = arrangementOf(G.profile);
  const held = [...shown].find(([, id]) => id !== not)![0];
  const empty = emptySpots(shown)[0] ?? null;
  // (a special curio, Hollis's Circlet, is in the menu only once its hunt is done: never one of these)
  const stored = DECOR_IDS.filter((id) => !DECOR[id].special && ![...shown.values()].includes(id));
  return { held, empty, stored };
}

/**
 * The menu opened by E at the curios lectern and used: a stored curio put on a held spot (its curio to storage, kept as
 * saved, shown in the room); a stored curio onto an empty spot with the most shown, refused and said; Put away; the
 * size of its box the same throughout. `canary` puts the saved arrangement back after the move.
 */
async function menuUsed(lab: Lab, f: Findings, canary: boolean): Promise<void> {
  const o = villageObject('homeCurios')!;
  await standAt(lab, o.stand[0], o.stand[1], Math.atan2(o.at[0] - o.stand[0], o.at[1] - o.stand[1]), 'third');
  if (objectNear() !== o) f.problems.push(`at the curios lectern the object near is ${objectNear()?.id ?? 'none'}`);
  const says = labelSays(o).says;
  f.lines.push(`at the curios lectern: "${says}"`);
  if (!says.includes('Arrange Homestead')) f.problems.push(`the curios lectern's prompt says "${says}"`);
  f.moments.push(await lab.screen('decor-lectern-third', ['at the curios lectern, over the shoulder']));
  await lab.step(1, () => ({ keys: ['e'] }));
  await lab.step(SETTLE);
  await lab.clickOn(document.querySelector('#homeBook [data-page=curios]')!);
  await lab.step(SETTLE);
  if (!menuShown()) {
    f.problems.push('E at the curios lectern opened no menu');
    return;
  }
  if (!menuWithinWindow()) f.problems.push('the curios menu leaves the window');
  const size = boxOf(menu().querySelector('.cu-box')!);
  await menuListsRead(lab, f, canary);
  await menuTextRead(lab, f, canary);
  await lab.mouseTo({ x: 2, y: 2 });
  await lab.step(2);
  f.moments.push(await lab.screen('decor-menu', ['the curios menu as it opens'], '#curios .cu-box'));
  await chooseFirstRead(lab, f, canary, size);
  // (a stored curio onto a held spot: what was there goes to storage)
  // (the dagger out of storage where it's there: every piece owned at once leaves it stored)
  const first = spotsNow(DECOR_IDS[0]);
  const piece = first.stored.includes('dagger') ? 'dagger' : first.stored[0];
  const before = arrangementOf(G.profile).get(first.held)!;
  const savedBefore = JSON.stringify(G.profile.decorShown ?? null);
  await moveIn(lab, piece, first.held);
  if (canary) {
    G.profile.decorShown = JSON.parse(savedBefore) ?? undefined;
    saveProfile(G.profile);
  }
  const saved = arrangementOf(loadProfile(G.profile.classId));
  const shownPiece = homeDecor().find(p => p.id === piece)!;
  f.lines.push(
    `the menu: the ${piece} put on ${first.held} (the ${before} there to storage): saved there ` +
      `${saved.get(first.held) === piece ? 'yes' : 'no'}, shown there ` +
      `${shownPiece.spot === first.held ? 'yes' : 'no'}, ` +
      `said "${said()}"`
  );
  if (saved.get(first.held) !== piece) f.problems.push(`the menu's move of the ${piece} wasn't saved`);
  if (shownPiece.spot !== first.held || !shownPiece.piece.visible)
    f.problems.push(`the ${piece} moved isn't shown there`);
  if ([...saved.values()].includes(before)) f.problems.push(`the ${before} moved off its spot wasn't put away`);
  await dragRead(lab, f, canary);
  // (the most shown: a stored curio onto an empty spot is refused)
  const capped = spotsNow(piece);
  const count = arrangementOf(G.profile).size;
  if (count === DISPLAY_MOST && capped.empty && capped.stored.length) {
    await moveIn(lab, capped.stored[0], capped.empty);
    const after = arrangementOf(G.profile);
    f.lines.push(`the menu at ${count} shown: the ${capped.stored[0]} onto ${capped.empty} ${after.has(capped.empty)
      ? 'put there' : 'refused'}, said "${said()}"`);
    if (after.size > DISPLAY_MOST || after.has(capped.empty)) f.problems.push('the menu put a curio out past the most');
    if (!/the most/.test(said())) f.problems.push(`the menu said nothing of the most shown: "${said()}"`);
  } else f.problems.push(`the menu's cap wasn't reached to check (${count} shown)`);
  // (Put away: another shown curio than the one put out, to storage)
  const [awaySpot, away] = [...arrangementOf(G.profile)].find(([, id]) => id !== piece)!;
  await lab.clickOn(cardOf(away));
  await lab.clickOn(menu().querySelector<HTMLElement>('.cu-store')!);
  await lab.step(SETTLE);
  const stored = !arrangementOf(G.profile).has(awaySpot);
  f.lines.push(
    `Put away the ${away}: ${stored ? 'in storage' : 'still shown'}, ${arrangementOf(G.profile).size} shown`
  );
  if (!stored) f.problems.push(`Put away left the ${away} shown`);
  const moved = boxOf(menu().querySelector('.cu-box')!);
  if (Math.abs(moved.width - size.width) > 1 || Math.abs(moved.height - size.height) > 1) {
    f.problems.push('the curios menu changed its size as curios moved');
  }
  f.moments.push(await lab.screen('decor-menu-moved', ['the menu after the moves'], '#curios .cu-box'));
  await lab.clickOn(menu().querySelector<HTMLElement>('.cu-close')!);
  await lab.step(SETTLE);
  if (menuShown()) f.problems.push('Done left the curios menu up');
}

/** The new furniture read (the shelf's books, the walk round the table),
 * dressed with pieces and pictured, then bare. */
async function furnitureOut(lab: Lab, f: Findings, canary: boolean): Promise<void> {
  await furnitureDressed(lab, f, canary);
  furniturePictured(lab, f, 'dressed', NEW_FURNITURE);
  showHomeDecor(new Map());
  // (the room's shadows drawn again without the pieces: two frames left their shadows on the table)
  await lab.step(SETTLE * 3);
  furniturePictured(lab, f, 'bare', NEW_FURNITURE);
}

/** Whether curio `id` stands in the house, seen. */
const standsOut = (id: DecorId): boolean => !!homeDecor().find((p) => p.id === id)?.piece.visible;

/** The piece `bought`: in storage till he sets it out himself (#1666), then set out on its own spot and seen there. */
async function boughtSetOut(lab: Lab, f: Findings, bought: DecorId): Promise<void> {
  const owned = decorOf(G.profile).includes(bought);
  const out = standsOut(bought);
  f.lines.push(`the ${bought} bought: ${owned ? 'owned' : 'not owned'}, ${out ? 'on show' : 'in storage'}`);
  if (!owned) f.problems.push(`the ${bought} bought isn't his`);
  if (out) f.problems.push(`the ${bought} bought stood out before he set it out`);
  const after = placed(arrangementOf(G.profile), bought, DECOR[bought].spot);
  if (after) keepArrangement(G.profile, after);
  await goInto(lab, 'home');
  piecesRead(f, arrangementOf(G.profile), true);
  if (!standsOut(bought)) f.problems.push(`the ${bought} set out isn't shown`);
}

/** The house of records with the piece bought and then with every piece owned, read, pictured and arranged. */
export async function inTheRecords(lab: Lab, f: Findings, bought: DecorId, canary: boolean): Promise<void> {
  await goInto(lab, 'home');
  poolRead(f, canary);
  await boughtSetOut(lab, f, bought);
  const one = await counted(lab, f, 'one');
  // (every piece owned, none arranged yet: each on its own spot, the most shown)
  G.profile.decor = [...decorOf(G.profile), ...DECOR_IDS.filter((id) => id !== bought)];
  delete G.profile.decorShown;
  saveProfile(G.profile);
  await goInto(lab, 'home');
  const all = arrangementOf(G.profile);
  f.lines.push(`every curio owned: ${all.size} shown (${[...all].map(([spot, id]) => `${id} on ${spot}`).join(', ')})`);
  if (all.size !== DISPLAY_MOST) f.problems.push(`${all.size} curios shown with every one owned, not ${DISPLAY_MOST}`);
  piecesRead(f, all, true);
  const full = await counted(lab, f, 'all');
  f.lines.push(`the house of records from above by its door, the hero hidden: ${one} with one curio, ${full} with `
    + `${all.size}`);
  await walkedUp(lab, f, `${all.size}-shown`);
  furniturePictured(lab, f, `${all.size} shown`);
  lecternsPictured(lab, f);
  lectersRead(f, canary);
  await furnitureOut(lab, f, canary);
  await caseShelvesRead(lab, f, canary);
  await menuUsed(lab, f, canary);
  await autoAndNames(lab, f, canary);
  await replaceRead(lab, f, canary);
  // (the bust's tone read before the canary's plants: a ninth curio put out may stand before it)
  stoneToneRead(lab, f, canary);
  // (the room as the menu left it, read again; the canary lifts a piece and puts a ninth out)
  const now = arrangementOf(G.profile);
  if (canary) {
    homeDecor().find((p) => p.piece.visible)!.piece.position.y += LIFTED;
    // (stored curios put out on free spots till one more than the most stands)
    const over = new Map(now);
    const stored = DECOR_IDS.filter((id) => ![...now.values()].includes(id));
    for (const spot of emptySpots(now)) {
      if (over.size > DISPLAY_MOST || !stored.length) break;
      over.set(spot, stored.shift()!);
    }
    showHomeDecor(over);
  }
  piecesRead(f, now, true);
  closeUps(lab, f);
}

/** Whether every planted fault of the records' half was caught: each named, found or not. */
export function recordsCanaries(f: Findings): Record<string, boolean> {
  return {
    'a piece lifted off its spot': f.problems.some((p) => p.includes('off its spot')),
    'a ninth curio put out': f.problems.some((p) => p.includes(`more than ${DISPLAY_MOST}`)),
    'the menu\'s move not saved': f.problems.some((p) => p.includes('wasn\'t saved')),
    'a drop that found no marker': f.problems.some((p) => p.includes('dragged onto') && p.includes('put there')),
    'a spot clicked first unexplained': f.problems.some((p) => p.includes('didn\'t ask for a curio'))
      && f.problems.some((p) => p.includes('column unlit')),
  };
}

/** Each piece of the pool alone on a spot of the house of records (a grand one in the table's middle, the rest on the
 *  mantel), close up from before it, from three-quarters, from its side and from over it, and from a player's
 * distance: for looking at a model, the checks left out. */
export async function piecesSheet(lab: Lab, f: Findings, ids: readonly DecorId[] = DECOR_IDS): Promise<void> {
  await goInto(lab, 'home');
  await lab.step(SETTLE);
  for (const id of ids) {
    const spot: SpotId = DECOR[id].grand ? 'table-centre' : 'mantel-3';
    showHomeDecor(new Map([[spot, id]]));
    const p = homeDecor().find((piece) => piece.id === id)!;
    p.piece.updateMatrixWorld(true);
    const box = boundsOf(p.piece, new Box3(), true);
    const at = box.getCenter(new Vec3());
    const size = box.getSize(new Vec3());
    const distance = Math.max(CLOSE, Math.max(size.x, size.y, size.z) * SHEET_PER_SIZE);
    const turn = p.piece.rotation.y;
    const turned = (v: Vec3): Vec3 => v.clone().applyAxisAngle(new Vec3(0, 1, 0), turn);
    f.moments.push(shot(lab, `piece-${id}`, [DECOR[id].name], {
      front: { at, from: turned(CLOSE_FROM), distance, fov: CLOSE_FOV },
      'three-quarter': { at, from: turned(CLOSE_QUARTER), distance, fov: CLOSE_FOV },
      side: { at, from: turned(CLOSE_SIDE), distance, fov: CLOSE_FOV },
      above: { at, from: turned(CLOSE_OVER), distance, fov: CLOSE_FOV },
      'from the room': { at, from: turned(ROOM_VIEW.from), distance: ROOM_VIEW.distance, fov: ROOM_VIEW.fov },
    }));
  }
  f.lines.push(`${ids.length} pieces pictured alone`);
}
