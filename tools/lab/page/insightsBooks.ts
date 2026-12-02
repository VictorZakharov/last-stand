// `lab insights`'s reads of a study's books (#964; game/studyBooks.ts): where they're drawn from (many spots at the
// shelves across a few studies, none beside Brother Hollis, no spot two partners share), what's seen as one is taken
// and read (the shelf's own book hidden while it's out and back after, the same book in his hands, the open book held
// as a reader holds it, the camera smooth through the take, his wrists each on its own side of him as he takes a book
// and lays it down), and Hollis keeping off a spot a hero is at, and his own wrists as he lays a book on his table.
import { holdAsHollis } from './insightsHold';
import { LitMaterial, Mat4, Maths, Vec2, Vec3, type Node } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { study } from '../../../src/world/studyBooks';
import { CLAIM_NEAR, shelfClaims } from '../../../src/world/shelfSlots';
import {
  heldNow, heroSlots, heroSpots, pickSource, reachableSpots, spotsFor, standOf, standWorld, type Source,
} from '../../../src/game/studyBooks';
import type { Study } from '../../../src/game/study';
import type { Player } from '../../../src/entities/player';

/** how many studies of how many books the spread is read over, and the fewest spots they must reach */
const SPREAD = { studies: 3, books: 4, fewest: 6 };
/** a reader's tilt of the open book back from upright (deg: Hollis's limits, `lab scholar`'s `READ_TILT`), how far
 *  in front of the cover a wrist may be (m), and how far its fingertips may stand over the pages (m) */
const HOLD = { least: 25, most: 42, palmFront: 0.01, tipsOver: 0.03 };
/** the most the camera's move from frame to frame may change in a frame (m) and its turn (deg), through a take */
const SMOOTH = { move: 0.012, turn: 1.0 };
/** how far past his body's middle a wrist may go as he takes and lays down a book (m): both hands on a book's two ends
 *  a little to one side of him take one a few centimetres over (8 at a table), as a person's do; crossed, one hand
 *  over the other, they swap sides, which is caught whatever the reach (the put-down Kenneth saw went 30 cm over) */
const MIDLINE = 0.1;
/** how far a hand holding the book off its rest may be from its aim on it (m: the arm's solve within its ranges
 *  leaves a hand a little short; past this, the book moves by itself, from Kenneth's clip: it rose off its table flat
 *  on his open palm, his arm stretched out short of it) */
const ON_BOOK = 0.04;
/** how far his chest's tip and his eyes' turn must range as he reads (rad): his breath, his eyes along the lines */
const LIFE = { chest: 0.01, eyes: 0.05 };

/** `range` widened to take `value` in */
function rangeWith(range: [number, number] | null, value: number): [number, number] {
  return range ? [Math.min(range[0], value), Math.max(range[1], value)] : [value, value];
}

/** an eyeball of `head` (models/head.ts names them), or none */
function eyeOf(head: Node): Node | undefined {
  return head.getObjectByName('eye') ?? undefined;
}

const _a = new Vec3(), _b = new Vec3();

/** The books a few studies draw: how many spots of the shelves' they reach, and how many of their books lie at a hand's
 *  height (every one of them, by how they're found). */
export function spread(lines: string[], problems: string[]): void {
  const spots = new Set<string>();
  let shelfBooks = 0;
  for (let k = 0; k < SPREAD.studies; k++) {
    const used = new Set<string>();
    for (let b = 0; b < SPREAD.books; b++) {
      const src = pickSource(G.player, used);
      if (src?.kind === 'shelf') shelfBooks++;
    }
    for (const key of used) if (key.startsWith('s')) spots.add(key);
  }
  const reachable = heroSpots().filter((_, i) => reachableSpots(i)).length;
  lines.push(`books: ${heroSlots().length} on the shelves at a hand's height round ${heroSpots().length} spots `
    + `(${reachable} with a way to), and 6 tables; ${SPREAD.studies} studies of ${SPREAD.books} took ${shelfBooks} off `
    + `the shelves from ${spots.size} spots`);
  lines.push(`the spots: ${heroSpots().map((sp, i) => `${sp.stand.x.toFixed(2)},${sp.stand.y.toFixed(2)}`
    + `${reachableSpots(i) ? '' : ' (no way)'}`).join('; ')}`);
  if (spots.size < SPREAD.fewest) {
    problems.push(`${SPREAD.studies} studies read at ${spots.size} spots of the shelves, under ${SPREAD.fewest}`);
  }
}

/** No book picked near where Hollis is: his place at the shelves set to a spot, and twenty books picked. */
export function apartFromHollis(lines: string[], problems: string[]): void {
  const spot = heroSpots()[0];
  if (!spot) { problems.push('no spot at the shelves to read beside'); return; }
  const was = shelfClaims.hollis;
  shelfClaims.hollis = spot.stand.clone();
  let near = 0;
  for (let k = 0; k < 20; k++) {
    const src = pickSource(G.player, new Set());
    if (src && standOf(src).distanceTo(spot.stand) < CLAIM_NEAR) near++;
  }
  shelfClaims.hollis = was;
  lines.push(`Hollis at a spot: ${near} of 20 books picked beside him`);
  if (near) problems.push(`${near} of 20 books picked within ${CLAIM_NEAR} m of where Hollis is`);
}

/** Two to four partners' books: no spot of the shelves' and no table shared. */
export function partnersApart(lines: string[], problems: string[]): void {
  const players = G.players;
  for (const n of [2, 3, 4]) {
    const party = Array.from({ length: n }, (_, slot) => ({ slot }) as unknown as Player);
    (G as { players: Player[] }).players = party;
    const each = party.map((q) => spotsFor(q));
    const shared = (pick: (s: { spots: number[]; tables: number[] }) => number[]) =>
      each.flatMap((s, i) => pick(s).filter((x) => each.some((o, j) => j !== i && pick(o).includes(x))));
    const spots = shared((s) => s.spots), tables = shared((s) => s.tables);
    lines.push(`a party of ${n}: spots ${each.map((s) => s.spots.length).join(', ')}, tables `
      + `${each.map((s) => `[${s.tables.join(',')}]`).join(' ')}`);
    if (spots.length || tables.length) {
      problems.push(`a party of ${n} shares ${spots.length} spots and ${tables.length} tables`);
    }
  }
  (G as { players: Player[] }).players = players;
}

/** What's read frame by frame through a study: the camera's moves, the wrists against his middle, the shelf's book. */
export class BookWatch {
  private lastAt: Vec3 | null = null;
  private lastMove: Vec3 | null = null;
  private lastYaw: number | null = null;
  private lastTurn: number | null = null;
  jerk = 0;
  turnJerk = 0;
  crossed = 0;
  /** where the wrists crossed furthest: which, and in which beat of which book */
  crossedAt = '';
  shelfShownWhileOut = 0;
  takes = 0;
  /** the furthest a hand holding the book off its rest was from its aim on it (m), and where */
  offBook = 0;
  offBookAt = '';
  /** frames the book was off its rest held by a hand not yet at its aim */
  heldShort = 0;
  /** frames he walked to a book with his weapon still shown (counted by the walk: `armed`) */
  armedWalking = 0;
  /** how far his chest's tip and his eyes' turn ranged over his reading (rad): his breath, his eyes along the lines */
  chestMoved = 0;
  eyesMoved = 0;
  private chestSeen: [number, number] | null = null;
  private eyesSeen: [number, number] | null = null;

  /** a frame of `s` (its phase as it stands after the frame) */
  sample(s: Study | null): void {
    const p = G.player;
    if (!s || s.phase === 'walk') { this.lastAt = this.lastMove = null; this.lastYaw = this.lastTurn = null; return; }
    // (the camera: its move from the last frame, and how that move changed, through the take)
    if (s.phase === 'take') {
      const at = G.camera.getWorldPosition(new Vec3());
      const dir = G.camera.getWorldDirection(new Vec3());
      const yaw = Maths.radToDeg(Math.atan2(dir.x, dir.z));
      if (this.lastAt) {
        const move = at.clone().sub(this.lastAt);
        if (this.lastMove) this.jerk = Math.max(this.jerk, move.distanceTo(this.lastMove));
        this.lastMove = move;
        const turn = yaw - this.lastYaw!;
        if (this.lastTurn !== null) this.turnJerk = Math.max(this.turnJerk, Math.abs(turn - this.lastTurn));
        this.lastTurn = turn;
      }
      this.lastAt = at;
      this.lastYaw = yaw;
    }
    // (his wrists in his own frame: his left is +x; each kept on its side)
    const j = p.model.joints!;
    const left = p.model.root.worldToLocal(j.handL.getWorldPosition(_a)).x;
    const right = p.model.root.worldToLocal(j.handR.getWorldPosition(_b)).x;
    // (the wrists swapped, the left right of the right, count as crossed by how far apart)
    const past = Math.max(-left, right, right - left);
    if ((s.phase === 'take' || s.phase === 'put') && past > this.crossed) {
      this.crossed = past;
      const swapped = right - left >= Math.max(-left, right);
      const which = swapped ? 'wrists swapped' : -left > right ? 'left wrist' : 'right wrist';
      this.crossedAt = `his ${which}, ${s.t.toFixed(2)} s into the ${s.phase} of `
        + `${s.src.kind} book ${s.src.id}`;
    }
    // (each hand holding the book off its rest: on it, at its aim, as its wrist is drawn)
    if (heldNow.away && (s.phase === 'take' || s.phase === 'put')) {
      for (const { side, goal } of heldNow.hands) {
        if (goal.reach < 0.99) this.heldShort++;
        const off = (side === 'L' ? j.handL : j.handR).getWorldPosition(_a).distanceTo(goal.wrist);
        if (off > this.offBook) {
          this.offBook = off;
          const [shoulder, elbow, hand] = side === 'L'
            ? [j.shoulderL, j.elbowL, j.handL] : [j.shoulderR, j.elbowR, j.handR];
          const sAt = shoulder.getWorldPosition(new Vec3()), eAt = elbow.getWorldPosition(new Vec3());
          const arm = sAt.distanceTo(eAt) + eAt.distanceTo(hand.getWorldPosition(new Vec3()));
          this.offBookAt = `his ${side} hand, ${s.t.toFixed(2)} s into the ${s.phase} of `
            + `${s.src.kind} book ${s.src.id}: its shoulder ${sAt.distanceTo(goal.wrist).toFixed(2)} m from its aim, `
            + `the arm ${arm.toFixed(2)} m long; he stands `
            + `${Math.hypot(p.pos.x - standWorld(s.src).x, p.pos.z - standWorld(s.src).z).toFixed(2)} m from his `
            + `reading place, the aim ${Math.hypot(p.pos.x - goal.wrist.x, p.pos.z - goal.wrist.z).toFixed(2)} m from `
            + `him along the floor`;
        }
      }
    }
    // (his breath and his eyes as he reads: a man still as a statue reads as frozen, from Kenneth's clip)
    if (s.phase === 'read' && s.reading.read >= 1) {
      this.chestSeen = rangeWith(this.chestSeen, j.chest.rotation.x);
      const eye = eyeOf(j.head);
      if (eye) this.eyesSeen = rangeWith(this.eyesSeen, eye.rotation.y);
      this.chestMoved = this.chestSeen[1] - this.chestSeen[0];
      this.eyesMoved = this.eyesSeen ? this.eyesSeen[1] - this.eyesSeen[0] : 0;
    }
    // (a shelf's book: hidden on its shelf while he reads it)
    if (s.phase === 'read' && s.src.kind === 'shelf' && instanceShown(s.src)) this.shelfShownWhileOut++;
  }
}

/** Whether `src`'s own book shows on its shelf (its instance's matrix not shrunk away). */
export function instanceShown(src: Source): boolean {
  const slot = heroSlots()[src.id], { mesh } = study.shelves[slot.shelf];
  const m = new Mat4();
  mesh.getMatrixAt(slot.index, m);
  return new Vec3().setFromMatrixScale(m).x > 1e-6;
}

/** The watch's verdicts, said and checked. */
export function judgeWatch(watch: BookWatch, lines: string[], problems: string[]): void {
  lines.push(`through the takes: the camera's move changed ${(watch.jerk * 100).toFixed(1)} cm and its turn `
    + `${watch.turnJerk.toFixed(2)}° in a frame at most; his wrists ${(watch.crossed * 100).toFixed(1)} cm past his `
    + 'middle at most'
    + `${watch.crossedAt ? ` (${watch.crossedAt})` : ''}`);
  if (watch.jerk > SMOOTH.move || watch.turnJerk > SMOOTH.turn) {
    problems.push(`the camera jerked as he took a book (${(watch.jerk * 100).toFixed(1)} cm, `
      + `${watch.turnJerk.toFixed(2)}° in a frame)`);
  }
  lines.push(`the book off its rest: its hands ${(watch.offBook * 100).toFixed(1)} cm off their aims on it at most`
    + `${watch.offBookAt ? ` (${watch.offBookAt})` : ''}, ${watch.heldShort} frames held by a hand still reaching`);
  if (watch.offBook > ON_BOOK || watch.heldShort > 0) {
    problems.push(`the book moved without his hand on it (${(watch.offBook * 100).toFixed(1)} cm off, `
      + `${watch.heldShort} frames still reaching)`);
  }
  lines.push(`walking to his books with his weapon shown: ${watch.armedWalking} frames; as he read, his chest moved `
    + `${watch.chestMoved.toFixed(3)} rad with his breath and his eyes ${watch.eyesMoved.toFixed(3)} rad `
    + 'along the lines');
  if (watch.armedWalking > 0) problems.push(`his weapon shown ${watch.armedWalking} frames as he walked to a book`);
  if (watch.chestMoved < LIFE.chest || watch.eyesMoved < LIFE.eyes) {
    problems.push('he stood still as he read: no breath or no eyes along the lines');
  }
  if (watch.crossed > MIDLINE) {
    problems.push(`a wrist ${(watch.crossed * 100).toFixed(1)} cm past his middle as he took or laid down a book: `
      + 'his arms crossed');
  }
  if (watch.shelfShownWhileOut) {
    problems.push(`the shelf's book showed on its shelf in ${watch.shelfShownWhileOut} frames he read it`);
  }
}

/** The book in his hands as he reads it: the very shelf's book (its spine's map and colour), and held as a reader
 *  holds it (tipped 25 to 42 degrees back from upright, his wrists behind its boards, his fingertips not over its
 *  pages). */
export function judgeHold(s: Study, lines: string[], problems: string[]): void {
  const k = G.player.slot % 4, open = study.open[k];
  if (s.src.kind === 'shelf') {
    const slot = heroSlots()[s.src.id], shelving = study.shelves[slot.shelf];
    const mat = study.closedGlow[k], shelfMap = (shelving.mesh.material as LitMaterial).map;
    const same = mat.map === shelfMap && mat.color.equals(shelving.colours[slot.index]);
    const whose = same ? 'the shelf\'s own (its spine and colour)' : 'another than the shelf\'s';
    lines.push(`the book in his hands: ${whose}`);
    if (!same) problems.push('the book in his hands isn\'t the one taken off the shelf');
  }
  if (!open.visible) { problems.push('no open book shows as he reads'); return; }
  open.updateMatrixWorld(true);
  const normal = new Vec3(0, 1, 0).transformDirection(open.matrixWorld);
  const tilt = 90 - Maths.radToDeg(Math.asin(Math.min(1, normal.y)));
  const j = G.player.model.joints!, hands = G.player.model.hands;
  const wrists = [j.handL, j.handR].map((h) => open.worldToLocal(h.getWorldPosition(new Vec3())).y);
  let tipsOver = -Infinity;
  for (const hand of hands ? [hands.L, hands.R] : []) {
    for (const digit of hand.f) {
      const tip = digit.j[digit.j.length - 1].localToWorld(new Vec3(0, -digit.len[digit.len.length - 1], 0));
      tipsOver = Math.max(tipsOver, open.worldToLocal(tip).y);
    }
  }
  const wristsSaid = wrists.map((y) => `${(y * 100).toFixed(1)}`).join(' and ');
  lines.push(`the open book held ${tilt.toFixed(0)}° back from upright, his wrists ${wristsSaid} cm `
    + `off its cover (under it: less than 0), his fingertips at most ${(tipsOver * 100).toFixed(1)} cm over it`);
  if (tilt < HOLD.least || tilt > HOLD.most) {
    problems.push(`the open book held ${tilt.toFixed(0)}° back from upright `
      + `(a reader's ${HOLD.least} to ${HOLD.most})`);
  }
  if (wrists.some((y) => y > HOLD.palmFront)) {
    problems.push('a wrist in front of the open book\'s pages, not behind its boards');
  }
  if (tipsOver > HOLD.tipsOver) {
    problems.push(`a fingertip ${(tipsOver * 100).toFixed(1)} cm over the open book's pages`);
  }
  holdAsHollis(lines, problems);
}

/** Hollis keeps off a spot a hero is at: a hero's claim set at a spot of his, and he goes to take a book. */
export async function hollisKeepsOff(lab: Lab, lines: string[], problems: string[]): Promise<void> {
  const rounds = G.arena.rooms.library.rounds?.();
  if (!rounds) { lines.push('Hollis keeping off a hero: no rounds to read'); return; }
  // (heroes at every spot of his but the one furthest from his table: left free, he goes there and nowhere else)
  const his = rounds.spots.filter((sp) => sp.reachable);
  const free = his[his.length - 1];
  const claimed = his.filter((sp) => sp !== free && sp.stand.distanceTo(free.stand) >= CLAIM_NEAR);
  claimed.forEach((sp, i) => shelfClaims.heroes.set(100 + i, sp.stand.clone()));
  try {
    await lab.until(() => rounds.doing === 'reading at his table', HOLLIS_WAIT.seated, 'Hollis never sat back down');
    rounds.begin('browse');
    await lab.until(() => !!rounds.out, 2400, 'Hollis never took a book');
  } catch {
    problems.push(`Hollis keeping off heroes: he took no book (${rounds.doing})`);
    return;
  } finally {
    claimed.forEach((_, i) => shelfClaims.heroes.delete(100 + i));
  }
  const at = new Vec2(rounds.body.x, rounds.body.z);
  const off = Math.min(...claimed.map((sp) => at.distanceTo(sp.stand)));
  lines.push(`Hollis, heroes at ${claimed.length} of his ${his.length} spots, took his book ${off.toFixed(2)} m from `
    + 'the '
    + 'nearest of them');
  if (off < CLAIM_NEAR) problems.push(`Hollis took a book ${off.toFixed(2)} m from where a hero was`);
}

/** how long Hollis is waited for: back at his table, and then through a book kept and laid on his stack (frames) */
const HOLLIS_WAIT = { seated: 3600, laid: 4800 };
/** how many pictures of him laying the book down, and the frames between them */
const STRIP = { count: 4, every: 12 };

/** Hollis's wrists against his middle as he lays a book on his table's stack (his left is +x of his root), and a strip
 *  of him doing it. He takes a task only sat at his table, so he's waited for there first. */
export async function hollisLaysDown(lab: Lab, lines: string[], problems: string[]): Promise<Pictured[]> {
  const room = G.arena.rooms.library, s = room.folk?.(), rounds = room.rounds?.();
  if (!s || !rounds) { lines.push('Hollis laying a book down: no Hollis to read'); return []; }
  const hands = ['scholar handL', 'scholar handR'].map((name) => s.root.getObjectByName(name)!);
  try {
    await lab.until(() => rounds.doing === 'reading at his table', HOLLIS_WAIT.seated, 'Hollis never sat back down');
  } catch {
    problems.push(`Hollis laying a book down: still ${rounds.doing} after a minute, never back at his table`);
    return [];
  }
  rounds.begin('keep');
  let crossed = 0, frames = 0;
  const strip: Pictured[] = [];
  const laying = () => rounds.doing === 'laying a book on a stack';
  const watch = () => {
    if (!/stack/.test(rounds.doing)) return;
    frames++;
    const [l, r] = hands.map((h) => s.root.worldToLocal(h.getWorldPosition(new Vec3())).x);
    crossed = Math.max(crossed, -l, r, r - l);
  };
  try {
    await lab.until(() => { watch(); return laying(); }, HOLLIS_WAIT.laid, 'Hollis never laid a book down');
    const at = s.root.getWorldPosition(new Vec3()).setY(1.2);
    for (let k = 0; k < STRIP.count && laying(); k++) {
      strip.push(lab.picture(`insights-hollis-lays-${k + 1}`, ['left', 'right'],
        [`Hollis laying a book on his stack, ${(k * STRIP.every / 60).toFixed(1)} s in`], { at, distance: 3.2 }));
      await lab.step(STRIP.every, () => { watch(); return {}; });
    }
    await lab.until(() => { watch(); return !laying(); }, HOLLIS_WAIT.laid, 'Hollis never finished laying it down');
  } catch {
    problems.push(`Hollis laying a book down: still ${rounds.doing} after ${HOLLIS_WAIT.laid / 60} s`);
  }
  lines.push(`Hollis laying a book on his stack (${frames} frames): his wrists ${(crossed * 100).toFixed(1)} cm past `
    + 'his middle at most');
  if (!frames) problems.push('Hollis was never seen laying a book on his stack');
  if (crossed > MIDLINE) {
    problems.push(`Hollis's wrist ${(crossed * 100).toFixed(1)} cm past his middle as he laid a book down`);
  }
  return strip;
}
