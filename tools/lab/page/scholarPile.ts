// Brother Hollis's books between his hands, his table's stack and a gap on a shelf (#1799): whether the stack's book
// stands as he carries it and in its gap, whether his arms cross as he lays one down or takes one up, and what of the
// room, the stack or his clothes goes into a shut book he holds, whether his arms go through the room as they reach
// for one, how far his wrist is bent holding it, and how deep his fingers are in one they only touch
// (`bookThrough.ts`). A book he had laid there himself was taken a quarter turn out: it rose with neither hand on it,
// went to its shelf flat as a tray and into its gap lying down, and every reading passed, as each read the shelf's own
// book alone.
import { Mesh, Node, Quat, Vec3 } from './sceneApi.ts';
import type { Scholar } from '../../../src/entities/models/scholar';
import type { Rounds } from '../../../src/world/scholarRounds';
import { bookRead, grabRead } from './bookHold';
import { ArmsWatch, armsLine, armsProblems } from './scholarArms';
import { BorneWatch } from './scholarBorne';
import {
  bookThrough, deepInLimb, limbThrough, pointsAlong, standingFaces, type Through,
} from './bookThrough';
import { deepInFingers, fingersOf, FINGERS_MOST } from './handsMeet';
import { builtRoom } from './roomFrame';
import { WornInBook } from './wornInBook';

/** the name of each book of his table's stack, and of the shelf's book in his hands */
const STACKED = 'scholar desk books';
const HELD = 'library held book';
/** how far off standing the stack's book may be as he carries it (deg: its top some 23 from him) and in its
 *  gap */
const LEANS_MOST = { carried: 32, shelved: 1 };
/** how far his left palm may be past his right, to his right, with a shut book in his hands (m) */
const CROSSED_MOST = 0.02;
/** how deep anything may go into the shut book he holds (m): what it stands or lies on touches it */
const THROUGH_MOST = 0.004;
/** how far his hand may be bent to its side holding a book (deg: a wrist goes some 40 that way) */
const BENT_MOST = 45;
/** how far either hand may be folded up or down off its forearm's line, reaching for a book or holding one (deg: a
 * wrist
 *  goes some 70 either way; 67 at a shelf and 79 at his chest read as limp) */
const FOLDED_MOST = 62;
/** how far over what's let a planted bend is (deg) */
const PLANT_OVER = 12;
/** how deep a finger may be in a book it only touches: hooked over its top, or pushing it home by its spine (m) */
const TOUCH_MOST = 0.004;
/** the beats his hands are at a book in, shut or open */
const AT_BOOKS = /book/;
/** the beats he takes a book or puts one away in, and how far he may go in a frame of one (m: a step to the case, half
 *  a metre a second) */
const AT_CASE = /^(taking a book|squaring|putting a book back|shelving|laying|picking)/;
const SLID_MOST = 0.0085;
/** what of the room's isn't read where it first stood: he and his chair, the books in his hands */
const MOVES = ['scholar root', 'scholar chair', HELD, 'library open held book', STACKED];
/** the slight things on his table, which an arm's middle line passes by as its sleeve goes through them; how far round
 *  that line his sleeve and his hand are (m), and how deep one of them may be in either (m: a sleeve gives) */
const SLIGHT = /^scholar desk (quill|inkwell|candle)/;
const ARM_ROUND = { sleeve: 0.045, hand: 0.02 };
const SLIGHT_MOST = 0.004;
/** the beat he carries the stack's book in, stood up by then */
const CARRYING = 'carrying a book to its shelf';

/** What a round showed of them, each at its worst. */
export interface PileSeen {
  /** the frames he carried the stack's book, and how far off standing it was (deg) */
  carried: number;
  leans: number;
  /** how far off standing it was left in its gap (deg), or null if none was shelved */
  shelved: number | null;
  /** how far his left palm was past his right (m; negative: each on its own side), and in which beat */
  crossed: number;
  crossedAt: string;
  /** the deepest anything went into it (m), what, and in which beat */
  through: Through & { doing: string };
  /** the clothes he's seen in against the book in his hands, shut or open */
  worn: WornInBook;
  /** each thing of the room his arms went through: which arm, what, and in which beat */
  armsThrough: Map<string, string>;
  /** the farthest he went in a frame as he took a book or put one away, stepping to the case (m), and in which beat */
  slid: number;
  slidAt: string;
  /** how far his right hand was bent to its side at the wrist as he held a book (deg), and in which beat */
  bent: number;
  bentAt: string;
  /** how far a hand of his was folded up or down off its forearm (deg) at a book, which, and in which beat */
  folded: number;
  foldedAt: string;
  /** the deepest a finger of his was in a book it touched and didn't hold (m), and which, in which beat */
  touched: number;
  touchedAt: string;
  /** the deepest his fingers were in his other hand's at a book (m), and in which beat */
  meet: number;
  meetAt: string;
  /** his arms at a shut book: his left hand in it, and how fast each goes */
  arms: ArmsWatch;
  /** what bears a book on its way to or from a shelf, and his fingers in his stack's books */
  borne: BorneWatch;
  /** each planted fault, and whether it was seen */
  planted: Map<string, boolean>;
}

/** Whether what he carries is the stack's book. */
export const ofStack = (carried: { name: string } | null): boolean => carried?.name === STACKED;

/** How far off standing a book is (deg): the way up it (its own y, as every book of the rounds is made) from upright.
 *  Read by its longest side, a book deeper than it's tall read as lying down where it stood. */
function offStanding(book: Mesh): number {
  book.updateWorldMatrix(true, false);
  const up = new Vec3(0, 1, 0).applyQuaternion(book.getWorldQuaternion(new Quat()));
  return Math.acos(Math.max(-1, Math.min(1, up.y))) * 180 / Math.PI;
}

/** How far his left palm is past his right, to his right (m), as he faces (`yaw`, the world's). */
function pastEachOther([leftPalm, rightPalm]: Vec3[], yaw: number): number {
  const toHisLeft = new Vec3(Math.cos(yaw), 0, -Math.sin(yaw));
  return rightPalm.clone().sub(leftPalm).dot(toHisLeft);
}

/** Reads a round's shut books a frame at a time. */
export class PileWatch {
  readonly seen: PileSeen;
  private readonly started = (): PileSeen => ({
    carried: 0, leans: 0, shelved: null, crossed: -Infinity, crossedAt: '', through: { deep: 0, into: '', doing: '' },
    worn: new WornInBook(this.s), armsThrough: new Map(), slid: 0, slidAt: '',
    bent: 0, bentAt: '', folded: 0, foldedAt: '', touched: 0, touchedAt: '', meet: 0, meetAt: '',
    arms: new ArmsWatch(),
    borne: new BorneWatch(),
    planted: new Map(),
  });
  private last: Mesh | null = null;
  private readonly room = builtRoom('library').group;
  private readonly standing = standingFaces(this.room, (node) => MOVES.includes(node.name));

  /** each slight thing on his table, by its name: the points along it */
  private readonly slight = new Map<string, Vec3[]>();

  constructor(private readonly s: Scholar) {
    this.seen = this.started();
    this.room.traverse((node: Node) => {
      if ((node as Mesh).isMesh && SLIGHT.test(node.name)) this.slight.set(node.name, pointsAlong(node as Mesh));
    });
  }

  /** A frame of him, `dt` long (s): what he carries, his palms (left, right) and the way he faces. */
  read(rounds: Rounds, palms: Vec3[], yaw: number, dt: number): void {
    const book = rounds.carried as Mesh | null;
    const atBook = !this.s.act.sit && AT_BOOKS.test(rounds.doing);
    this.seen.arms.read(this.s, atBook ? rounds.doing : null, book?.visible ? book : null, dt);
    if (atBook) this.readBorne(rounds, book?.visible ? book : null, dt);
    if (!this.s.act.sit) this.readArms(rounds.doing);
    if (atBook) {
      this.readWrists(rounds.doing);
      this.readFingers(rounds.doing);
    }
    this.readSteps(rounds.doing);
    if (!this.s.act.sit) this.seen.worn.read(bookRead(this.s, true) ?? (book?.visible ? book : null),
      this.moment(rounds.doing));
    if (this.last && !book) this.seen.shelved = offStanding(this.last);
    this.last = ofStack(book) ? book : null;
    if (!book?.visible || !(ofStack(book) || book.name === HELD)) return;
    const through = bookThrough(book, this.standing, this.stacked(book));
    if (through.deep > this.seen.through.deep) {
      const near = through.where!.toArray().map((metres) => metres.toFixed(2)).join(' ');
      const { position } = this.s.root;
      const at = `he at ${position.x.toFixed(2)} ${position.z.toFixed(2)}, facing ${(yaw * 180 / Math.PI).toFixed(0)}°`;
      this.seen.through = { ...through, doing: `${this.moment(rounds.doing)}, near ${near}, ${at}` };
    }
    this.readTouch(rounds, book);
    const crossed = pastEachOther(palms, yaw);
    if (crossed > this.seen.crossed) {
      this.seen.crossed = crossed;
      this.seen.crossedAt = rounds.doing;
    }
    if (!ofStack(book) || rounds.doing !== CARRYING) return;
    if (!this.seen.carried) this.plant(book, palms, yaw);
    this.seen.carried++;
    this.seen.leans = Math.max(this.seen.leans, offStanding(book));
  }

  /** The beat he's at and how long he's been at it. */
  private moment(doing: string): string {
    return `${doing}, ${this.seen.arms.since().toFixed(2)} s into it`;
  }

  /** What bears the shut `book` in his hands, and his fingers against the stack's others. */
  private readBorne(rounds: Rounds, book: Mesh | null, dt: number): void {
    const { arms, borne } = this.seen;
    const others = book ? this.stacked(book) : this.stacked(null);
    borne.read(this.s, rounds.doing, arms.since(), book, dt, this.standing, others);
  }

  /** His fingers against his other hand's. */
  private readFingers(doing: string): void {
    const deep = deepInFingers(fingersOf(this.s, 0), fingersOf(this.s, 1));
    if (deep > this.seen.meet) {
      this.seen.meet = deep;
      this.seen.meetAt = doing;
    }
  }

  /** where he was a frame ago */
  private was: Vec3 | null = null;

  /** Frames stepped unread (a picture's): how far he goes in one is read again from here. */
  skipped(): void {
    this.seen.arms.skipped();
    this.was = null;
  }

  /** How far he goes in a frame as he reaches to a case or his stack. */
  private readSteps(doing: string): void {
    const slid = AT_CASE.test(doing) ? this.stepped() : 0;
    this.was = this.s.root.getWorldPosition(new Vec3());
    if (slid > this.seen.slid) {
      this.seen.slid = slid;
      this.seen.slidAt = doing;
    }
  }

  /** How far he is from where he was a frame ago (m). */
  private stepped(): number {
    return this.was ? this.s.root.getWorldPosition(new Vec3()).distanceTo(this.was) : 0;
  }

  /** Each arm from its elbow to its farthest fingertip, against the room. */
  private readArms(doing: string): void {
    this.s.hands.forEach((_, k) => {
      const side = k ? 'R' : 'L';
      const elbow = this.jointAt(`scholar elbow${side}`);
      const wrist = this.jointAt(`scholar hand${side}`);
      const farthest = this.farthestTip(k);
      const into = limbThrough([elbow, wrist, farthest], this.standing);
      if (into) this.armIn(k, into, doing);
      for (const thing of this.slightIn(elbow, wrist, farthest)) {
        this.armIn(k, thing, doing);
      }
    });
  }

  /** An arm of his (0 his left, 1 his right) through `thing`: kept with when it first was in this beat, and where he
   *  stood and faced. */
  private armIn(hand: number, thing: string, doing: string): void {
    const what = `his ${hand ? 'right' : 'left'} arm through ${thing}, ${doing}`;
    if (this.seen.armsThrough.has(what)) return;
    const { position, rotation } = this.s.root;
    const [x, z, yaw] = [position.x, position.z, rotation.y].map((value) => value.toFixed(2));
    this.seen.armsThrough.set(what, `${this.seen.arms.since().toFixed(2)} s into it, he at ${x}, ${z} facing ${yaw}`);
  }

  /** The slight things on his table that an arm's sleeve or hand is through. */
  private slightIn(elbow: Vec3, wrist: Vec3, tip: Vec3): string[] {
    return [...this.slight].filter(([, points]) => (
      Math.max(deepInLimb(elbow, wrist, ARM_ROUND.sleeve, points), deepInLimb(wrist, tip, ARM_ROUND.hand, points))
        > SLIGHT_MOST
    )).map(([name]) => name);
  }

  /** His wrists, his hands at a book: how far his right is bent to its side, and how far each is folded up or down. */
  private readWrists(doing: string): void {
    const { side } = this.wristBent();
    if (side > this.seen.bent) {
      this.seen.bent = side;
      this.seen.bentAt = this.moment(doing);
    }
    const there = [this.s.act.reachL, this.s.act.reachR];
    for (const hand of [0, 1]) {
      const { fold } = this.wristBent(hand);
      if (there[hand] < 0.99 || fold <= this.seen.folded) continue;
      this.seen.folded = fold;
      this.seen.foldedAt = `his ${hand ? 'right' : 'left'}, ${doing}`;
    }
  }

  /** His right fingers in a book they touch before he has it or as he lets it go. */
  private readTouch(rounds: Rounds, book: Mesh): void {
    if (rounds.gripped) return;
    const { into, at } = grabRead(this.s, book);
    if (into <= this.seen.touched) return;
    this.seen.touched = into;
    this.seen.touchedAt = `${at}, ${this.moment(rounds.doing)}`;
  }

  /** A hand's lines (0 his left, 1 his right; world): his forearm's down to the wrist, his hand's from there to his
   *  knuckles, and across it from his first finger's knuckle to his last's. */
  private handLines(hand: number): { forearm: Vec3; knuckles: Vec3; across: Vec3 } {
    const which = hand ? 'R' : 'L';
    const wrist = this.jointAt(`scholar hand${which}`);
    // (each finger's three joints after the wrist's)
    const joints = [this.s.hands[hand].thumb,
      ...this.s.hands[hand].f].flatMap(d => d.j).map((bone) => bone.getWorldPosition(new Vec3()));
    return {
      forearm: wrist.clone().sub(this.jointAt(`scholar elbow${which}`)).normalize(),
      knuckles: joints[1].clone().lerp(joints[10], 0.5).sub(wrist).normalize(),
      across: joints[10].clone().sub(joints[1]).normalize(),
    };
  }

  /** How far a hand (0 his left, 1 his right) is off its forearm's line (deg): to its side, and in all. (In all, not in
   *  the plane his hand opens and closes in: bent to its side, there was little of his forearm left in that plane, and
   *  it read 177 degrees.) */
  private wristBent(hand = 1): { side: number; fold: number } {
    const { forearm, knuckles, across } = this.handLines(hand);
    const side = Math.asin(Math.min(1, Math.abs(forearm.dot(across))));
    return { side: side * 180 / Math.PI, fold: forearm.angleTo(knuckles) * 180 / Math.PI };
  }

  /** Where a joint of his is (world). */
  private jointAt(name: string): Vec3 {
    return this.s.root.getObjectByName(name)!.getWorldPosition(new Vec3());
  }

  /** The other books of his table's stack. */
  private stacked(book: Mesh | null): Mesh[] {
    const others: Mesh[] = [];
    this.room.traverse((node: Node) => {
      if (node.name === STACKED && node !== book) others.push(node as Mesh);
    });
    return others;
  }

  /** The canaries: the book a quarter turn out in his hands, then down in the stack's next book, in his chest and at
   *  his fingertip, his arm through the floor, his hand bent, he slid along, and his palms each where the other is. */
  private plant(book: Mesh, palms: Vec3[], yaw: number): void {
    const was = book.quaternion.clone();
    book.quaternion.multiply(new Quat().setFromAxisAngle(new Vec3(0, 0, 1), Math.PI / 2));
    this.seen.planted.set('the book a quarter turn out', offStanding(book) > LEANS_MOST.carried);
    book.quaternion.copy(was);
    const at = book.position.clone();
    const others = this.stacked(book);
    book.parent!.worldToLocal(others[others.length - 1].getWorldPosition(book.position));
    const sunk = bookThrough(book, this.standing, others);
    this.seen.planted.set('the book down in the stack', sunk.deep > THROUGH_MOST);
    const wrist = this.jointAt('scholar handR');
    const floored = limbThrough([wrist, wrist.clone().setY(-1)], this.standing);
    this.seen.planted.set('his arm through the floor', floored !== '');
    // (his sleeve's edge at the quill, his arm's own line past it)
    const [quill] = [...this.slight].find(([name]) => name.includes('quill'))?.[1] ?? [];
    const beside = quill?.clone().add(new Vec3(ARM_ROUND.sleeve / 2, 0, 0));
    const upright = (by: number) => beside!.clone().setY(beside!.y + by);
    const pricked = beside && this.slightIn(upright(-0.1), upright(0.1), beside);
    this.seen.planted.set('his sleeve through the quill', !!pricked?.length);
    // (its middle at his longest fingertip)
    book.position.copy(book.parent!.worldToLocal(this.farthestTip()));
    book.updateWorldMatrix(true, false);
    this.seen.planted.set('his finger in the book', grabRead(this.s, book).into > TOUCH_MOST);
    for (const [what, caught] of this.seen.arms.plant(this.s, book)) this.seen.planted.set(what, caught);
    book.position.copy(at);
    book.updateWorldMatrix(true, false);
    for (const [what, caught] of this.seen.borne.plant(this.s, book, others)) this.seen.planted.set(what, caught);
    this.plantWrist();
    this.plantStep();
    this.seen.planted.set('his fingers in his other hand', this.fingersPut() > FINGERS_MOST);
    this.seen.planted.set('his hands swapped', pastEachOther([palms[1], palms[0]], yaw) > CROSSED_MOST);
  }

  /** The tip of a hand's farthest finger (0 his left, 1 his right; world). */
  private farthestTip(hand = 1): Vec3 {
    const wrist = this.jointAt(`scholar hand${hand ? 'R' : 'L'}`);
    const tips = [this.s.hands[hand].thumb,
      ...this.s.hands[hand].f].flatMap(d => d.j).map((bone) => bone.getWorldPosition(new Vec3()));
    return tips.reduce((a, b) => (b.distanceTo(wrist) > a.distanceTo(wrist) ? b : a));
  }

  /** The canaries: his right hand put straight on its forearm, then folded, and bent to its side, by more than a wrist
   *  goes. (Turned from however he held the book, the bend to its side went unseen where his hand was folded.) */
  private plantWrist(): void {
    const hand = this.s.root.getObjectByName('scholar handR')!;
    const parent = hand.parent!.getWorldQuaternion(new Quat());
    const { forearm, knuckles, across } = this.handLines(1);
    const straight = new Quat().setFromUnitVectors(knuckles, forearm);
    const palm = across.clone().applyQuaternion(straight).cross(forearm).normalize();
    const readTurned = (axis: Vec3, by: number): { side: number; fold: number } => {
      const was = hand.quaternion.clone();
      const turn = new Quat().setFromAxisAngle(axis, by * Math.PI / 180).multiply(straight);
      hand.quaternion.premultiply(parent).premultiply(turn).premultiply(parent.clone().invert());
      hand.updateWorldMatrix(true, true);
      const read = this.wristBent();
      hand.quaternion.copy(was);
      hand.updateWorldMatrix(true, true);
      return read;
    };
    const folded = readTurned(across.clone().applyQuaternion(straight), FOLDED_MOST + PLANT_OVER);
    this.seen.planted.set('his hand folded over', folded.fold > FOLDED_MOST);
    this.seen.planted.set('his hand bent to its side', readTurned(palm, BENT_MOST + PLANT_OVER).side > BENT_MOST);
  }

  /** The canary: a finger of his right hand laid across one of his left's, how deep it reads. */
  private fingersPut(): number {
    const [one] = fingersOf(this.s, 0);
    const middle = one.from.clone().lerp(one.to, 0.5);
    const across = { from: middle.clone().setY(middle.y - 0.02), to: middle.clone().setY(middle.y + 0.02) };
    return deepInFingers([one], [across]);
  }

  /** The canary: he a hand's breadth along in one frame. */
  private plantStep(): void {
    this.s.root.position.x += 0.1;
    this.s.root.updateWorldMatrix(true, false);
    this.seen.planted.set('he slid along', this.stepped() > SLID_MOST);
    this.s.root.position.x -= 0.1;
    this.s.root.updateWorldMatrix(true, true);
  }
}

/** What a round showed of them, in a line. */
export function pileLine(seen: PileSeen): string {
  const parts: string[] = [];
  const mm = (metres: number) => (metres * 1000).toFixed(1);
  if (seen.crossed > -Infinity) {
    const by = Math.abs(seen.crossed * 100).toFixed(1);
    parts.push(`his left palm ${by} cm ${seen.crossed > 0 ? 'past' : 'clear of'} his right (${seen.crossedAt})`);
    const { deep, into, doing } = seen.through;
    parts.push(`${into || 'nothing'} ${mm(deep)} mm into the book${doing ? ` (${doing})` : ''}`);
    parts.push(`his right wrist bent ${seen.bent.toFixed(0)}° to its side (${seen.bentAt})`);
    parts.push(`a hand folded ${seen.folded.toFixed(0)}° (${seen.foldedAt})`);
    parts.push(`his fingers ${mm(seen.touched)} mm into a book they only touch (${seen.touchedAt})`);
    parts.push(`his fingers ${mm(seen.meet)} mm into his other hand's${seen.meetAt ? ` (${seen.meetAt})` : ''}`);
    parts.push(`${mm(seen.slid)} mm a frame at most as he stepped to a case (${seen.slidAt})`);
    parts.push(armsLine(seen.arms));
    parts.push(seen.borne.line());
    parts.push(seen.armsThrough.size ? [...seen.armsThrough.keys()].join(', ') : 'his arms through nothing');
  }
  parts.push(seen.worn.line());
  if (seen.carried) parts.push(`the stack's book ${seen.leans.toFixed(0)}° off standing as he carried it`);
  if (seen.shelved !== null) parts.push(`${seen.shelved.toFixed(0)}° in its gap`);
  for (const [what, caught] of seen.planted) parts.push(`canary: ${what} ${caught ? 'caught' : 'went unseen'}`);
  return parts.length ? `the books in his hands: ${parts.join(', ')}` : 'no shut book in his hands';
}

/** What's wrong with them in the round `name`. */
export function pileProblems(name: string, seen: PileSeen): string[] {
  const problems: string[] = [];
  const say = (what: string) => problems.push(`rounds (${name}): ${what}`);
  const mm = (metres: number) => (metres * 1000).toFixed(1);
  if (seen.crossed > CROSSED_MOST) {
    say(`his arms crossed, his left palm ${(seen.crossed * 100).toFixed(1)} cm past his right, ${seen.crossedAt}`);
  }
  const { deep, into, doing } = seen.through;
  if (deep > THROUGH_MOST) {
    say(`${into} ${mm(deep)} mm into the book he holds, ${doing} (at most ${THROUGH_MOST * 1000})`);
  }
  for (const [through, when] of seen.armsThrough) say(`${through}, ${when}`);
  for (const wrong of [...armsProblems(seen.arms), ...seen.borne.problems(), ...seen.worn.problems()]) say(wrong);
  if (seen.slid > SLID_MOST) {
    say(`he slid ${(seen.slid * 1000).toFixed(0)} mm in a frame, ${seen.slidAt} (at most ${SLID_MOST * 1000})`);
  }
  if (seen.bent > BENT_MOST) {
    say(`his right wrist bent ${seen.bent.toFixed(0)}° to its side, ${seen.bentAt} (at most ${BENT_MOST})`);
  }
  if (seen.folded > FOLDED_MOST) {
    say(`a hand folded ${seen.folded.toFixed(0)}° off its forearm: ${seen.foldedAt} (at most ${FOLDED_MOST})`);
  }
  if (seen.touched > TOUCH_MOST) {
    say(`${mm(seen.touched)} mm of ${seen.touchedAt} in a book he only touches (at most ${TOUCH_MOST * 1000})`);
  }
  if (seen.meet > FINGERS_MOST) {
    say(`his fingers ${mm(seen.meet)} mm into his other hand's, ${seen.meetAt} (at most ${FINGERS_MOST * 1000})`);
  }
  if (seen.leans > LEANS_MOST.carried) {
    say(`the stack's book carried ${seen.leans.toFixed(0)}° off standing (at most ${LEANS_MOST.carried})`);
  }
  if ((seen.shelved ?? 0) > LEANS_MOST.shelved) {
    say(`the stack's book left ${seen.shelved!.toFixed(0)}° off standing in its gap`);
  }
  if (name === 'restock' && !seen.carried) say('the stack\'s book never carried (nothing measured)');
  for (const [what, caught] of seen.planted) if (!caught) say(`the canary's fault went unseen: ${what}`);
  return problems;
}
