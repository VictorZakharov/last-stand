// `lab scholar`: the library's Brother Hollis
// (`src/entities/models/scholar.ts`, seated by `src/world/houses/library.ts`) as
// a player meets him. Walked into the library by its door; then his reading loop posed a frame at a time through the
// whole of it, the wrap included, as the game poses it: every joint's turn a frame (a snap is one turned further in a
// frame than his moves ever turn one) and how far his head and his page-turning hand move over it (a loop that never
// moved would be a statue); a hero stood near him looked up at, and looked away from once he walks off; talked to, the
// hero held in his eye. What he wears read against his table through the loop: none of it out through the table's upper
// face; the page he turns against
// his book's two halves, at every frame of each turn, its landing included: none of it under either half's print (it
// lifted out from under them, "1/4 of it is under another white piece", and landed through the book, from play), and
// lying flat on the left half as it lands; the book's printed pages reaching the spine on both halves, the halves
// meeting there ("fill in the pages... they should reach the middle"); his fingers on the page's outer edge while he
// holds it ("he grabs it from thin air, there is nothing on the edges"); the page never through either hand, their
// skin read against it each frame ("when he flips the page, it goes right through his hand"); his fingertips
// resting on the book and the table, not sunk into them. Pictured at points of the
// loop (reading, a page turned, the beard stroked, the spectacles pushed up, leaning in) from the front, each side,
// above and over his shoulder, close up and as the player sees him. `--canary` jumps his loop forward mid-way, a snap
// that must be found, reads him against a table 5 cm lower, which he must be found out through, turns a page
// from a spine 1 cm lower, which must be found under the book, draws the prints 2 cm back from the spine, a gap that
// must be found, and lands the page on his left hand as it rests, which must be found through it.
import {
  Euler, InstancedMesh, LitMaterial, Maths, Mesh, Node, Quat, shapes, Vec2, Vec3,
} from './sceneApi.ts';
import type { Lab, Pictured, Report, ViewName } from './lab';
import { G } from '../../../src/state';
import { villageObject } from '../../../src/game/village';
import { SCHOLAR_DESK } from '../../../src/data/houses/library';
import { SCHOLAR_LOOP, type Scholar } from '../../../src/entities/models/scholar';
import { pageHeight } from '../../../src/entities/models/book';
import { toVillage } from './village';
import { DOOR_FRAMES, stand, useByE, viewAs } from './houses';
import { holdThroughDoor } from './housesDoor';
import { TABLE_LOWERED, intoTable, outSaid, outThroughTop } from './scholarChair';
import { gripsSwept, roundsChecked, tasksFollowed } from './scholarRounds';
import { INTO_BOOK_MOST, PAGE_FACING, bookRead, intoBook, pageFacing, turnedRound } from './bookHold';
import { builtRoom } from './roomFrame';

/** Library setup for observing Brother Hollis. */
export interface ScholarOptions {
  /** the views of the close-ups (`front,left,right,back,above` by default) */
  views?: string[];
  /** the points of his loop pictured (s) */
  at?: number[];
  canary: boolean;
  /** instead, him pictured close at each beat of each task (page/scholarMoments.ts) */
  moments?: boolean;
  /** picture only his standing outfit, with no book hiding the tabard */
  outfit?: boolean;
  /** instead, these of his tasks followed alone (`tasksFollowed`) */
  tasks?: string[];
  /** instead, what he costs the frame (page/scholarCost.ts) */
  cost?: boolean;
  /** instead, him in the head grown for him (page/scholarGrown.ts) */
  grown?: boolean;
  /** instead, him filmed getting up and walking to a shelf (page/scholarClip.ts) */
  clip?: boolean;
  /** instead, his grip swept over every spot and shelf height (`gripsSwept`) */
  grips?: boolean;
  /** with `grips`, one share of the spots alone, `k/n` */
  share?: string;
}

/** the room's leather (`rooms.ts`): a book drawn in it is a box of the old kind */
const OLD_BOOK = 'room leather';

/** The room's books: how many are drawn as the shelves' model (the
 * instances of its covers' meshes), and how many of its
 *  meshes are drawn in the leather the old boxes were (merged or not). */
function roomBooks(group: Node): { model: number; boxes: number } {
  let model = 0, boxes = 0;
  group.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh) return;
    if (/^library books \d+$/.test(m.name)) model += (m as InstancedMesh).count;
    const materials = Array.isArray(m.material) ? m.material : [m.material];
    if (materials.some((x) => x.name === OLD_BOOK)) boxes++;
  });
  return { model, boxes };
}

/** the frame a pose is stepped by (s): the game at 60 a second */
const FRAME = 1 / 60;
/** the most a joint may turn in a frame of his loop (deg): his quickest moves (the page lifted over, a hand back to
 *  the table) turn about 2.5; a snap turns many times that */
const SNAP = 5;
/** how far his head must turn and his hand go over the loop (deg, m), or he's a statue */
const MOVES = { head: 8, hand: 0.15 };
/** how far off the hero his face may point while he's looked at (deg) and how far off it must point once he's not */
export const LOOKED = { at: 25, away: 35 };
/** where the hero stands to talk to him as the player is pictured doing it (the room's frame): beside his table on its
 *  right, a step back, so the camera behind him sees the scholar's face ahead and to the left, within his reach */
export const SEEN_FROM: [number, number] = [SCHOLAR_DESK.x + 1.3, SCHOLAR_DESK.z + 1.8];
/** the canary's page: its spine this much lower (m), about where it was when it lifted from under the blocks */
const LOWERED = 0.01;
/** how far a fingertip's pad may sink into what it rests on (m) */
const SINK = 0.003;
/** how far a printed page may stop short of the spine (m), and the halves stand apart at it */
const SPINE_GAP = 0.003;
/** how far over the left half's print the page he turns may lie as it lands (m): flat on it, not floating */
const LANDED = 0.004;
/** how far his nearest fingertip may be from the page's outer edge while he has it in hand (m) */
const AT_EDGE = 0.05;
/** the canary's prints: drawn back from the spine this far (m) */
const DRAWN_BACK = 0.02;
/** how far into either side of the page a hand may come and still be on one side of it (m): a hand touching it */
const THROUGH_HAND = 0.0015;
/** the share of the page by its edge where he pinches it (thumb under, fingers over: not through it) */
const PINCH = 0.88;
/** a page turn of his loop (s, from and to: `BEATS.turnA` in the model) */
const BEATS_TURN = [20, 24.5] as const;
/** what's pictured at each point of the loop */
const BEATS: readonly [number, string][] = [
  [5, 'reading'],
  [12.2, 'musing'],
  [22.4, 'turning a page'],
  [34, 'stroking his beard'],
  [45, 'pushing his spectacles up'],
  [52, 'leaning in'],
];

/** The bones of the body grown for him, no joints of his: each is told where his own joints have it, in his root's
 *  frame, so a finger's turn there is its whole arm's. His cloth's cells
 * are among them: in a crease one turns half round
 *  in a frame, where nothing of it shows (his rise looked at frame by frame), and how far they go is read by Bulwark's
 *  `lab people --taped`. */
const GROWN_BONE = /^dressed/;

/** His joints (every group under him, a finger's and an eye's too), by name and place among them. */
export function jointsOf(s: Scholar): Node[] {
  const out: Node[] = [];
  s.root.traverse((o) => { if (!(o as Mesh).isMesh && !GROWN_BONE.test(o.name)) out.push(o); });
  return out;
}

/** How far a point (world) is over a half of the book's print (m, below it if less than 0), and whether it's over the
 *  half at all, in that half's frame (x from the spine to its edge). */
function overHalf(s: Scholar, block: Node, p: Vec3, q = new Vec3()): number | null {
  const b = s.book.shape;
  block.worldToLocal(q.copy(p));
  if (q.x < 0 || q.x > b.half || Math.abs(q.z) > b.depth / 2 || q.y < -0.01) return null;
  return q.y - (pageHeight(b, q.x / b.half) + b.printed);
}

/** The page he turns, as posed now, against his book's two halves: the deepest any point of it is under either's print
 *  (m, 0 for none), the share of its points under one, and the most any point lies over the left half's print (where
 *  it lands; null where none is over it). Nothing while the page isn't shown. */
function pageUnder(s: Scholar): { depth: number; share: number; overLeft: number | null } {
  if (!s.page.visible) return { depth: 0, share: 0, overLeft: null };
  s.root.updateMatrixWorld(true);
  const at = s.page.geometry.attributes.position, p = new Vec3();
  let depth = 0, under = 0, overLeft: number | null = null;
  for (let i = 0; i < at.count; i++) {
    p.fromBufferAttribute(at, i).applyMatrix4(s.page.matrixWorld);
    let most = 0;
    for (const [h, block] of s.book.blocks.entries()) {
      const over = overHalf(s, block, p);
      if (over === null) continue;
      most = Math.max(most, -over);
      if (h === 1) overLeft = Math.max(overLeft ?? -Infinity, over);
    }
    if (most > 0) {
      under++;
      depth = Math.max(depth, most);
    }
  }
  return { depth, share: under / at.count, overLeft };
}

/** How far each half's printed page stops short of the spine (m, the most of the two), and how far apart the halves
 *  stand at it. */
function spineGaps(s: Scholar): { print: number; halves: number } {
  s.root.updateMatrixWorld(true);
  let print = 0;
  const q = new Vec3();
  for (const [h, printed] of s.book.prints.entries()) {
    const at = printed.geometry.attributes.position, block = s.book.blocks[h];
    let least = Infinity;
    for (let i = 0; i < at.count; i++) {
      block.worldToLocal(printed.localToWorld(q.fromBufferAttribute(at, i)));
      least = Math.min(least, q.x);
    }
    print = Math.max(print, least);
  }
  const [a, b] = s.book.blocks.map((block) => block.getWorldPosition(new Vec3()));
  return { print, halves: a.distanceTo(b) };
}

/** Each hand's skin as posed now, its points in the world: his own body's, its bones where the rig has that hand (the
 *  game stands them so as it steps; the lab poses with no step). */
export function handPoints(s: Scholar): Vec3[][] {
  s.root.updateMatrixWorld(true);
  const { body } = s.worn.real!;
  return ([0, 1] as const).map((arm) =>
    body.skinOfHand(arm).flatMap(({ bone, at }) => at.map((point) => point.clone().applyMatrix4(bone.matrixWorld))));
}

/** The page he turns, as laid now, against each hand (its points,
 * `handPoints`): how far the page cuts into it (m, 0 for
 *  none: a hand with points more than `THROUGH_HAND` on both sides of the page, over the page and short of the strip by
 *  its edge where he pinches it). The page's section across it, from the
 * spine to the edge, is the same all along it. */
function pageThroughHands(s: Scholar, hands: Vec3[][]): number[] {
  const page = s.page, frame = page.parent!, at = page.geometry.attributes.position, half = s.book.shape.depth / 2;
  s.root.updateMatrixWorld(true);
  // (its section: the row along its +z edge, spine first)
  const section: Vec2[] = [];
  for (let i = 0; i < at.count; i++) if (at.getZ(i) > half - 1e-6) section.push(new Vec2(at.getX(i), at.getY(i)));
  const q = new Vec3(), p = new Vec2(), d = new Vec2(), foot = new Vec2();
  return hands.map((points) => {
    let below = 0, above = 0;
    for (const point of points) {
      frame.worldToLocal(q.copy(point));
      if (Math.abs(q.z) > half) continue;
      p.set(q.x, q.y);
      // (its nearest point on the section, and which side of it it's on)
      let best = Infinity, side = 0, along = 0;
      for (let k = 0; k + 1 < section.length; k++) {
        d.subVectors(section[k + 1], section[k]);
        const u = Math.max(0, Math.min(1, p.clone().sub(section[k]).dot(d) / d.lengthSq()));
        foot.copy(section[k]).addScaledVector(d, u);
        const dist = foot.distanceTo(p);
        if (dist < best) {
          best = dist;
          side = Math.sign(d.x * (p.y - foot.y) - d.y * (p.x - foot.x));
          along = (k + u) / (section.length - 1);
        }
      }
      // (beyond the page's spine or edge, or in the strip he pinches, it's not through it)
      if (along <= 0 || along >= PINCH || best > 0.05) continue;
      if (side < 0) below = Math.max(below, best); else above = Math.max(above, best);
    }
    return below > THROUGH_HAND && above > THROUGH_HAND ? Math.min(below, above) : 0;
  });
}

/** How far his right hand's nearest fingertip is from the page's outer edge (m). */
function fromEdge(s: Scholar): number {
  s.root.updateMatrixWorld(true);
  const at = s.page.geometry.attributes.position, p = new Vec3(), tip = new Vec3();
  // (the edge: the page's points furthest from the spine, round which it turns)
  let far = 0;
  for (let i = 0; i < at.count; i++) far = Math.max(far, Math.hypot(at.getX(i), at.getY(i)));
  const edge: Vec3[] = [];
  for (let i = 0; i < at.count; i++) {
    if (Math.hypot(at.getX(i), at.getY(i)) > far - 0.002)
      edge.push(p.fromBufferAttribute(at, i).applyMatrix4(s.page.matrixWorld).clone());
  }
  const hand = s.hands[1];
  let near = Infinity;
  for (const digit of [...hand.f.slice(0, 3), hand.thumb]) {
    digit.j[digit.j.length - 1].localToWorld(tip.set(0, -digit.len[digit.len.length - 1], 0));
    // (the distance to the edge's line between its two ends)
    const [a, b] = edge, ab = b.clone().sub(a), u = clamp01(tip.clone().sub(a).dot(ab) / ab.lengthSq());
    near = Math.min(near, tip.distanceTo(a.clone().addScaledVector(ab, u)));
  }
  return near;
}
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** His fingertips, as posed now, against what's under them (a page block's print, else the table's top): how far the
 *  deepest pad sinks into it (m, 0 for none) and whose. A pad is the tip less the finger's radius. */
function tipsSunk(s: Scholar): { depth: number; finger: string } {
  s.root.updateMatrixWorld(true);
  const { x0, x1, z0, z1, top } = s.table, rootInverse = s.root.matrixWorld.clone().invert();
  const tip = new Vec3(), q = new Vec3(), scale = new Vec3();
  let depth = 0, finger = '';
  for (const [h, hand] of s.hands.entries()) {
    for (const [d, digit] of [...hand.f, hand.thumb].entries()) {
      const last = digit.j[digit.j.length - 1];
      last.localToWorld(tip.set(0, -digit.len[digit.len.length - 1], 0));
      const r = digit.r * hand.vis.getWorldScale(scale).x;
      let sunk = -Infinity;
      for (const block of s.book.blocks) {
        const over = overHalf(s, block, tip, q);
        if (over !== null) sunk = Math.max(sunk, r - over);
      }
      q.copy(tip).applyMatrix4(rootInverse);
      if (sunk === -Infinity && q.x > x0 && q.x < x1 && q.z > z0 && q.z < z1) sunk = top - (q.y - r);
      if (sunk > depth) {
        depth = sunk;
        finger = `${h ? 'right' : 'left'} ${d === hand.f.length ? 'thumb' : `finger ${d + 1}`}`;
      }
    }
  }
  return { depth, finger };
}

/** His loop posed through, a frame at a time, from its start past its wrap: the most any joint turned in a frame and
 *  where, the turn across the wrap, and how far his head turned and each hand went. */
export function walkLoop(s: Scholar, canary: boolean): { lines: string[]; problems: string[]; caught: boolean } {
  const joints = jointsOf(s), head = s.head, hands = joints.filter((j) => j.userData.drawnHand);
  const before = joints.map((j) => j.quaternion.clone()), was = new Quat();
  s.loopAt = SCHOLAR_LOOP - 4;
  s.update(0, null, false);
  joints.forEach((j, i) => before[i].copy(j.quaternion));
  let worst = 0, worstAt = '', wrap = 0, snapped = false;
  let pageDeepest = 0, pageShare = 0, pageAt = '', pageFrames = 0, tipDeepest = 0, tipAt = '';
  /** how far over the left half the page lay at each turn's last frame shown (m), and the farthest his fingers were
   *  from its edge while he held it (m, and when) */
  const landings: number[] = [];
  let lastOverLeft: number | null = null, wasShown = false, edgeFar = 0, edgeAt = '', heldFrames = 0;
  /** how far any of him goes into the table's top, whatever he wears */
  let tableInto = 0, tableAt = '';
  /** what of the clothes grown for him came out through its upper face, the first time it did */
  let tableOut = '';
  /** how far the page cut into either hand at the deepest (m) and when */
  let cutDeepest = 0, cutAt = '';
  const headTurn = { min: Infinity, max: -Infinity }, handAt = new Vec3();
  const handFrom = hands.map(() => new Vec3()), handWent = hands.map(() => 0);
  /** his fingers against his table's book's solids over the loop (m), and where the deepest */
  let bookFingers = 0, bookAt = '';
  const tableBook = bookRead(s, false);
  /** his table's book's pages as they read to him (`pageFacing`), at their worst; the canary's: turned half round */
  let pageAway = Infinity, pageRight = Infinity, plantedAway = Infinity, plantedRight = Infinity;
  const frames = Math.round((SCHOLAR_LOOP + 8) / FRAME);
  hands.forEach((h, i) => h.getWorldPosition(handFrom[i]));
  for (let f = 0; f < frames; f++) {
    const t = s.loopAt;
    // (the canary's snap: his loop jumped on 20 s at once, half way)
    if (canary && f === frames >> 1) {
      s.loopAt = t + 20;
      snapped = true;
    }
    s.update(FRAME, null, false);
    let most = 0, which = '';
    joints.forEach((j, i) => {
      was.copy(before[i]);
      const turn = Maths.radToDeg(was.angleTo(j.quaternion));
      if (turn > most) {
        most = turn;
        which = j.name || `joint ${i}`;
      }
      before[i].copy(j.quaternion);
    });
    const crossed = s.loopAt < t;
    if (crossed && !snapped) wrap = Math.max(wrap, most);
    if (most > worst) {
      worst = most;
      worstAt = `${which} at ${t.toFixed(2)} s`;
    }
    const yaw = new Euler().setFromQuaternion(head.getWorldQuaternion(new Quat()), 'YXZ');
    headTurn.min = Math.min(headTurn.min, yaw.x);
    headTurn.max = Math.max(headTurn.max, yaw.x);
    hands.forEach((h, i) => {
      h.getWorldPosition(handAt);
      handWent[i] = Math.max(handWent[i], handAt.distanceTo(handFrom[i]));
    });
    if (tableBook) {
      const into = intoBook(s, tableBook);
      if (into.fingers > bookFingers) {
        bookFingers = into.fingers;
        bookAt = `${into.fat} at ${t.toFixed(2)} s`;
      }
      const facing = pageFacing(s, s.book.prints);
      pageAway = Math.min(pageAway, facing.away);
      pageRight = Math.min(pageRight, facing.right);
      if (canary && f === frames >> 2) {
        const turned = turnedRound(tableBook, () => pageFacing(s, s.book.prints));
        plantedAway = turned.away;
        plantedRight = turned.right;
      }
    }
    // (the page he turns against the blocks, and his fingertips against what they rest on)
    if (s.page.visible) {
      pageFrames++;
      const under = pageUnder(s);
      if (under.depth > pageDeepest) {
        pageDeepest = under.depth;
        pageShare = under.share;
        pageAt = `${t.toFixed(2)} s`;
      }
      lastOverLeft = under.overLeft;
      const cut = pageThroughHands(s, handPoints(s));
      for (const [h, depth] of cut.entries()) {
        if (depth > cutDeepest) {
          cutDeepest = depth;
          cutAt = `${h ? 'right' : 'left'} hand at ${t.toFixed(2)} s`;
        }
      }
      // (his fingers on its edge while it's fully in his hand)
      if (s.holding > 0.95) {
        heldFrames++;
        const from = fromEdge(s);
        if (from > edgeFar) {
          edgeFar = from;
          edgeAt = `${t.toFixed(2)} s`;
        }
      }
    } else if (wasShown && lastOverLeft !== null) landings.push(lastOverLeft);
    wasShown = s.page.visible;
    // (him against his table's top, read four times a second)
    if (f % 15 === 0) {
      const table = intoTable(s);
      if (table.into > tableInto) {
        tableInto = table.into;
        tableAt = `${table.what} at ${t.toFixed(2)} s`;
      }
      const [out] = tableOut || f % 30 ? [] : outThroughTop(s);
      if (out) tableOut = `${outSaid(out)} at ${t.toFixed(2)} s`;
    }
    const sunk = tipsSunk(s);
    if (sunk.depth > tipDeepest) {
      tipDeepest = sunk.depth;
      tipAt = `${sunk.finger} at ${t.toFixed(2)} s`;
    }
  }
  const headDeg = Maths.radToDeg(headTurn.max - headTurn.min);
  const lines = [
    `loop: ${SCHOLAR_LOOP} s posed at 60 a second; the most a joint turned in a frame ${worst.toFixed(2)}° (` +
    `${worstAt}), ` +
      `across the wrap ${wrap.toFixed(2)}°; his head's pitch over it ${headDeg.toFixed(1)}°, his hands went ` +
      `${handWent.map(d => d.toFixed(2)).join(' and ')} m (the left first)`,
    `the page he turns, over ${pageFrames} frames: ${
      pageDeepest > 0 ? `under the page blocks by ${
        (pageDeepest * 1000).toFixed(1)
      } mm at the deepest, ${
        (pageShare * 100).toFixed(0)
      }% of it under them then (${pageAt})` : 'never under the page blocks'
    }`,
    `his fingertips: ${
      tipDeepest > 0 ? `sunk ${
        (tipDeepest * 1000).toFixed(1)
      } mm at the deepest (${tipAt})` : 'never sunk into the book or the table'
    }`,
    `the page landing: ${
      landings.length ? landings.map(h => `${(h * 1000).toFixed(1)} mm`).join(', ') : 'never'
    } over the left half's print at each turn's last frame`,
    `his fingers on its edge while he holds it (${heldFrames} frames): ${
      (edgeFar * 100).toFixed(1)
    } cm from it at the farthest (${
      edgeAt
    })`,
    `the page against his hands: ${
      cutDeepest > 0 ? `through one by ${
        (cutDeepest * 1000).toFixed(1)
      } mm at the deepest (${cutAt})` : 'never through either'
    }`,
  ];
  const problems: string[] = [];
  const caught = canary && worst > SNAP;
  lines.push(
    `his fingers in his table's book: ${(bookFingers * 1000).toFixed(1)} mm at the deepest` +
    `${bookAt ? ` (${bookAt})` : ''}`
  );
  if (bookFingers > INTO_BOOK_MOST)
    problems.push(
      `his fingers ${(bookFingers * 1000).toFixed(1)} mm into his table's book, ${bookAt} (at most ` +
      `${INTO_BOOK_MOST * 1000})`
    );
  lines.push(
    `his table's book's pages: their tops at least ${pageAway.toFixed(2)} along his forward, their lines ` +
    `${pageRight.toFixed(2)} along his right`
  );
  lines.push(
    `${(tableInto * 1000).toFixed(0)} mm of him into his table's top at most${tableAt ? ` (${tableAt})` : ''}, ` +
    `${tableOut || 'nothing of him'} out through its upper face`
  );
  if (pageAway < PAGE_FACING.away || pageRight < PAGE_FACING.right)
    problems.push(
      `his table's book reads wrong to him: its pages' tops ${pageAway.toFixed(2)} along his forward (at least ${
        PAGE_FACING.away
      }), their lines ${
        pageRight.toFixed(2)
      } along his right (at least ${
        PAGE_FACING.right
      }: "Fix upside down book")`
    );
  if (canary) {
    const caughtRound = plantedAway < PAGE_FACING.away || plantedRight < PAGE_FACING.right;
    lines.push(
      `canary: his table's book turned half round ${caughtRound ? 'found' : 'unseen'} (its pages' tops ` +
      `${plantedAway.toFixed(2)} along his forward)`
    );
    if (!caughtRound) problems.push("the canary's table book turned round went unseen");
  }
  if (canary)
    lines.push(
      `canary: his loop jumped 20 s at once ${caught ? 'found' : 'unseen'} (${worst.toFixed(0)}° in a frame)`
    );
  if (!canary && worst > SNAP)
    problems.push(`a snap in his loop: ${worstAt} turned ${worst.toFixed(1)}° in a frame (most ${SNAP})`);
  if (wrap > SNAP) problems.push(`his loop snaps at its wrap: ${wrap.toFixed(1)}° in a frame`);
  if (!pageFrames) problems.push('the page he turns was never shown over the loop');
  if (pageDeepest > 0 && !canary)
    problems.push(
      `the page he turns goes under the book's page blocks: ${(pageDeepest * 1000).toFixed(1)} mm, ` +
      `${(pageShare * 100).toFixed(0)}% of it (${pageAt})`
    );
  if (tipDeepest > SINK)
    problems.push(`his fingertips sink into what they rest on: ${(tipDeepest * 1000).toFixed(1)} mm (${tipAt})`);
  if (landings.length < 2)
    problems.push(`the page landed ${landings.length} times over the loop, not at each of its 2 turns`);
  for (const h of landings)
    if (h > LANDED || h < 0)
      problems.push(`the page doesn't land flat on the left half: ${(h * 1000).toFixed(1)} mm over its print`);
  if (!heldFrames) problems.push('he never had the page in hand');
  if (edgeFar > AT_EDGE)
    problems.push(
      `he holds the page away from its edge: his fingers ${(edgeFar * 100).toFixed(1)} cm from it (${edgeAt})`
    );
  if (cutDeepest > 0)
    problems.push(`the page goes through his hand: ${(cutDeepest * 1000).toFixed(1)} mm (${cutAt})`);
  if (tableOut) problems.push(`he comes out through his table's upper face: ${tableOut}`);
  // (the canary's other fault: a table 5 cm lower, which he must be found out through at rest)
  if (canary) {
    s.loopAt = 5;
    s.update(0, null, false);
    const lapOut = outThroughTop(s, TABLE_LOWERED);
    lines.push(
      `canary: against a table ${TABLE_LOWERED * 100} cm lower ${
        lapOut.map(outSaid).join('; ') || 'nothing of him'
      } comes out through its top`
    );
    // (a page turned from a spine 1 cm lower, half way through lifting)
    const pivot = s.page.parent!;
    pivot.position.y -= LOWERED;
    // (early in its lift, where its root lies nearest the blocks: 40% of the way into the turn)
    s.loopAt = BEATS_TURN[0] + (BEATS_TURN[1] - BEATS_TURN[0]) * 0.4;
    s.update(0, null, false);
    const lowered = pageUnder(s);
    pivot.position.y += LOWERED;
    lines.push(
      `canary: a page turned from a spine ${LOWERED * 100} cm lower is under the blocks by ` +
      `${(lowered.depth * 1000).toFixed(1)} mm`
    );
    // (the prints drawn back from the spine)
    for (const printed of s.book.prints) printed.position.x += DRAWN_BACK;
    const drawn = spineGaps(s);
    for (const printed of s.book.prints) printed.position.x -= DRAWN_BACK;
    lines.push(
      `canary: prints drawn ${DRAWN_BACK * 100} cm back stop ${(drawn.print * 1000).toFixed(1)} mm short of the spine`
    );
    // (the page landing on his left hand as it rests: his hand read at rest, the page as it comes down)
    s.loopAt = 5;
    s.update(0, null, false);
    const resting = handPoints(s);
    // (all the way down its fall: near its end the page lies under all of the resting hand but its pads)
    let landedOn = 0;
    for (let share = 0.5; share <= 0.8; share += 0.02) {
      s.loopAt = BEATS_TURN[0] + (BEATS_TURN[1] - BEATS_TURN[0]) * share;
      s.update(0, null, false);
      landedOn = Math.max(landedOn, pageThroughHands(s, resting)[0]);
    }
    lines.push(`canary: the page landing on his left hand at rest cuts ${(landedOn * 1000).toFixed(1)} mm into it`);
    return { lines, problems, caught: caught && lapOut.length > 0 && lowered.depth > 0 && drawn.print > SPINE_GAP
      && landedOn > 0 };
  }
  if (headDeg < MOVES.head)
    problems.push(`his head hardly moves over the loop: ${headDeg.toFixed(1)}° (at least ${MOVES.head})`);
  for (const [i, went] of handWent.entries()) {
    if (went < MOVES.hand)
      problems.push(
        `his ${i ? 'right' : 'left'} hand hardly moves over the loop: ${went.toFixed(2)} m (at least ${MOVES.hand})`
      );
  }
  return { lines, problems, caught };
}

/** How far off the hero his face points, or while he's talked to off the talk's camera (deg). */
export function offHero(s: Scholar): number {
  const { head } = s;
  s.root.updateMatrixWorld(true);
  const from = head.getWorldPosition(new Vec3()),
    facing = new Vec3(0, 0, 1).applyQuaternion(head.getWorldQuaternion(new Quat()));
  const to = (G.talkEye?.clone() ?? G.player.pos.clone().setY(G.player.pos.y + 1.55)).sub(from).normalize();
  return Maths.radToDeg(facing.angleTo(to));
}

/** how long after the hero has walked in his coat may still be coming to rest on him (frames), how often it's read, and
 *  for how long */
const MET = { most: 15, every: 5, watched: 180 };

/** His coat as a hero walks in on him sat reading: it hangs from the first he's seen of, so it's to lie on him by then,
 *  never over his table. As the player sees him, and from his side while it isn't. */
async function coatMet(lab: Lab, s: Scholar): Promise<{ lines: string[]; problems: string[]; moments: Pictured[] }> {
  const moments = [await lab.screen('scholar-met', ['as the hero has walked in'])];
  let last = -1, worst = '', inBy = 0;
  for (let frame = 0; frame <= MET.watched; frame += MET.every) {
    const [out] = outThroughTop(s);
    if (out) last = frame;
    if (out && out.inBy > inBy) {
      inBy = out.inBy;
      worst = outSaid(out);
      const edge = s.root.parent!.localToWorld(new Vec3(0, 0.8, 0.3));
      moments.push(
        lab.picture(`scholar-met-${frame}`, ['front', 'left', 'above'], [`${frame} frames on: ${worst}`], {
          at: edge,
          distance: 1.4,
        })
      );
    }
    await lab.step(MET.every);
  }
  const line = last < 0 ? 'walked in on, nothing of him is out through his table'
    : `walked in on, he's out through his table's upper face for ${last} frames: ${worst}`;
  return { lines: [line], problems: last > MET.most ? [`${line} (at most ${MET.most})`] : [], moments };
}

/** how long he's moved up to a point of his loop before it's pictured (s) */
const SETTLED = 1.5;

/** Him pictured at `beats` of his loop from each side, the hero by the
 * door facing as he does; and what of him comes out
 *  through the upper face of his table then. */
async function loopPictured(lab: Lab, s: Scholar, beats: readonly (readonly [number, string])[], asked?: string[]):
  Promise<{ lines: string[]; moments: Pictured[] }> {
  const lines: string[] = [];
  const moments: Pictured[] = [];
  const { x, z, turn } = SCHOLAR_DESK;
  const placed = new Vec3(3.5, 0, 3.2);
  G.player.place(placed, turn);
  await lab.step(400);
  const views = (asked ?? ['front', 'left', 'right', 'back', 'above']) as ViewName[];
  const ahead = (d: number, y: number) => new Vec3(x + Math.sin(turn) * d, y, z + Math.cos(turn) * d);
  // (his arms on the table: framed on its near edge, as from play the sleeves were seen through it)
  const chest = ahead(0, 1.0), face = ahead(0.08, 1.2), arms = ahead(0.3, s.table.top + 0.05);
  // (his book, from above: framed on its spine, close enough to see a page lying on the blocks or under them)
  const book = s.page.parent!.getWorldPosition(new Vec3());
  for (const [t, what] of beats) {
    // (come to as he moves, so his clothes hang as they do in play)
    s.loopAt = Math.max(0, t - SETTLED);
    for (let frame = Math.round((t - s.loopAt) / FRAME); frame > 0; frame--) s.update(FRAME, null, false);
    lines.push(
      `${what}: out through his table's upper face: ${outThroughTop(s).map(outSaid).join('; ') || 'nothing'}`
    );
    moments.push(
      lab.picture(`scholar-${what.replace(/\s+/g, '-')}`, views, [`${what} (${t} s of ${SCHOLAR_LOOP})`], {
        at: chest,
        distance: 1.7,
      })
    );
    moments.push(
      lab.picture(`scholar-${what.replace(/\s+/g, '-')}-face`, ['front', 'left'], [`${what}: his face`], {
        at: face,
        distance: 0.75,
      })
    );
    moments.push(
      lab.picture(
        `scholar-${what.replace(/\s+/g, '-')}-arms`,
        ['front', 'left', 'right'],
        [`${what}: his arms on the table`],
        { at: arms, distance: 1.1 }
      )
    );
    // (his left forearm close, from his left and ahead: where his quill stood up through its sleeve, from play)
    const elbowL = s.root.getObjectByName('scholar elbowL')!.getWorldPosition(new Vec3());
    const forearm = s.root.getObjectByName('scholar handL')!.getWorldPosition(new Vec3()).lerp(elbowL, 0.5);
    moments.push(
      lab.picture(
        `scholar-${what.replace(/\s+/g, '-')}-forearm`,
        ['left', 'front'],
        [`${what}: his left forearm close`],
        { at: forearm, distance: 0.6 }
      )
    );
    // (and from above ahead of him, as a player standing at his table looks down at it: the close-ups turn with the
    // hero's facing, so the hero turned round makes their view from above and behind one from above and ahead)
    G.player.place(placed, turn + Math.PI);
    moments.push(
      lab.picture(
        `scholar-${what.replace(/\s+/g, '-')}-table`,
        ['above'],
        [`${what}: his book from above, ahead of him`],
        { at: book, distance: 0.8 }
      )
    );
    G.player.place(placed, turn);
  }
  return { lines, moments };
}

/** `lab scholar`. */
export async function scholar(lab: Lab, options: ScholarOptions): Promise<Report> {
  await toVillage(lab);
  const room = builtRoom('library');
  if (!room) return { text: 'no library: the lobby is not the village', problems: ['no rooms built'] };
  lab.drawing = true;
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  await viewAs(lab, 'third');
  const door = villageObject('libraryDoor')!;
  await stand(lab, door.stand, 0);
  // (a house's door takes E held, as a player holds it: tapped, as it was opened when this was written, it took him
  // nowhere and the command failed at the door)
  problems.push(...await holdThroughDoor(lab, door, moments, null));
  await lab.until(() => G.arena.room === 'library', DOOR_FRAMES, "the library's door never took him in");
  await lab.step(15);
  const s = room.folk?.();
  // (held at his table for the checks of him sat reading; his rounds are let go after them)
  const rounds = room.rounds?.();
  if (rounds) rounds.hold = true;
  if (!s) return { text: 'the library has no scholar seated', problems: ['no scholar seated'] };
  if (options.grown) {
    const { scholarGrown } = await import('./scholarGrown');
    const grown = await scholarGrown(lab, s, options.canary);
    return { ...grown, problems: [...problems, ...grown.problems] };
  }
  if (options.cost) {
    const { scholarCost } = await import('./scholarCost');
    const cost = await scholarCost(lab, s, options.canary);
    return { text: cost.lines.join('\n'), problems: [...problems, ...cost.problems], moments: [] };
  }
  if (options.clip && rounds) {
    const { scholarClip } = await import('./scholarClip');
    return scholarClip(lab, s, rounds);
  }
  if (options.grips && rounds) {
    const swept = await gripsSwept(lab, s, rounds, options.share);
    return { text: swept.lines.join('\n'), problems: swept.problems, moments: [] };
  }
  if (options.tasks && rounds) {
    const followed = await tasksFollowed(lab, s, rounds, options.tasks, options.canary);
    return { text: followed.lines.join('\n'), problems: followed.problems, moments: followed.moments };
  }
  if (options.at) {
    const met = await coatMet(lab, s);
    lines.push(...met.lines);
    problems.push(...met.problems);
    moments.push(...met.moments);
    const pictured = await loopPictured(lab, s, options.at.map((t) => [t, `${t} s`] as const), options.views);
    return { text: [...lines, ...pictured.lines].join('\n'), problems, moments: [...moments, ...pictured.moments] };
  }
  let triangles = 0;
  s.root.traverse(o => {
    const m = o as Mesh;
    if (m.isMesh && m.visible) triangles += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3;
  });
  lines.push(`Brother Hollis seated, ${Math.round(triangles / 1000)}k triangles`);

  // --- every book in the room the shelves' model: none a leather box, as the stacks on the floor were ---
  const books = roomBooks(room.group);
  lines.push(
    `the room's books: ${books.model} drawn as the shelves' model; ${books.boxes} meshes of the old leather boxes`
  );
  if (books.boxes)
    problems.push(
      `the library has ${
        books.boxes
      } meshes of leather book boxes (from play: "These models are not same as books on shelves")`
    );
  if (options.canary) {
    const old = new Mesh(shapes.box(0.3, 0.055, 0.24), new LitMaterial({ name: OLD_BOOK }));
    room.group.add(old);
    const planted = roomBooks(room.group).boxes;
    old.removeFromParent();
    lines.push(`canary: a leather box laid in the room ${planted ? 'found' : 'went unseen'}`);
    if (!planted) problems.push('canary: a leather box laid in the room went unseen');
  }

  // --- the book: its printed pages to the spine, its halves meeting there ---
  const gaps = spineGaps(s);
  lines.push(
    `the book: its prints stop ${(gaps.print * 1000).toFixed(1)} mm short of the spine, its halves ` +
    `${(gaps.halves * 1000).toFixed(1)} mm apart at it`
  );
  if (gaps.print > SPINE_GAP)
    problems.push(
      `the book's printed pages stop ${(gaps.print * 1000).toFixed(1)} mm short of the spine (at most ` +
      `${SPINE_GAP * 1000})`
    );
  if (gaps.halves > SPINE_GAP)
    problems.push(`the book's halves stand ${(gaps.halves * 1000).toFixed(1)} mm apart at the spine`);

  // --- the loop, posed through ---
  const loop = walkLoop(s, options.canary);
  lines.push(...loop.lines);
  problems.push(...loop.problems);
  if (options.canary) {
    lines.push(`canary: ${loop.caught ? 'every planted fault found' : 'a planted fault went unseen'}`);
    if (!loop.caught) problems.push('canary: a planted fault went unseen');
    // (and his rounds' own: a book he carries off his hands)
    if (rounds) {
      const planted = await roundsChecked(lab, s, rounds, true);
      lines.push(...planted.lines);
      problems.push(...planted.problems);
    }
    return { text: lines.join('\n'), problems, moments };
  }

  // --- glanced at as the hero comes near; looked away from as he goes ---
  const him = villageObject('scholar')!, facingHim = Math.atan2(him.at[0] - him.stand[0], him.at[1] - him.stand[1]);
  await stand(lab, him.stand, facingHim);
  await lab.step(60);
  const glanced = offHero(s);
  await stand(lab, [0, -2.2], 0);
  await lab.step(300);
  const away = offHero(s);
  lines.push(
    `a hero come near: his face ${glanced.toFixed(0)}° off him; walked off and 5 s on, ${away.toFixed(0)}° off him`
  );
  if (glanced > LOOKED.at)
    problems.push(`he never looked up at a hero come near: his face ${glanced.toFixed(0)}° off him`);
  if (away < LOOKED.away)
    problems.push(`he kept looking at the hero after he walked off: ${away.toFixed(0)}° off him`);

  // --- talked to: held in his eye (stood beside his table, the over the shoulder camera looking past him: it looks
  // down the room, to its back wall, whichever way the hero faces) ---
  await stand(lab, SEEN_FROM, Math.PI);
  await lab.step(400);
  await useByE(lab, him, problems);
  await lab.step(90);
  const talking = offHero(s);
  lines.push(`talked to: his face ${talking.toFixed(0)}° off the hero`);
  if (talking > LOOKED.at) problems.push(`talked to, he didn't look at the hero: ${talking.toFixed(0)}° off him`);
  moments.push(await lab.screen('scholar-talk', ['talked to, as the player sees it']));
  await lab.step(1, () => ({ keys: ['escape'] }));
  await lab.step(240);
  moments.push(await lab.screen('scholar-third', ['as the player sees him from his table']));

  // --- pictured at points of his loop, the hero by the door facing as he does ---
  moments.push(...(await loopPictured(lab, s, BEATS, options.views)).moments);

  // --- his rounds: let go from his table, followed through a browse, a keep and a restock ---
  if (rounds) {
    const done = await roundsChecked(lab, s, rounds, false);
    lines.push(...done.lines);
    problems.push(...done.problems);
    moments.push(...done.moments);
  }
  return { text: lines.join('\n'), problems, moments };
}
