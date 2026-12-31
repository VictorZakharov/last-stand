// Brother Hollis's rounds through the library (world/library.ts sets them going once he's seated): he reads at his
// table a while, then gets up and goes about the room. He browses: walks to a case, runs his eye along its shelves,
// takes a book out (its own book, which leaves the shelf: its instance hidden while it's in his hands), looks it over,
// opens it and reads a little standing, and puts it back in its gap, or now and then keeps it and lays it on the stack
// on his table. Or he restocks: takes the top book off that stack and shelves it in a gap. Then back to his table.
// (At table height: bent over to the floor's stacks, his habit's rigid pieces came apart at his waist.) From play: "have him walking around as well... an actual book from a shelf that actually leaves the shelf".
// He walks a path round the room's obstacles (a grid, `route`), waits if the hero stands in his way, and is a body the
// hero can't walk through. A hero coming near is glanced up at (his model's glance) and he carries on; only being
// talked to stops him, wherever he is, turned to the hero, and he takes up his task again after. The spot he's talked
// to at follows him. Each frame sets his model's `act` (what he's doing) and places his root.
import {
  Color, InstancedMesh, LitMaterial, Mat4, Material, Mesh, Node, Quat, Vec2, Vec3, type Texture,
} from '../engine/api/index.ts';
import type { Obstacle } from '../types';
import type { VillageObject } from '../data/village';
import { CHESS_WALK_PACE } from '../chess/villagers';
import { WALK, type HandAim, type Pinch, type Scholar, type ScholarAct } from '../entities/models/scholar';
import { tunable } from '../core/tuning';
import { clamp, lerp, mulberry, seedOfBeat, smooth } from '../util';
import { SCHOLAR_DOES } from '../data/houses/library';
import { placeLife } from '../net/placeLife';
import { heroesHere, overhead } from './heroesHere';
import { OPEN_SIZE, OPEN_UNDER, PALM_UNDER, newBookHand, openBookHands } from '../entities/models/bookHold';
import { SPINE_OUT } from './books';
import { foldBook, hingeHigh, openScale } from './openBook';
import { claimPlant, heroNear, leaveUneven, rightAlong, rowBeside, setOut, shelfClaims, shelfSlots, showSlot as showShelfSlot, standsOut, type ShelfSlot, type Shelving } from './shelfSlots';

/** The room as his rounds need it, every place in the room's frame (`g`'s). */
export interface RoundsRoom {
  g: Node;
  /** his table's group (his root's parent), and where his root is as he sits (its frame) */
  desk: Node;
  sat: Vec3;
  /** the room's half width and depth (m) */
  half: readonly [number, number];
  /** what stands in the room (an upper floor's things, `aloft`, are over his head: never in his way) */
  obstacles: Obstacle[];
  /** whether a body `keep` round (m) at (x, z) is into a part of the room walled off from him (the library's tower) */
  walled?(x: number, z: number, keep: number): boolean;
  /** which of them are the cases' fronts: he stands nearer them to take a book than his ways keep */
  cases: readonly Obstacle[];
  /** each spine's books on the shelves: its covers' instanced mesh, every book's pages' mesh and where this spine's begin
   *  in it, and each book's matrix and colour */
  shelves: Shelving[];
  /** the stack of books on his table, bottom first, in its frame (each book's box size in its `userData.size`) */
  stack: Mesh[];
  /** his chair (in his table's frame, tucked in at its place: he draws it out back along -z) */
  chair: Node;
  /** its circle among the obstacles, tucked in as they're given: it goes with the chair, and his own ways keep off all
   *  the chair takes drawn out */
  chairBody?: Obstacle;
  /** a book for his hands, one of the shelves' (its material's map and colour set to the book's), and an open one */
  held: Mesh;
  openHeld: Node;
  /** where he's talked to (data/houses.ts), moved with him while he's up */
  talk: VillageObject;
  /** his dusting cloth (shown in his hand while he dusts), a puff of dust let off at a place, and the room's globe (its
   *  ball, turned on its own tilted axis) */
  cloth: Node;
  puff(at: Vec3): void;
  globe: Node;
  /** the open book made the book he took, opened (its size: thick, tall, deep; its colour) */
  /** the open book set to the shelf's book `n` (its place among all the shelves' books) he took: its size, its cover's
   *  colour, and its pages (its chapter mark and lines, the same each time it's opened) */
  openAs(size: Vec3, colour: Color, n: number, spine?: Texture | null): void;
  /** where the room's ladder's foot stands: its footprint is among the obstacles (a harness's canary sends him there) */
  ladder: Vec3;
  /** Hollis's circlet, held out on his palms as he gives it (the hunt's hand-in, issue #929), shown
   *  only then; in the room's group (or the Marshal's Medallion, the war table's challenges' reward, as the room sets
   *  it while he gives that: world/houses/library.ts) */
  gift?: Node;
}

/** a book of the shelves' out of its place: its covers' mesh and instance, its pages' mesh and instance, and its place */
export interface ShelfBookOut { mesh: InstancedMesh; index: number; pages: InstancedMesh; page: number; matrix: Mat4 }

/** a harness's planted faults (`lab scholar --canary`): the book in his hands another than the one off the shelf, his
 *  spot under the ladder, the end of his rise cut as he sets off, the book he holds on its own path beside his hand
 *  (`ownPath`); and for a picture, the book by the ladder he may take (`byLadder`) */
export const roundsPlant = {
  /** a canary's: his chair left where it stands, tucked in, as he gets up and sits down */
  chairStays: false,
  otherBook: false, underLadder: false, cut: false, byLadder: false, ownPath: false,
  /** a harness's sweep: the book a browse takes (the spot's, at its lowest or highest, or `book` itself), and the browse
   *  cut short to the take, a look and the shelving (`opens`: and read for so long, s) */
  takeAt: null as { spot: number; high: boolean; book?: ShelfSlot } | null, quick: false, opens: 0,
  /** a canary's: a row squared with no book of it moved */
  idle: false,
  /** a canary's: he glances up at a hero come close whatever his hands do */
  looksUp: false,
  /** a film's: the way he turns from the case with his book (1 or -1), so Hollis and a hero reading turn alike side by
   *  side (`lab insights --film`); its random number still drawn, so the rest of his rounds are as they were */
  turnSide: null as 1 | -1 | null,
};

/** what he does when he gets up from his table */
export type Task = 'browse' | 'keep' | 'restock' | 'dust' | 'tidy' | 'globe';

/** Hollis at a beat of his day (he reads at his table, or gets up to do something): enough for another game to go on
 *  from it as this one does (net/placeLife.ts). Plain data. */
export interface HollisWhole {
  /** his day's seed, the beat's number, and what it begins: how long he reads (s), or what he gets up for */
  seed: number; n: number; reads?: number; does?: Task; alone?: boolean;
  /** where he is in his reading (s: `Scholar.loopAt`), and how fast the globe turns */
  loop: number; spin: number;
  /** what he's done with the library's books since it was built: each kept on his stack (its slot, how it lies turned),
   *  each of the stack's shelved (its slot) */
  books: ([slot: number, turned: number] | [slot: number])[];
  /** the books that stood out of line on their shelves and no longer do (their slots): the rows he's squared */
  squared: number[];
  /** how often he's gone to each spot at the cases */
  used: number[];
}

/** What the game that leads the library says as he goes: `go` his next wait over, `book` the one he picks (its slot, -1
 *  none), `room` whether there's room for him where a hero stood, or his patience is over (`comeTo`), and how he takes a
 *  hero in his way (`Walks`). */
type HollisCue = { go: number } | { book: number } | { room: boolean } | Walks;
/** he stops for him or goes on, takes this way round him (the room's frame), or has come as near as he can */
type Walks = { held: boolean } | { round: number[][] } | { here: number[] };

export interface Rounds {
  /** his day as every game of a party has it (net/placeLife.ts) */
  whole(): HollisWhole;
  take(whole: HollisWhole): void;
  cue(what: unknown): void;
  /** `dt` s of it with nothing drawn; and his pose at rest where they left him, before he's seen */
  live(dt: number, talking: boolean): void;
  settle(): void;
  /** Suspend the current errand and use the same rise, walk and chair beats at a second table. */
  takeChair(slide: Node, depth: number): { step(dt: number, returning: boolean, listener: Vec3 | null): boolean; restore(): void };
  /** a frame of his rounds: `heroAt` the local hero's place (world) or null; `talking` while he's talked to; `offer`
   *  while he holds his circlet out to the hero (as he's talked to) */
  update(dt: number, heroAt: Vec3 | null, talking: boolean, said: number, offer?: boolean, speaking?: boolean): void;
  /** how far his circlet is held out now (0 to 1: a harness reads it) */
  readonly offered: number;
  /** held at his table, reading (a harness's: `lab scholar`, `lab talk`) */
  hold: boolean;
  /** what he's doing now, in words (a harness reads it) */
  readonly doing: string;
  /** his body's circle among the room's obstacles */
  readonly body: Obstacle;
  /** the book in his hands now (or null), the books in their gaps, and a slot's book shown on its shelf (a harness's) */
  readonly carried: Node | null;
  readonly gaps: number;
  /** the shelf's book he has out now (taken, read, carried): its covers' mesh and instance, its pages' and where it
   *  stood; null once it's back or laid on his table (a harness's: the book in his hand the shelf's own) */
  readonly out: ShelfBookOut | null;
  /** a task begun now, whatever he's doing (a harness's) */
  begin(task: Task): void;
  /** `n` tasks drawn as he'd choose them on getting up, by randomness of `seed` (a harness's: his own is left as it was) */
  tasks(n: number, seed: number): Task[];
  /** whether his right hand's pinch has closed on the shut book he holds (from then till he lets go of it, the book is
   *  placed from his hand: a harness reads his pads on it) */
  readonly gripped: boolean;
  /** where he stands at the cases (the room's frame): each spot, whether a clear way from his table reaches it, and how
   *  often he's gone to it this visit (a harness's) */
  readonly spots: readonly SpotSeen[];
  /** the books he takes (on a shelf at a hand's height, with room before their case), and where he is (the room's
   *  frame: his place and the way he faces) */
  readonly slots: readonly ShelfSlot[];
  /** how many of them stand out of line, for him to square */
  readonly outOfLine: number;
  readonly at: { readonly p: Vec2; readonly yaw: number };
  /** where his last half step at a case brings him (the room's frame): a reader's game moves him there */
  readonly stepsTo: Vec2 | null;
  /** a reader's (`RoundsAs.reader`): the book in `slot` taken, read `reading` s and put back, Hollis's beats, from
   *  facing `yaw` (the room's frame); and the shut book kept in his hand, once his pose is made */
  readBook(slot: ShelfSlot, reading: number, yaw: number): void;
  /** a reader's read cut short (he puts the book back now), and his book put back and his hands let go at once */
  endRead(): void;
  stand(): void;
  held(): void;
}
/** a spot at the cases as a harness sees it: where he stands, the way he faces there, whether he can walk to it, how
 *  often he's gone to it */
export interface SpotSeen {
  readonly stand: Vec2; readonly out: Vec3; readonly reachable: boolean; readonly used: number;
  readonly slots: readonly ShelfSlot[];
}

/** the floor's grid his paths are found on (m a cell), and how far his body keeps from what's in the room (m) */
const CELL = 0.2;
const BODY = 0.3;
/** how far from a case he stands to take a book (m from its spine), the heights a book is taken from (m: from his
 *  chest to over his head; the row under, a metre up, pushed back in, was 0.76 m from his shoulder, past his reach, as
 *  he doesn't stoop), and where he holds one: ahead of him and its height (m) */
const SHELF = { stand: 0.5, low: 1.1, high: 1.6 };
const HOLD = { ahead: 0.3, high: 1.24, tilt: 0.55 };
/** A book on its way out of its case or in (m): how far it goes to be clear of the case's front (its fore-edge stands
 *  0.365 behind it, `shelfOfBooks` in world/books.ts), how high it's lifted over the lip along the shelf's edge, and the
 *  step he takes back with it, for the room to turn it in. Turned where it came out, it went 6 cm through the side of
 *  the case and the shelf's edge (#1799). */
const DRAW = { out: 0.385, over: 0.007, step: 0.22 };
/** past how deep a book he stands nearer the case as he draws it out, and by how much of what it's deeper (m): a whole
 *  step back, his hand stopped short of its spine and his thumb's tip was 5 mm in its board */
const DEEP = tunable('scholarDeep', { from: 0.2, nearer: 0.8 });
/** how far a hand is from a spine for its fingers to be clear of the case's front (m): it comes to a book and leaves one
 *  straight, through the case's open front (from its side, it went through the panel there) */
const HAND_CLEAR = 0.33;
/** how much of a book stands out before its case as his hands take its boards or leave them: a share of its depth, and
 *  at most so much (m). The case's side stands right beside its first book, and his fingers went into it; let go of with
 *  half of it out, a book stood on the shelf's edge by nothing, and a reviewer of the clips saw it float */
const HANDS_ROOM = tunable('scholarHandsRoom', { most: 0.06, share: 0.34 });
/** his left hand steadying a book that stands at the shelf: how far its fingertips are in from its spine and how far under
 *  its middle (a share of its height, and half of what it's `short` of that height: his other hand's fingers came
 *  among them on a book of 17 cm), how far its palm is off the board, how far its fingers slant up along it (rad), and
 *  how wide of the book it swings on its way there or back, how far from a book's foot and from the case it goes as it
 *  leaves one it bore there, how far down it drops off it first, how far off its side it's held as it comes (its fingers flat already: curled as they came, they went 2 cm into it), and how long
 *  his hand is from its wrist (m) */
const STEADY = { long: 0.178, in: 0.08, low: 0.06, short: 0.2, palm: 0.02, slant: 0.5, wide: 0.11, leaves: 0.06, drops: 0.05, comes: 0.04 };
/** his right hand at a shelf: how far it's turned to his left, as his forearm comes to it from his right (rad), and how
 *  far back from the shelf he stands to reach it (m: nearer, his arm was folded, his forearm rose at 60 degrees and his
 *  hand hung level off it, limp), and for a book standing higher than `high` (its middle, m), `up` further back for each
 *  metre over it (at one place for every shelf, his elbow was in the case under a high one, his forearm up through the
 *  board the book stands on) */
const REACH = { turned: 0.35, back: 0.11, high: 1.35, up: 0.3 };
/** his fingertips on a spine: how far they slant up to it, along his forearm (rad), and where they touch it, along his hand
 *  from his wrist and under it toward his palm (m: the hand's drawn skin, his fingers near straight) */
const TIPS = { slant: 0.5, along: 0.197, under: 0.033 };
/** his fingers hooked over a book's top: how curled they are (`act.grip`), how far his hand slants up to it (rad) and
 *  how much further while it's still close before him, how far behind the spine they lie on it (m), and where they touch it, along his hand from his wrist and under it (m) */
const HOOK = { grip: 0.5, slant: 0.45, raised: 0.5, back: 0.03, along: 0.167, under: 0.077 };
/** his pinch opened to come onto a book or leave it: how far before his palm his fingers are then (m), how far his thumb
 *  is swung off the near board at its root (rad), and how far out his hand swings between holding a book and pushing it
 *  (m) */
const OPENED = { board: 0.003, thumb: 0.45, swing: 0.04 };
/** a row of books squared: how far out before the case his hands come up first (m), how far along it to each side of him
 *  he squares it (his arms' reach, m), at most how many books, how long one takes him (s), how far before its spine his
 *  fingertips come to a book standing out (m), and how far the hand that steadies the row stays from the one that pushes
 *  and from his middle (m); and how far each hand is turned to his other side before him, less for each metre to its own
 *  side, and slanted up at a height (`at`, m), more for each metre over it (rad) */
const SQUARE = { clear: 0.26, wide: 0.34, most: 5, takes: 1.15, before: 0.03, apart: 0.17, side: 0.12,
  turned: { middle: 0.5, aside: 1.9, least: -0.15, most: 0.6 }, slant: { level: 0.4, rise: 1.1, at: 1.25, least: 0, most: 0.7 } };
/** how long a book he lets go of takes from where his hand had it to its own place (s) */
const LET_GO = 0.5;
/** turned from the case with his book: how far round (rad), where his book and his arms are then (m ahead of him and to
 *  each side), and how clear of what stands in the room they're to be (m) */
const ASIDE = { turned: 1.9, ahead: 0.35, arm: 0.3, clear: 0.05 };
/** the thickest book his hand goes round by its spine (m: his thumb stood 4 mm off a tome of 74 mm, 2.5 off one of 69) */
const HAND_SPANS = 0.066;
/** how far from a book he takes its case's sides are, at least (m, from its middle) */
const ROW_ON = 0.095;
/** how far through a book's way from his hands to a shelf it's at its height (a share: raised first and then taken there,
 *  his forearm stood upright under it and his hand was bent 51 degrees to its side) */
const RAISED = tunable('scholarRaised', { up: 1 });
/** how far up a book from its middle he pushes it home (a share of its height) */
const PUSH_AT = 0.2;
/** how far a book is tipped out by its top (rad), where there's room over it, and what's left over it (m) */
const TIP = { most: 0.32, spare: 0.004, fingers: { back: 0.035, over: 0.028 } };
/** how far back from upright the open book is held to read (rad from horizontal of its pages' facing: 55 degrees,
 *  the book 35 from upright) */
const READ_TILT = 0.96;
/** how far over a shut book in his hands he holds an open one to read (m), and Hollis's own over that: lower, his hands
 *  were folded 71 degrees up behind it from level forearms */
const READ_UP = 0.03, READ_HIGHER = 0.05;
/** and how much higher yet, and further out from his chest (m): nearer, his sleeves went 38 mm into its pages; and how far
 *  under it his left hand dips on its way behind it as it opens (m) */
const READS = tunable('scholarReads', { up: 0.03, out: 0.055, dip: 0.08 });
/** as he opens a book: how far his right hand slides out from its spine before it comes round to its cover (m: past a
 *  thumb's length), and how far back his left goes from under its foot before it rises behind it (m) */
const OPEN_SLIDE = 0.17, OPEN_BACK = 0.09;
/** The book swung open or shut about its spine by his right hand, laid on the cover that turns: how long it takes (a
 *  share of `BEAT.open`); how his hand lies on it shut, its fingers slanted to its fore-edge (rad from up the spine),
 *  their tips `over` that edge (short of it by 2 cm: by 8 mm, his little finger was 9 mm in it as it came round; or
 *  `across` the cover from its spine, on a book deeper than that: at the edge of one
 *  25 cm deep his arms crossed, and his little finger went 16 mm through it on the way round) and his wrist `low` under
 *  its middle (m); between which turns of the cover from open it
 *  goes over to how he holds the open book (rad); how far off the cover his palm and his fingers' pads are kept (m: laid
 *  on it, they went into it as it turned), and how long before the cover his hand goes (s: his arm follows its pose that
 *  far behind, and the cover came into it); how much further before him and how much higher he
 *  holds the book the while (m: the half that turns came down 29 mm into his left sleeve), one thicker than `thick`
 *  further by the rest of it (a tome's was 12 mm in his coat; from 5 cm thick, and 7 mm nearer, a tall, deep one of
 *  3.4 or 4.6 was 6 mm in it yet); and by where
 *  his hand comes round from its spine to its cover: how far out to his right and toward him (m). */
const SWING = tunable('scholarSwing', {
  takes: 1.6, slant: 0.7, over: -0.02, across: 0.205, low: 0.05, from: 0.7, to: 2.2, off: 0.034, pads: 0.01,
  leads: 0.035, ahead: 0.145, thick: 0.04, up: 0.08,
  bySide: 0.14, byNear: 0.16,
});
/** how long his left hand takes from under a book's foot to behind it, and his right from its spine to its cover (each
 *  of `BEAT.open`) */
const BEHIND = 1.1, TO_COVER = 1.3;
/** his chair: how far he draws it out from the table to sit or get up (m), and how long it takes him each way (s). Risen
 *  where he sat, tucked in, his lap and his sleeves came up through the table's top, from play: "when he sits, he
 *  overlaps the table lots, I think he needs to pull the chair, sit and then fix the chair position" */
const CHAIR_OUT = 0.32, CHAIR_MOVE = 0.9;
/** how much of a walk his feet step round with him as he turns his back to his chair (`act.walk`) */
const SITS_ROUND = 0.12;
/** how long his hand takes from his chair's rail to his side (s) */
const RAIL_LEFT = 0.7;
/** how long his hands take from his book to his chair's seat and back as he sits (s): over the table's edge and down,
 *  as his pose sat isn't followed, and how long after his right his left goes (`next`, a share of it): both at once, his
 *  body still, they looked no part of him to a reviewer */
const SEAT_REACH = tunable('scholarSeatReach', { takes: 1.8, next: 0.2 });
/** how far through his sitting down his first hand goes from his thigh to his chair's seat (a share of it: `down`), and
 *  through his rise back from it (`up`), how long each takes (`over`), and how long after the first the other goes
 *  (`next`): one at a time, the other bearing him. Both at once, he hung over the chair with neither on anything. */
const SEAT_HANDS = tunable('scholarSeatHands', { down: 0.5, up: 0.08, over: 0.18, next: 0.2 });
/** how high over his chair's seat each wrist is with its palm on it (m) */
const SEAT_WRIST = 0.045;
/** how far down he is (`act.sit`) as his standing pose alone has his hands on his thighs, whole on them there
 *  (`ON_THIGHS.until` in scholar.ts) */
const THIGHS_LEFT = 0.4;
/** his chair's seat's sides and its back's rail, where his hands hold it (its frame, m) */
const CHAIR_AT = { seatX: 0.25, seatY: 0.455, seatZ: -0.04, railX: 0.2, railY: 1.23, railZ: -0.25 };
/** how a book lies on his table's stack: how far round from its spine straight to him, and by how much one lies
 *  differently from the next (rad). Turned the other way, his left arm crosses over his right to get under it: 0.7 cm
 *  more for every 0.1, 3.4 cm at -0.2. */
const LAID = tunable('scholarLaid', { turned: 0.22, by: 0.32 });
/** how far he leans over to lay a book on his table's stack (as his bend to a low aim, `scholar.ts` `act.lean`) */
const LAY_LEAN = 0.38;
/** the open book's turn in the shut one's frame as it opens: its pages (+y) toward him, the shut one's front (-x), its
 *  lines (+x) to his right along the shut one's spine (+z), its pages' tops (-z) up the shut one (+y), as `readPose`
 *  holds it */
const OPEN_FROM_SHUT = new Quat().setFromRotationMatrix(new Mat4().makeBasis(
  new Vec3(0, 0, 1), new Vec3(-1, 0, 0), new Vec3(0, -1, 0)));
/** a pinch of a shut book's end: how far his base knuckles come onto its board (m), how far off it his palm is (m: half
 *  its thickness), and how far up the book from its middle (a share of its height); where his knuckles are from his
 *  hand's aim (m along his fingers: an aim places his wrist); how far his fingers slant up along the board (rad), and how
 *  far to the upper side of his palm his thumb is (m: it meets the slanted end further along his hand). `top`: how far under a
 *  small book's top his knuckles stay (m: nearer, his forefinger was up past it, 16 mm off the book) */
const PINCH = tunable('scholarPinch', { on: 0.036, palm: 0.015, up: 0.05, top: 0.105, slant: 0.62, thumb: 0.02, over: 0.002 });
/** a book from the shelf to his hands: how far on its way it starts to turn to him; and his left hand between its side and
 *  under its foot: how far under the book it goes round its corner (m), and how much of its way from the foot it has gone
 *  before it turns to lie on the side (turned as it set off, a fingertip came 23 mm up through the book's corner); by when
 *  it's out beside the book, and when it starts to rise along it (both at once, it came up through the book's lower
 *  corner) */
const ROUND = tunable('scholarRound', { turns: 0.3, low: 0.03, turned: 0.3, out: 0.55, up: 0.45 });
/** how long each move at a shelf takes him (s): his hand up to a book's top, the book tipped out, brought before him, and
 *  taken back to its gap; his left hand from its side down to his own; and how long he holds a book there before he lets it
 *  go (`has`). Each reach is eased by his arm alone
 *  (`reachL`, `reachR`: scholar.ts): eased here as well and hurried, his left arm dropped to his side at 2.3 m/s */
const AT_SHELF = tunable('scholarAtShelf', { reach: 1.8, tip: 1.6, lift: 1.5, put: 1.7, leaves: 1.5, under: 1, has: 0.25 });
/** his left hand under a book he holds: its wrist this share of the book's depth from its middle toward its fore-edge,
 *  how far its fingers slant from along it to away from him (rad), how far from its wrist its palm bears (m), and how far
 *  ahead of the book as it goes it's led (s: at 0.035 its fingers were 9 mm up in the foot of a thin book that rose to a
 *  shelf) */
const UNDER = tunable('scholarUnder', { from: 0.9, slant: 0.5, palm: 0.14, leads: 0.025 });
/** a book looked over: turned on his left palm by his right wrist, about its own upright, this far each way at most
 *  (rad: a forearm turns about 80 degrees each way, less with a book in its hand; its spine from him, his right hand
 *  folds round it), and less for one deeper than `deep` (m: its corner came round into his watch chain); `off`: how much
 *  further before him he holds it as its spine comes round to him (m: it went 29 mm into his coat) */
const LOOK_TURN = tunable('scholarLookTurn', { out: 0.25, in: 0.5, deep: 0.2, off: 0.045 });
/** how near its aim his wrist must be (m), and for how many frames, for his pinch to have closed on a book, and how
 *  long the book then takes to settle to where it lies in his hand on its aim (s): held as it was caught, his thumb stood
 *  2.3 mm off it. Caught only once his wrist was within 3 mm, it had slid 34 cm off its shelf by itself */
const IN_HAND = tunable('scholarInHand', { near: 0.008, settle: 3, draws: 0.25 });
const KNUCKLES = { out: 0.095 };
export const GRIP_SHUT = 0.1;
/** a hand about a book it doesn't hold yet, or has let go of */
const GRIP_OPEN = GRIP_SHUT * 0.99;
/** His left hand under a book on its way to the stack: how far down it starts from under its foot and is under its board
 *  (of the way), how far its wrist is back from the board's middle and how far below it (m: his fingers slope up to it, or
 *  his sleeve was 9 mm in the board), how much lower it goes on its way round there from the foot (m), how far his
 *  fingers go ahead for each part to his right, how far his palm is tipped to the board as it turns (a share), from what slope of the book's sides it's under their edge (their dot with his
 *  palm's way), and how far over the straight way between his chest and the stack the book is carried at its highest (m) */
const BEAR = tunable('scholarBear', { from: 0.05, on: 0.28, back: 0.175, low: 0.05, round: 0.006, ahead: 0.8, tips: 0.45, edge: 0.35, over: 0.09 });
/** His left fingers in under the spine's side of a book that stands on its fore-edge on the stack, his palm outside it
 *  toward him: how far to his left of its middle (a share of its height), how far in they are (m), how far they point to
 *  his right (a slope), from when to when on its way down they go there from under its middle (of the way), and how far
 *  back they're drawn out (m). Drawn out halfway down, or gone from under its middle as it turned level, the book hung in
 *  the air from his right hand's flat palm, found by reviewers of the clips */
const EDGE = tunable('scholarEdge', { aside: 0.45, in: 0.03, right: 0.3, from: 0.6, to: 0.84, out: 0.14, hand: 0.19 });
/** A book put down on the stack: its fore-edge first, his thumb under its spine's side yet, which stands so far up (m: a
 *  thumb's thickness and some), tipped so from how far on its way (of it); then his thumb out along the spine as that comes
 *  down, for how long (s), and by when in that his thumb is out and, before it, his left fingers (`thumb`, `drawn`:
 *  shares of it). Both hands drawn out first, it stood on its edge for 0.75 s with nothing under its spine (another
 *  reviewer's); his thumb out only as it's down, its knuckle was 12 mm in the book below. `still`: how far off level it
 *  may be and his left hand be under its middle yet (a slope). Taken up the same backwards, but for his thumb, under it
 *  by `under` from its end: a hand trails its hold by a few frames, and with one timing for both his thumb's tip was
 *  5 mm in the thinnest book one way or the other. Brought round to the spine
 *  on the way instead, his thumb held nothing for a second, and the book hung from his fingers' undersides, found by a
 *  reviewer of the clips. */
const RESTS = tunable('scholarRests', { rise: 0.05, from: 0.45, takes: 0.9, thumb: 0.4, under: 0.8, drawn: 0.35, still: 0.15 });
/** how long his left hand takes between his side and a book's under side on the stack (s) */
const LEFT_WAY = 1.0;
/** a book carried before his chest: how high its middle is and how far ahead of his its near board is there (m), how far
 *  its top is tipped from him, and how far it's turned, its spine nearer him (rad) */
const CARRY = tunable('scholarCarry', { high: 1.18, ahead: 0.265, tilt: 0.4, turned: 0.37 });
/** Something close before him as he carries a book: from how near, and by when, he turns the book squarer to him (m from
 *  him to it), how far to each side of him it counts (m), how far the book's turned yet (rad: square, his right hand was
 *  folded 67 degrees) and how fast he turns it so (a share a second). Turned as he holds it elsewhere, coming to a side
 *  case past the end of the back wall's he took its far corner 9 mm into that one. */
const CLOSE_BY = { from: 0.75, to: 0.5, wide: 0.2, turned: 0.15, eases: 5 };
/** a book pushed home on its shelf: how long it takes (of `BEAT.push`), and how far ahead of it his fingertips are led as
 *  it sets off (s: it slid in 1 to 2 cm ahead of them, found by a reviewer of the clips) */
const PUSH = tunable('scholarPush', { takes: 1.6, leads: 0.015 });
/** how far off its spine his right hand comes to a book on the stack from (m) */
const ONTO = 0.09;
/** by when on its way down to the stack a book lies flat (of the way) */
const FLAT_BY = 0.5;
/** his hand off a book he has laid down: how long it takes (s), by when (of that) his fingers are open and past it, and how
 *  far back off its spine it's drawn before it's let down (m: 12 cm, a fingertip came down through its board) */
const LETS = tunable('scholarLets', { takes: 1.9, opens: 0.15, past: 0.8, by: 0.18 });
/** how far back off the open book's board his hands are tipped (a slope: its fingers' rest curl rises about this much
 *  over their length) */
const FINGERS_BACK = 0.12;
/** the beats his eyes stay on a book in: he glances up at no hero while he takes one, opens it or puts it away. Glancing
 *  up as he let a book down on the stack, he laid it there looking away from it */
const MINDS = /^(turning the globe|taking a book|opening|closing|putting a book back|laying|picking|shelving|squaring)/;
/** how long he reads at his table between rounds (s), and how long each beat of a round takes (s) */
const READ = { least: 10, most: 12, first: 10 };
const BEAT = { settle: 0.45, release: 1.4, rise: 2.8, reach: 1.0, tip: 0.5, grasp: 0.8, pull: 0.9, lift: 1.2, inspect: 2.6, scan: [2.5, 4.5], read: [6, 12], open: 0.8, put: 1.3, push: 0.9, cradle: 1.0 };
/** how long a hand's aim takes to go over to a new one that jumped from the last (s): from holding a book before him to
 *  holding it to his chest, the hand turned 21 degrees in a frame */
const AIM_BLEND = 0.35;
/** how far a hand's aim may move in a frame, and turn (m, rad), before it's taken as a jump to blend over */
const AIM_JUMP = { at: 0.03, turn: 0.25 };
/** how he turns: how fast at most (rad/s), and the least a turn takes (s): each turn eased in and out; and as he walks,
 *  how much faster for each radian he's off his way (at 2, the foot he stood on slid 8 cm round as he came to his
 *  chair) and the most he turns at then (rad/s: with none, he spun round from his table at 280 degrees a second), and
 *  how quickly he slows for it (1/s) */
const TURN = tunable('scholarTurn', { rate: 1.9, least: 0.35, onWay: 1.8, most: 2.2, slows: 3 });
/** one motion each way: how far through his rise he sets off on his way, the rest of it as he takes his first steps and
 *  turns to it, and how far through his sitting down he's turned his back to his chair (from play: "it snaps ... there
 *  are two separate ones instead": risen whole, he stood still and only then turned; turned whole, he only then sat) */
const RISE = { setOff: 0.7, turned: 0.45 };
/** how quickly his turning walking eases to the turn he wants (1/s): turned at once at each corner of his way, and
 *  moved straight along it, his body and his heading jumped there a frame */
const STEER = 9;
/** how far short of a corner of his way he takes the next leg (m: he walks round it), and how far from its end he
 *  slows from his pace, to how much of it (walked to the end at a third of it, he stopped dead) */
const CORNER = 0.2, SLOWS = { from: 0.6, least: 0.08 };
/** his dusting (a case's spines wiped a row at a time: each row's height (m over the floor, within his reach: a row
 *  over his head left his cloth in the air), from where to where along it (m, his right +: his right hand wipes it, and
 *  across to his left it fell short), the strokes a row and how long each takes (s), and how much closer to the case
 *  than for a book he stands (m)), and the globe set turning (rad/s, and how fast it slows: 1/s) */
const DUST = { rows: [1.45, 1.18, 0.92], along: [-0.1, 0.34], strokes: 2, stroke: 1.7, closer: 0.17 };
const SPIN = { speed: 2.4, slows: 0.35 };
/** his palm on the globe: the globe's own round and how far off it his hand's middle is (m), how far over its middle (m:
 *  at 8 cm his palm was on its side and his wrist folded right back, found by a reviewer of the clips),
 *  from where to where round it he sweeps (rad, from the side he stands at, his left +, short of its brass ring on his
 *  right: begun further to his left, his arm was folded, its elbow out to his side), how far his palm is along his hand
 *  from his wrist (m), how long the sweep takes him (s: quicker, his hand, a moment behind its aim, cut through the
 *  ball), and how much further off it his hand comes to it from and leaves it by (m: straight from his side, his
 *  fingers, ahead of him still, went through the ring and the ball), and how much further round it goes as it leaves (of
 *  the sweep) */
const ON_GLOBE = tunable('scholarGlobe', {
  round: 0.28, off: 0.045, over: 0.13, from: 0.15, to: -0.45, palm: 0.09, sweeps: 0.7, clear: 0.12, on: 0.25,
});
/** the most he waits at his table for his loop to come to rest before he gets up (s: a beat lasts 8 at most) */
const CALM_MOST = 12;
/** where he looks as he walks: ahead along his way (m), and down to (m over the floor) */
const LOOK_AHEAD = { far: 2.6, high: 1.25 };
/** where his dusting cloth is in his right hand (its frame: his fingers down -y, his palm facing -z) */
const CLOTH_IN_HAND = new Vec3(0, -0.07, -0.022);
/** his circlet held out to the hero (the hunt's hand-in) on both palms: his hands this far ahead of his shoulders'
 *  middle and up from it (m: held up to show it, a little over his shoulders' height: at his chest's it was under the
 *  talk's card from the player's eyes, which looks down on him sat at his table), each this
 *  far to its side of the middle (under the circlet's sides), how long his arms take to go out (s), how far out it
 *  shows on his hands (a share), and how far his straight fingers close (hardly: open hands) */
const OFFER = { ahead: 0.42, up: 0.06, apart: 0.065, reach: 0.6, shows: 0.4, grip: 0.15 };
/** where the circlet's foot rests on each palm as he holds it out (a hand joint's frame: his fingers down -y, his palm
 *  facing -z, up): on the middle of his open palms, side by side under its sides, its emerald and brow point toward
 *  the hero. Hung from his fingers it read as a thin ring round his wrist from the player's view, his hand pointed at
 *  the camera (from play: "can't even see it properly", "He should hold it in his palm, and make sure the front is
 *  visible"); on one palm, 18 cm across on a hand as long, its back lay over his wrist and sleeve. */
const GIFT_ON_PALM = new Vec3(0, -0.08, -0.026);
/** how near the hero may stand to the way ahead of him (m) before he waits for him, how long he waits before he goes
 *  round him (s), how wide a berth he gives him then (m), and how near the end of his way he settles for, when the hero
 *  stands on it (m) */
const IN_THE_WAY = 0.55;
const WAIT_MOST = 2;
const BERTH = 0.55;
const NEAR_ENOUGH = 0.7;
/** how far off a hero is by his way (m), and how often he's looked for (s) */
const WAY = { near: 2.2, every: 0.1 };
/** how long past its own reckoning a game goes on waiting for the lead's word (s) */
const GATE_LATE = 2.5;
/** the pace he's stopped from at (m/s) */
const STOPPED = 0.08;
/** how far short of where he takes or puts a book he may end and still step to it as he reaches (m), and how long he waits
 *  there for a hero to make room before he'd rather another place (s) */
const SHORT_MOST = 0.3;
const PATIENCE = 8;
/** the most books his table's stack holds, the fewest it keeps, and where he may stand to reach it (his table's frame:
 *  beyond its end on his right, by the stack, or round its corner) */
const STACK = { most: 8, fewest: 1, stands: [new Vec3(1.02, 0, 0.72), new Vec3(0.95, 0, 1.08), new Vec3(1.08, 0, 0.42), new Vec3(0.6, 0, 1.15)] };

/** A book on a shelf he can take: its spine's mesh and instance, where it stands, how it's turned, its size, the way
 *  its spine faces (out of the case) and where he stands for it. */
type Slot = ShelfSlot;
/** a stretch of a case's front he stands at: its first book's stand, the way out of the case, its books, whether a clear
 *  way from his table reaches it, how often he's gone to it */
interface Spot { stand: Vec2; out: Vec3; slots: Slot[]; reachable: boolean; used: number }
/** how wide a spot is along its case (m: a step either way reaches its books), and how near facing its books are (the
 *  cosine of the angle between their ways out: a corner's two cases are two spots) */
const SPOT = { wide: 0.7, facing: 0.9 };
/** how near a case's front he stands at it (m past its circle: his body's front, a forearm off its shelves), and how far
 *  off the walls (m): kept a body's width off the cases as his ways are, he stood at 4 stretches of the room's 33 */
export const AT_CASE = { near: 0.25, walls: 0.3 };

/** a hand's aim as a turn: its fingers +y, its palm +z (made square to the fingers), and back */
function aimTurn(fingers: Vec3, palm: Vec3): Quat {
  const y = fingers.clone().normalize(), z = palm.clone().addScaledVector(y, -palm.dot(y)).normalize(), x = new Vec3().crossVectors(y, z);
  return new Quat().setFromRotationMatrix(new Mat4().makeBasis(x, y, z));
}
/** `t` of the way from aim `a` to aim `b`: its place mixed, its turn turned round the shortest way (mixed as two
 *  directions, a palm turned far round swung through their middle, and the hand spun 33 degrees in a frame) */
export function mixAim(a: HandAim, b: HandAim, t: number): HandAim {
  const q = aimTurn(a.fingers, a.palm).slerp(aimTurn(b.fingers, b.palm), t);
  return { at: a.at.clone().lerp(b.at, t), fingers: new Vec3(0, 1, 0).applyQuaternion(q), palm: new Vec3(0, 0, 1).applyQuaternion(q) };
}

/** what his rounds drive: Hollis's model, or a hero's stand-in in the library's study (`as.reader`) */
export type RoundsActor = Pick<Scholar, 'act' | 'root' | 'update' | 'calm'> & Partial<Pick<Scholar, 'loopAt'>>;
/** A hero reading in the library's study, on Hollis's own beats (from Kenneth's play: "I want EXACT animation from
 *  Hollis, not similar"): how tall he is against Hollis (his holds' heights are Hollis's times it) and his hand's
 *  length (m: `bookHold.ts`). His rounds have no day at a table, no body of their own among the room's obstacles and
 *  no talk; `readBook` runs a book's beats (the turn to its case, the look along it, the take, the turn to the room,
 *  the look over and the read, the turn back and the put-back) and `held` keeps the book in his hand once his pose
 *  is made. `read` moves the open book further out and up as he reads it than Hollis holds his (m, out from him and
 *  up), so his neck bends less (from Kenneth's play: he looked down too far while reading). */
export interface RoundsAs {
  reader?: { tall: number; hand: number; handR(): Node; read?: { out: number; up: number } };
}

export function scholarRounds(s: RoundsActor, room: RoundsRoom, as: RoundsAs = {}): Rounds {
  /** how tall he is against Hollis: his holds' heights are Hollis's times it (Hollis's own 1) */
  const tall = as.reader?.tall ?? 1;
  /** how much further out and up than Hollis's the open book is held to read (m: none for Hollis himself) */
  const readOff = as.reader?.read ?? { get out() { return READS.out; }, get up() { return READ_HIGHER + READS.up; } };
  const { g, desk, act } = { ...room, act: s.act };
  // (each visit its own: seeded the same every visit, he went to the same cases in the same order, from play: "add more
  // spots for him to stand/pick books, not just two". A harness's runs fix the page's randomness, so its are the same)
  // (and each beat of his day its own, from the day's: every game of a party draws the same for it, `begin`)
  let seed = (Math.random() * 0x7fffffff) | 0, beats = 0;
  let rng = mulberry(seed);
  /** whether his day is the library's own, one with his partners' (a hero's reading in the study is that hero's) */
  const his = !as.reader;
  /** a wait of his day (`gate`), and a book he picks, as the lead says them */
  let waits = 0, gone = 0;
  const picks: number[] = [], rooms: boolean[] = [];
  /** the hero by his way (the room's frame), as the lead has him, and when he's looked for next (the library's time) */
  let byWay: Vec2 | null = null, lookedAt = -Infinity;
  /** whether a hero stands in his way now, the way he takes round him, and where he stopped short of the end of his way,
   *  as near as he could come to it: the lead's to say */
  let held = false, short: Vec2 | null = null, detour: Vec2[] | null = null;
  const cm = (v: number) => Math.round(v * 100) / 100;
  /** come to a place in his beat every game comes to (`PlaceLife.pass`) */
  const pass = () => { if (his) placeLife.pass('hollis'); };
  desk.updateMatrix();
  const deskInv = desk.matrix.clone().invert(), deskYaw = desk.rotation.y;
  const seat = room.sat.clone().applyMatrix4(desk.matrix);
  let chairFrame = desk, movingChair = room.chair, sitAt = room.sat;
  // Both window chairs are approached from the aisle, even when the hero took the usual black chair.
  const aisle = () => chairFrame !== desk && Math.sin(chairFrame.rotation.y) < 0 ? -1 : 1;
  /** beside his chair `out` m out from the table, where he stands to draw it out and push it in, stepping back and on
   *  with it as it goes (stood still, the rail went out of his reach as it went, his hand 9 cm off it) */
  const beside = (out: number) => {
    const at = new Vec3(0.6 * aisle(), 0, sitAt.z - 0.08 - out * 0.75).applyMatrix4(chairFrame.matrix);
    return new Vec2(at.x, at.z);
  };
  // (where he steps out to as he gets up: beside it drawn out)
  const exit3 = beside(CHAIR_OUT), exit = new Vec3(exit3.x, 0, exit3.y);
  /** where he sits with his chair `out` m out from the table (the room's frame) */
  const seatOut = (out: number) => {
    const at = sitAt.clone().add(new Vec3(0, 0, -out)).applyMatrix4(chairFrame.matrix);
    return new Vec2(at.x, at.z);
  };
  /** his chair set `out` m out from the table */
  const chairTo = (out: number) => { movingChair.position.z = -out; };
  /** a place on his chair (its frame) where it is now, in the world */
  const onChair = (x: number, y: number, z: number) => {
    movingChair.updateWorldMatrix(true, false);
    return movingChair.localToWorld(new Vec3(x, y, z));
  };
  /** his hands on his chair's seat at its sides as he sits on it, palms on its edges, fingers down over them, each on
   *  its own thigh instead by its `lap` */
  const seatHands = (k: number, lapL = 0, lapR = 0) => {
    // (its aims as the world has them: the chair's own frame's ways)
    const inWorld = (x: number, y: number, z: number) =>
      new Vec3(x, y, z).transformDirection(movingChair.matrixWorld).normalize();
    const hand = (sd: number, lap: number) => ({
      at: onChair(sd * (CHAIR_AT.seatX + 0.02), CHAIR_AT.seatY + SEAT_WRIST, CHAIR_AT.seatZ + 0.06),
      palm: inWorld(-0.3 * sd, -1, 0), fingers: inWorld(0.25 * sd, -0.3, 1), lap,
    });
    act.handL = hand(1, lapL);
    act.handR = hand(-1, lapR);
    act.reachL = act.reachR = k;
    act.grip = 0.6 * (1 - Math.max(lapL, lapR));
  };
  /** his hands from his book to his chair's seat, `k` of the way, one a little after the other (each eased by his pose) */
  const seatReach = (k: number) => {
    seatHands(1);
    act.reachR = clamp(k / (1 - SEAT_REACH.next), 0, 1);
    act.reachL = clamp((k - SEAT_REACH.next) / (1 - SEAT_REACH.next), 0, 1);
  };
  /** his hands between his chair's seat and his thighs, one at a time, `k` through his rise (`up`) or his sitting
   *  down */
  const pushingUp = (k: number, up: boolean) => {
    const gone = (after: number) => clamp((k - (up ? SEAT_HANDS.up : SEAT_HANDS.down) - after) / SEAT_HANDS.over, 0, 1);
    const [first, next] = [gone(0), gone(SEAT_HANDS.next)];
    if (up) seatHands(1, first, next);
    else seatHands(1, 1 - next, 1 - first);
  };
  /** his right hand on his chair's back's rail, at its end nearer him, as he stands beside it */
  const railHand = (k: number) => {
    const inWorld = (d: Vec3) => d.transformDirection(movingChair.matrixWorld);
    const side = aisle();
    const aim = { at: onChair(side * CHAIR_AT.railX, chairFrame === desk ? CHAIR_AT.railY : 1.14, CHAIR_AT.railZ),
      palm: inWorld(new Vec3(0, -1, 0)), fingers: inWorld(new Vec3(-side, 0, 0.2)).normalize() };
    act.handR = side > 0 ? aim : null;
    act.handL = side < 0 ? aim : null;
    act.reachR = side > 0 ? k : 0; act.reachL = side < 0 ? k : 0;
    act.grip = 0.7;
  };
  // (on the floor he walks alone: with no floor of its own it stopped a hero on the gallery over him at a wall he
  // couldn't see, from Kenneth, #1794)
  const body: Obstacle = { x: seat.x, z: seat.z, r: 0, h: 1.8, moves: true, aloft: false };
  // (a reader's body is the hero's own, kept off the room by his game)
  if (!as.reader) room.obstacles.push(body);
  const talkAt: [number, number] = [room.talk.at[0], room.talk.at[1]], talkStand: [number, number] = [room.talk.stand[0], room.talk.stand[1]];

  /** his chair's circle where it's tucked in, the way it's drawn out, and all it takes between the two */
  const tucked = room.chairBody && { ...room.chairBody };
  const outward = new Vec3(0, 0, -1).transformDirection(desk.matrix);
  const swept = tucked && { ...tucked, x: tucked.x + (outward.x * CHAIR_OUT) / 2, z: tucked.z + (outward.z * CHAIR_OUT) / 2,
    r: tucked.r + CHAIR_OUT / 2 };
  const kept = (o: Obstacle): Obstacle => (o === room.chairBody ? swept! : o);

  // --- the floor's grid: each cell free of the walls and of what stands in the room, as far as his body keeps ---
  const [hx, hz] = room.half, nx = Math.floor((hx * 2) / CELL), nz = Math.floor((hz * 2) / CELL);
  const free = new Uint8Array(nx * nz);
  const cellOf = (x: number, z: number): [number, number] => [Math.floor((x + hx) / CELL), Math.floor((z + hz) / CELL)];
  const centre = (i: number, k: number) => new Vec2(-hx + (i + 0.5) * CELL, -hz + (k + 0.5) * CELL);
  const inHisWay = room.obstacles.filter((o) => o !== body && !o.aloft).map(kept);
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    const c = centre(i, k);
    let ok = Math.abs(c.x) < hx - 0.4 && Math.abs(c.y) < hz - 0.4 && !room.walled?.(c.x, c.y, BODY);
    for (const o of inHisWay) if (ok && Math.hypot(c.x - o.x, c.y - o.z) < o.r + BODY) ok = false;
    free[k * nx + i] = ok ? 1 : 0;
  }
  const isFree = (x: number, z: number) => {
    const [i, k] = cellOf(x, z);
    return i >= 0 && k >= 0 && i < nx && k < nz && free[k * nx + i] === 1;
  };
  const clear = (a: Vec2, b: Vec2) => {
    const n = Math.ceil(a.distanceTo(b) / 0.08);
    for (let t = 1; t < n; t++) if (!isFree(lerp(a.x, b.x, t / n), lerp(a.y, b.y, t / n))) return false;
    return true;
  };
  /** the free cell nearest (x, z) */
  const nearestFree = (p: Vec2): Vec2 => {
    if (isFree(p.x, p.y)) return p.clone();
    let best = p.clone(), bestD = Infinity;
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
      if (!free[k * nx + i]) continue;
      const c = centre(i, k), d = c.distanceTo(p);
      if (d < bestD) { bestD = d; best = c; }
    }
    return best;
  };
  /** A path from `a` to `b` over the free cells (A*, eight ways), pulled straight where he can see along it; `round`,
   *  a place (the hero's) kept `BERTH` clear of as well. */
  function route(a: Vec2, b: Vec2, round?: Vec2): Vec2[] {
    const blocked: number[] = [];
    if (round) {
      for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
        if (free[k * nx + i] && centre(i, k).distanceTo(round) < BERTH + BODY) { free[k * nx + i] = 0; blocked.push(k * nx + i); }
      }
    }
    try { return routeOver(a, b); } finally { for (const c of blocked) free[c] = 1; }
  }
  /** whether a path found reaches its end over the free cells (`routeOver` gives the end alone where none does) */
  const found = (path: Vec2[], a: Vec2) => path.length > 1 || clear(nearestFree(a), path[0]);
  /** Whether each place can be walked to from `a`, as `found(route(a, b), a)` says, by one fill of the free cells
   *  from `a` (eight ways, no corner cut between two blocked cells, as `routeOver` steps): an A* to each of the
   *  library's shelf spots in turn was 23 ms of the frame he was seated in, near the door as he came to it (from
   *  play: "fps drop below 100 as user is approaching every building"; `lab walkup --houses library`). */
  function reachFrom(a: Vec2): (b: Vec2) => boolean {
    const s0 = nearestFree(a);
    const [si, sk] = cellOf(s0.x, s0.y);
    const start = sk * nx + si;
    const reached = new Uint8Array(nx * nz);
    reached[start] = 1;
    const queue = [start];
    for (let q = 0; q < queue.length; q++) {
      const c = queue[q], ci = c % nx, ck = Math.floor(c / nx);
      for (let dk = -1; dk <= 1; dk++) for (let di = -1; di <= 1; di++) {
        if (!di && !dk) continue;
        const i = ci + di, k = ck + dk;
        if (i < 0 || k < 0 || i >= nx || k >= nz || !free[k * nx + i]) continue;
        if (di && dk && (!free[ck * nx + i] || !free[k * nx + ci])) continue;
        const n = k * nx + i;
        if (reached[n]) continue;
        reached[n] = 1;
        queue.push(n);
      }
    }
    return (b: Vec2) => {
      const s1 = nearestFree(b);
      const [ti, tk] = cellOf(s1.x, s1.y);
      const goal = tk * nx + ti;
      return (goal !== start && reached[goal] === 1) || clear(s0, b);
    };
  }
  function routeOver(a: Vec2, b: Vec2): Vec2[] {
    const s0 = nearestFree(a), s1 = nearestFree(b);
    const [si, sk] = cellOf(s0.x, s0.y), [ti, tk] = cellOf(s1.x, s1.y);
    const start = sk * nx + si, goal = tk * nx + ti;
    const cost = new Float32Array(nx * nz).fill(Infinity), from = new Int32Array(nx * nz).fill(-1), done = new Uint8Array(nx * nz);
    cost[start] = 0;
    const open = [start];
    const h = (c: number) => Math.hypot((c % nx) - ti, Math.floor(c / nx) - tk);
    while (open.length) {
      let bi = 0;
      for (let q = 1; q < open.length; q++) if (cost[open[q]] + h(open[q]) < cost[open[bi]] + h(open[bi])) bi = q;
      const c = open.splice(bi, 1)[0];
      if (c === goal) break;
      if (done[c]) continue;
      done[c] = 1;
      const ci = c % nx, ck = Math.floor(c / nx);
      for (let dk = -1; dk <= 1; dk++) for (let di = -1; di <= 1; di++) {
        if (!di && !dk) continue;
        const i = ci + di, k = ck + dk;
        if (i < 0 || k < 0 || i >= nx || k >= nz || !free[k * nx + i]) continue;
        // (no corner cut between two blocked cells)
        if (di && dk && (!free[ck * nx + i] || !free[k * nx + ci])) continue;
        const n = k * nx + i, d = cost[c] + (di && dk ? Math.SQRT2 : 1);
        if (d < cost[n]) { cost[n] = d; from[n] = c; open.push(n); }
      }
    }
    if (from[goal] < 0 && goal !== start) return [b.clone()];
    const cells: Vec2[] = [];
    for (let c = goal; c !== start && c >= 0; c = from[c]) cells.push(centre(c % nx, Math.floor(c / nx)));
    cells.reverse();
    cells.push(b.clone());
    // (pulled straight: each point the furthest on he can walk to in a line)
    const path: Vec2[] = [];
    let at = a.clone();
    for (let q = 0; q < cells.length;) {
      let far = q;
      for (let r = cells.length - 1; r > q; r--) if (clear(at, cells[r])) { far = r; break; }
      path.push(cells[far]);
      at = cells[far];
      q = far + 1;
    }
    return path;
  }

  /** whether he can stand at `p` to take a book: off the walls, near the cases' fronts, and a body's width off all else
   *  (the ladder, the tables and chairs, the globe, the hearth) */
  const standFree = (p: Vec2) => Math.abs(p.x) < hx - AT_CASE.walls && Math.abs(p.y) < hz - AT_CASE.walls
    && !room.walled?.(p.x, p.y, AT_CASE.walls)
    && room.obstacles.every((o) => o === body || o.aloft
      || Math.hypot(p.x - kept(o).x, p.y - kept(o).z) >= kept(o).r + (room.cases.includes(o) ? AT_CASE.near : BODY));
  // --- the books he can take: standing on a shelf at a hand's height, with room before their case ---
  /** where he stands with a book out of its case: a step back from where he takes it */
  const stoodBack = (slot: Slot, back = DRAW.step) => slot.stand.clone().add(new Vec2(slot.out.x, slot.out.z).multiplyScalar(back));
  /** where he stands as he draws it out: nearer with a deep one */
  const drawnFrom = (slot: Slot) => stoodBack(slot, DRAW.step - Math.max(0, slot.size.z - DEEP.from) * DEEP.nearer);
  /** where he stands to reach a book on its shelf */
  const atReach = (slot: Slot) => {
    const back = REACH.back + Math.max(0, slot.at.y - REACH.high) * REACH.up;
    return slot.stand.clone().add(new Vec2(slot.out.x, slot.out.z).multiplyScalar(back));
  };
  /** whether `slot`'s book stands straight, not leaning on the next */
  const straight = (slot: Slot): boolean => new Vec3(0, 1, 0).applyQuaternion(slot.turn).y > 0.9999;
  /** whether his hands are clear of the case's sides round `slot`'s book */
  const amid = (slot: Slot): boolean => Math.min(...slot.beside) > ROW_ON;
  /** whether a book in `slot` is one he takes: thin enough for his thumb to come round onto it, and with room over it for
   *  his fingers to tip it out by its top (under a shelf close over it, they went up into its board), its case's sides
   *  clear of his hand (at its row's end, it went through one), and standing straight (one that leans on the next was
   *  drawn out and put back leaning, half off its shelf on nothing) */
  const handy = (slot: Slot): boolean => straight(slot) && slot.size.x <= HAND_SPANS && slot.over >= DRAW.over + TIP.spare + TIP.fingers.over && amid(slot);
  // (those he takes, all he could stand at, and every one at his hands' height)
  const slots: Slot[] = [], inReach: Slot[] = [], everySlot: Slot[] = [];
  /** the ladder's foot (the room's frame, on the floor) */
  const foot = new Vec2(room.ladder.x, room.ladder.z);
  // (the shelves' books as a hero's studies read them too: world/shelfSlots.ts)
  for (const slot of shelfSlots(room.shelves, SHELF.low, SHELF.high, SHELF.stand)) {
    everySlot.push(slot);
    if (!standFree(slot.stand) || !standFree(stoodBack(slot))) continue;
    inReach.push(slot);
    if (handy(slot)) slots.push(slot);
  }
  // (some left out of line, for him to square)
  if (!as.reader) leaveUneven(room.shelves, inReach.filter(amid));
  /** those, and by how much each stood out as the library was built (its slot's number, m) */
  const leftOut = everySlot.map((slot, at) => [at, standsOut(room.shelves, slot)] as const).filter(([, by]) => by > 0);
  // (the stretches of the cases' fronts he stands at, from the room's own books: those he can walk to from his table)
  const spots: Spot[] = [];
  for (const slot of slots) {
    let spot = spots.find((sp) => sp.out.dot(slot.out) > SPOT.facing && sp.stand.distanceTo(slot.stand) < SPOT.wide);
    if (!spot) spots.push(spot = { stand: slot.stand.clone(), out: slot.out.clone(), slots: [], reachable: false, used: 0 });
    spot.slots.push(slot);
  }
  {
    const from = new Vec2(exit.x, exit.z);
    const reaches = reachFrom(from);
    for (const spot of spots) spot.reachable = reaches(spot.stand);
  }
  /** the slots whose books are off their shelves now: in his hands, or kept on a stack (their gaps) */
  const gaps: Slot[] = [];
  /** A book's slot to go to (`can` it be one), at the spot he's gone to least this visit he can walk to: round the cases,
   *  not the same two again and again. */
  const pickSlot = (can: (slot: Slot) => boolean = () => true): Slot | undefined => {
    // (never where a hero is at the shelves taking or reading a book: `shelfClaims`, from Kenneth's play; asked of
    // each book's own place, up to `SPOT.wide` along from its spot's: asked of the spot's, he took one 0.72 m from him)
    const free = (sl: Slot) => (claimPlant.hollisHeedless || !heroNear(sl.stand)) && !gaps.includes(sl) && can(sl);
    const open = spots.filter((sp) => sp.reachable && sp.slots.some(free));
    if (!open.length) return undefined;
    const least = Math.min(...open.map((sp) => sp.used)), fewest = open.filter((sp) => sp.used === least);
    const spot = fewest[(rng() * fewest.length) | 0];
    spot.used++;
    const books = spot.slots.filter(free);
    const book = books[(rng() * books.length) | 0];
    shelfClaims.hollis = book.stand.clone();
    return book;
  };
  const showSlot = (slot: Slot, on: boolean) => showShelfSlot(room.shelves, slot, on);

  // --- his day the same on every game of a party (net/placeLife.ts) ---
  const decides = () => !his || placeLife.leads;
  const say = (what: HollisCue) => { if (his) placeLife.cue('hollis', what); };
  /** He waits till `ready`: till the lead's game says he does, on the others' (a little past their own, if its word
   *  never comes). */
  function* gate(ready: () => boolean): Generator<void, void, void> {
    const n = ++waits;
    for (let over = 0; ; yield) {
      if (decides()) {
        if (!ready()) continue;
        say({ go: n });
        return;
      }
      if (gone >= n || (ready() && (over += dt) > GATE_LATE)) return;
    }
  }
  /** A book's place `choose`d off where heroes stand: the lead's game's choice, the same on every game. */
  function* picked(choose: () => Slot | undefined): Generator<void, Slot | undefined, void> {
    if (decides()) {
      const slot = choose();
      say({ book: slot ? everySlot.indexOf(slot) : -1 });
      return slot;
    }
    for (let over = 0; !picks.length; over += dt) {
      if (over > GATE_LATE) return choose();
      yield;
    }
    return everySlot[picks.shift()!];
  }
  /** `pickSlot`, the same book on every game. */
  function* pickBook(pick = () => pickSlot()): Generator<void, Slot | undefined, void> {
    let own = false;
    const slot = yield* picked(() => { own = true; return pick(); });
    if (own || !slot) return slot;
    const spot = spots.find((one) => one.slots.includes(slot));
    if (spot) spot.used++;
    // (its draws made, as the lead's were: the rest of the beat's are the same)
    rng(); rng();
    shelfClaims.hollis = slot.stand.clone();
    return slot;
  }
  /** How he takes a hero in his way, told as it changes. */
  function goes(what: Walks): void {
    if ('held' in what && what.held === held) return;
    walks(what);
    say(what);
  }
  function walks(what: Walks): void {
    if ('held' in what) held = what.held;
    else if ('round' in what) detour = what.round.map(([x, z]) => new Vec2(x, z));
    else {
      // (every game's stops where the lead's did)
      short = new Vec2(what.here[0], what.here[1]);
      held = false;
      detour = [short];
    }
  }
  /** The hero by his way looked for, a few times a second while he's up (the lead's to do). */
  function lookOut(): void {
    if (!his || !placeLife.leads || Math.abs(placeLife.time - lookedAt) < WAY.every) return;
    lookedAt = placeLife.time;
    let near: Vec2 | null = null, least: number = WAY.near;
    if (act.sit < 1) {
      for (const { player } of heroesHere()) {
        if (overhead(player)) continue;
        const at = g.worldToLocal(player.pos.clone()), d = Math.hypot(at.x - me.p.x, at.z - me.p.y);
        if (d < least) { least = d; near = new Vec2(at.x, at.z); }
      }
    }
    byWay = near;
  }

  // --- where he is: his place and the way he faces (yaw, the room's frame) ---
  const me = { p: new Vec2(seat.x, seat.z), yaw: deskYaw };
  const fwd = () => new Vec3(Math.sin(me.yaw), 0, Math.cos(me.yaw));
  /** his right hand, and where his cloth is in it (its frame: down his fingers to his palm's middle, out from his palm) */
  const hisHand = s.root.getObjectByName('scholar handR');
  /** (a reader's: the hero's own right hand, as his model has it now) */
  const handRof = (): Node => as.reader?.handR() ?? hisHand!;
  /** his left (his model's +x) */
  const left = () => new Vec3(Math.cos(me.yaw), 0, -Math.sin(me.yaw));
  const place = () => {
    const local = new Vec3(me.p.x, 0, me.p.y).applyMatrix4(deskInv);
    s.root.position.copy(local);
    s.root.rotation.set(0, me.yaw - deskYaw, 0);
  };
  /** his root as he sits at `p`, facing as his chair does (`ScholarAct.seat`) */
  const seatAt = (p: Vec2) => {
    const { x, z } = new Vec3(p.x, 0, p.y).applyMatrix4(deskInv);
    return { x, z, yaw: chairFrame.rotation.y - deskYaw };
  };
  /** a book's cover as `slot`'s on its shelf */
  const dressAs = (cover: LitMaterial, slot: Slot) => {
    const { mesh, colours } = room.shelves[slot.shelf];
    cover.map = (mesh.material as LitMaterial).map;
    cover.color.copy(colours[slot.index]);
  };
  /** What he holds (a book shut or open, his cloth) and where his hands are aimed, moved by `by` (the world's), as he
   *  is. */
  const turnHeld = (by: Mat4) => {
    for (const o of [room.held, room.openHeld, room.cloth]) {
      if (!o.visible || !o.parent) continue;
      o.updateMatrixWorld(true);
      const local = o.parent.matrixWorld.clone().invert().multiply(by).multiply(o.matrixWorld);
      local.decompose(o.position, o.quaternion, o.scale);
    }
    for (const aim of [act.handL, act.handR]) {
      if (!aim) continue;
      aim.at.applyMatrix4(by);
      aim.palm.transformDirection(by);
      aim.fingers.transformDirection(by);
    }
    // (and the board his fingers lie on, once each though both hands share it: left behind, as he turned to a hero
    // talking to him his fingers were laid on where the open book had been, 4 mm into it and 7.7 cm off it)
    for (const board of new Set([act.flatL, act.flatR])) {
      if (!board) continue;
      board.at.applyMatrix4(by);
      board.normal.transformDirection(by);
    }
  };
  const toWorld = (p: Vec3) => g.localToWorld(p.clone());
  const dirWorld = (d: Vec3) => d.clone().transformDirection(g.matrixWorld);
  const aim = (at: Vec3, palm: Vec3, fingers: Vec3): HandAim =>
    ({ at: toWorld(at), palm: dirWorld(palm), fingers: dirWorld(fingers) });
  const angleTo = (a: number, b: number) => ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;

  // --- what he carries, and how he holds it ---
  let carried: Node | null = null;
  /** which of the books for his hands shows: put on them each frame, as the room's warm-up shows both for its draw */
  const shown = { held: false, openHeld: false, cloth: false };
  let out: ShelfBookOut | null = null;
  const pose = { at: new Vec3(), turn: new Quat() };
  let stepsTo: Vec2 | null = null;
  /** what keeps what he carries in his hands as he walks and turns, each frame (null: he carries nothing that way) */
  let carry: (() => void) | null = null;
  /** where a book is held before him to look it over: its cover to him, its top tilted from him */
  const holdPose = (out: typeof pose, wobble = 0) => {
    const f = fwd();
    out.at.set(me.p.x, HOLD.high * tall, me.p.y).addScaledVector(f, HOLD.ahead);
    const y = new Vec3(0, Math.cos(HOLD.tilt), 0).addScaledVector(f, Math.sin(HOLD.tilt)).applyAxisAngle(f, wobble).normalize();
    // (its spine to his right, as he carries it (`cradlePose`), his right hand on it from the shelf on and his left on
    // its fore-edge: turned the other way, his right hand went from its spine to its fore-edge's bottom corner as he
    // lifted it off the shelf, from play: "have him grab from other side of book")
    const x = f.clone().addScaledVector(y, -f.dot(y)).normalize();
    const z = new Vec3().crossVectors(x, y);
    out.turn.setFromRotationMatrix(new Mat4().makeBasis(x, y, z));
    return out;
  };
  /** where the open book is held to read: at his mid-chest, near him, its pages to his face, tilted back from upright
   *  by `READ_TILT` (its spine up and down his front). Held 44 degrees from flat, it read from the front as a plank
   *  edge-on, from play: "I never seen someone hold a book like that". Its print's lines run along its +x and its pages'
   *  tops are its -z (`book.ts` `printGeometry`), so +x is to his right: to his left, he read it upside down (from
   *  play: "Fix upside down book") */
  const readPose = (out: typeof pose) => {
    const f = fwd(), l = left();
    out.at.set(me.p.x, (HOLD.high + READ_UP + readOff.up) * tall, me.p.y).addScaledVector(f, HOLD.ahead - 0.04 + readOff.out);
    const y = f.clone().negate().multiplyScalar(Math.cos(READ_TILT)).add(new Vec3(0, Math.sin(READ_TILT), 0)).normalize();
    const x = l.clone().negate();
    const z = new Vec3().crossVectors(x, y);
    out.turn.setFromRotationMatrix(new Mat4().makeBasis(x, y, z));
    return out;
  };
  /** his hand flat on a book's board or under it: its wrist at `wrist`, its palm to the book (`toBook`), its fingers
   *  `fingers`, each tipped back off the book by their own curl (as `readHands`' are: a hand at rest curls a little, and
   *  laid flat its fingers rose into the book) */
  const flatOn = (wrist: Vec3, toBook: Vec3, fingers: Vec3) =>
    aim(wrist, toBook.clone().addScaledVector(fingers, FINGERS_BACK).normalize(), fingers.clone().addScaledVector(toBook, -FINGERS_BACK).normalize());
  /** his left hand under a shut book held before him, palm up under its bottom by its fore-edge, its fingers along it
   *  toward the spine: the book stood on it as his right hand turns it. Pinching its fore-edge as his right pinched the
   *  spine, the book was held out between two pinches, and turned over by them it spun in the air (from play: "rework how
   *  he holds the book") */
  const underBottom = (p: typeof pose, size: Vec3, frame = p.turn) => {
    const y = new Vec3(0, 1, 0).applyQuaternion(frame), z = new Vec3(0, 0, 1).applyQuaternion(frame);
    // (how far its bottom is under its middle, and its fore-edge before it, however it's turned in `frame`)
    const reach = (way: Vec3) => [0, 1, 2].reduce((sum, i) =>
      sum + Math.abs(new Vec3().setComponent(i, 1).applyQuaternion(p.turn).dot(way)) * size.getComponent(i) / 2, 0);
    // (its fingers each laid on its bottom: curled by the hand's grip, they went 4 mm into a thick book's)
    act.flatL = { at: toWorld(p.at.clone().addScaledVector(y, -reach(y))), normal: dirWorld(y.clone().negate()) };
    boardsAt.L = tick;
    // (in under it at a slant, from him and to his right, as his forearm comes: straight along it, his hand was folded 60
    // degrees off his forearm)
    const ahead = new Vec3(1, 0, 0).applyQuaternion(frame), fingers = z.clone().multiplyScalar(Math.cos(UNDER.slant)).addScaledVector(ahead, Math.sin(UNDER.slant));
    const wrist = p.at.clone().addScaledVector(y, -reach(y) - PALM_UNDER).addScaledVector(z, -2 * reach(z) * UNDER.from);
    return flatOn(wrist.addScaledVector(ahead, -UNDER.palm * Math.sin(UNDER.slant)), y, fingers);
  };
  /** the frame (`tick`) each hand's board was last set by a beat: one no beat sets is let go of */
  const boardsAt = { L: -1, R: -1 };
  let tick = 0;
  /** his hands on a shut book at `p`: his right pinching its spine, its fingers on the far board and its thumb on the
   *  near one (`bySpine`), his left under its bottom (`underBottom`), `k` and `kL` of the way there. Each palm on an end,
   *  its fingers up it and curled, they went 4.5 cm into the book through it (from play: "have him grab from other side
   *  of book", his right hand at its fore-edge as he lifted it) */
  const handsOn = (p: typeof pose, size: Vec3, k: number, kL = k) => {
    act.handR = bySpine(p, size);
    act.handL = underBottom(goingOn(p), size);
    act.pinchR = pinchOf(size);
    act.pinchL = null;
    act.reachL = kL; act.reachR = k;
    act.grip = GRIP_SHUT;
  };
  /** where the book in his right hand was as last drawn, by his own feet and way (`room`: in the room again, by where they
   *  are now): as he walks it goes with him */
  const drawnHeld = { at: new Vec3(), turn: new Quat() };
  const facingMe = () => new Quat().setFromAxisAngle(new Vec3(0, 1, 0), me.yaw);
  const keepDrawn = (book: Node) => {
    const back = facingMe().invert();
    drawnHeld.at.copy(book.position).sub(new Vec3(me.p.x, 0, me.p.y)).applyQuaternion(back);
    drawnHeld.turn.copy(back).multiply(book.quaternion);
  };
  const inTheRoom = (mine: typeof pose): typeof pose => ({
    at: mine.at.clone().applyQuaternion(facingMe()).add(new Vec3(me.p.x, 0, me.p.y)),
    turn: facingMe().multiply(mine.turn),
  });
  /** where the book at `p` is: once it's in his right hand, where that hand has it (its last frame's), as his right
   *  wrist turns it short of where it was led at the far end of a turn. Under where it was led, his left palm was 78 mm
   *  off it there */
  const asHeld = (p: typeof pose): typeof pose => (gripped && carried ? inTheRoom(drawnHeld) : p);
  /** the book's place in his right hand as last asked for, in which frame, and how long that frame was (s) */
  const wasHeld = { at: new Vec3(), turn: new Quat(), tick: -2, took: 0 };
  /** and where it was led to by that */
  const ledTo = { at: new Vec3(), turn: new Quat() };
  /** where the book at `p` is about to be, `UNDER.leads` on, as it goes now: what his left hand is led by, to be under it
   *  when it's there (led by the beat's own path, his little finger was 36 mm up in the foot of a book on its way to a
   *  shelf: his right hand is behind that path, the book with it) */
  const goingOn = (p: typeof pose): typeof pose => {
    if (!gripped || !carried) return p;
    if (wasHeld.tick === tick) return inTheRoom(ledTo);
    const next = { at: drawnHeld.at.clone(), turn: drawnHeld.turn.clone() };
    if (wasHeld.tick === tick - 1 && wasHeld.took > 0) {
      const by = UNDER.leads / wasHeld.took, spin = drawnHeld.turn.clone().multiply(wasHeld.turn.clone().invert());
      next.at.addScaledVector(drawnHeld.at.clone().sub(wasHeld.at), by);
      if (spin.w < 0) spin.set(-spin.x, -spin.y, -spin.z, -spin.w);
      const half = Math.acos(Math.min(1, spin.w));
      if (half > 1e-5) next.turn.premultiply(new Quat().setFromAxisAngle(new Vec3(spin.x, spin.y, spin.z).normalize(), 2 * half * by));
    }
    wasHeld.at.copy(drawnHeld.at);
    wasHeld.turn.copy(drawnHeld.turn);
    wasHeld.tick = tick;
    wasHeld.took = dt;
    ledTo.at.copy(next.at);
    ledTo.turn.copy(next.turn);
    return inTheRoom(next);
  };
  const putCarried = (p: typeof pose) => {
    if (!carried) return;
    carried.position.copy(p.at);
    carried.quaternion.copy(p.turn);
  };
  /** the shut book's place in his right hand (the hand joint's frame) from the moment his pinch has closed on it, and
   *  for how many frames his wrist has been on its aim */
  let settled = 0, gripped = false;
  /** the book's place in his hand as his pinch closed on it, its place there with his hand on its aim, and how long since
   *  it closed (s) */
  const caught = { at: new Vec3(), turn: new Quat() }, onAim = { at: new Vec3(), turn: new Quat() };
  let since = 0;
  const bookScale = new Vec3();
  /** the last pinch opened off a book (`openPinch`) */
  let loosened: Pinch | null = null;
  /** whether a shut book is in his hands: the shelf's, while it's shown (read open, it waits hidden), or his stack's */
  const shutInHands = () => !!carried && (carried !== room.held || shown.held);
  /** The shut book a thing in his right hand while he pinches it (`act.pinchR`, his hand there): placed from his hand
   *  each frame, his pose made, at the place it had in it as his pinch closed; the beats' paths for it steer his hand
   *  (`bySpine`'s aim), and the book goes where his hand goes. Placed by its own path beside his hand's, the two were
   *  two animations: turned over, the book turned by itself and his hand came off it, from play ("have him grab from
   *  other side of book"). Let go of as he lets go of it, or puts it down, or opens it. */
  const hadAt = new Vec3(), hadTurn = new Quat();
  let parted: { from: Node; off: Vec3; turn: Quat; t: number; tick: number } | null = null;
  const bookInHand = () => {
    const holding = shutInHands() && !!act.pinchR && act.pinchR !== loosened && !!act.handR && act.reachR > 0.99;
    if (!holding) {
      // (from where his hand had it: put to its own place the frame he let go, it went 5 mm into his thumb)
      if (gripped && carried) parted = { from: carried, off: hadAt.clone().sub(carried.position), turn: hadTurn.clone().multiply(carried.quaternion.clone().invert()), t: 0, tick: -1 };
      settled = 0; gripped = false;
      // (once a frame: called again once he's drawn, it was moved twice as far)
      if (!parted || parted.tick === tick) return;
      parted.tick = tick;
      parted.t += dt / LET_GO;
      if (parted.t >= 1 || carried !== parted.from) { parted = null; return; }
      const left = 1 - smooth(parted.t);
      parted.from.position.addScaledVector(parted.off, left);
      parted.from.quaternion.premultiply(new Quat().slerp(parted.turn, left));
      return;
    }
    parted = null;
    handRof().updateWorldMatrix(true, false);
    carried!.updateWorldMatrix(true, false);
    if (!gripped) {
      // (his pinch closed once his wrist has stayed on its aim: taken as it came, the book sat askew in his hand)
      // (and once his aim's blend over from the last is done: the blend's own aim was where his wrist already was, and
      // his hold was taken as his hand changed holds, the book far off his fingers)
      settled = aims.R.t >= 1 && handRof().getWorldPosition(new Vec3()).distanceTo(act.handR!.at) < IN_HAND.near ? settled + 1 : 0;
      if (settled < IN_HAND.settle) return;
      gripped = true;
      const { at, fingers, palm } = act.handR!, book = carried!.matrixWorld;
      const scale = new Vec3().setFromMatrixScale(handRof().matrixWorld);
      // (a hand joint's own frame: its fingers down -y, its palm facing -z)
      const aimed = new Mat4().compose(at, aimTurn(fingers, palm).multiply(new Quat(1, 0, 0, 0)), scale);
      handRof().matrixWorld.clone().invert().multiply(book).decompose(caught.at, caught.turn, bookScale);
      aimed.invert().multiply(book).decompose(onAim.at, onAim.turn, bookScale);
      since = 0;
      keepDrawn(carried!);
    }
    since += dt;
    // (the canary's: the book left on its own path, his pinch closed on it all the same)
    if (roundsPlant.ownPath) return;
    const settles = smooth(clamp(since / IN_HAND.draws, 0, 1));
    const inHand = new Mat4()
      .compose(caught.at.clone().lerp(onAim.at, settles), caught.turn.clone().slerp(onAim.turn, settles), bookScale);
    g.updateWorldMatrix(true, false);
    g.matrixWorld.clone().invert().multiply(handRof().matrixWorld).multiply(inHand).decompose(carried!.position, carried!.quaternion, carried!.scale);
    hadAt.copy(carried!.position);
    hadTurn.copy(carried!.quaternion);
    keepDrawn(carried!);
  };

  // --- his rounds, a beat at a time: each step a generator run a frame a `next` ---
  let dt = 0, doing = 'reading at his table';
  /** `fn` over `seconds`, given how far through it is (0 to 1), a frame at a time */
  /** what goes on alongside his beats a frame at a time, till it says it's done (the end of his rise as he sets off) */
  let alongside: (() => boolean) | null = null;
  const over = function* (seconds: number, fn: (k: number) => void): Generator<void, void, void> {
    for (let t = 0; t < seconds; t += dt) { fn(clamp(t / seconds, 0, 1)); yield; }
    fn(1);
  };
  const look = (p: Vec3 | null) => { act.look = p ? toWorld(p) : null; };
  const hands = (k: number) => { act.reachL = Math.min(act.reachL, k); act.reachR = Math.min(act.reachR, k); };

  /** Turned to `yaw`, eased in and out, his feet stepping round (`each` a frame, given how far through: what he holds
   *  kept in his hands). Turned at one speed and stopped dead, he turned as a turret does. */
  function* turnTo(yaw: number, each: ((k: number) => void) | null = null): Generator<void, void, void> {
    const from = me.yaw, by = angleTo(from, yaw);
    if (Math.abs(by) < 0.02) return;
    // (his head leading the turn, to where he turns to, unless what he holds has his eyes)
    const to = new Vec3(me.p.x + Math.sin(yaw) * LOOK_AHEAD.far, LOOK_AHEAD.high * tall, me.p.y + Math.cos(yaw) * LOOK_AHEAD.far);
    yield* over(TURN.least + Math.abs(by) / TURN.rate, (k) => {
      me.yaw = from + by * smooth(k);
      look(to);
      act.walk = 0.06 + 0.12 * Math.sin(Math.PI * k);
      carry?.();
      each?.(k);
    });
    me.yaw = from + by;
    act.walk = 0;
  }
  let heroAt: Vec3 | null = null;
  function* walkTo(to: Vec2, pace = 1): Generator<void, void, void> {
    pass();
    let path = route(me.p, to), speed = 0, waited = 0, spin = 0, onWay = 1, home = 0;
    // (said of a way he has done with here already)
    short = null;
    detour = null;
    for (let q = 0; q < path.length; q++) {
      const target = path[q], last = q === path.length - 1;
      // (how far his way goes on past it)
      let past = 0;
      for (let r = q + 1; r < path.length; r++) past += path[r].distanceTo(path[r - 1]);
      for (;;) {
        const d = target.clone().sub(me.p), dist = d.length();
        if (dist < (last ? 0.05 : CORNER)) break;
        // (the hero stood on the end of his way: as near as he can come does)
        const hero2 = byWay, taken = !!hero2 && hero2.distanceTo(to) < BERTH && me.p.distanceTo(to) < NEAR_ENOUGH + BERTH;
        if (decides() && !short && taken && speed < STOPPED) goes({ here: [cm(me.p.x), cm(me.p.y)] });
        const yaw = Math.atan2(d.x, d.y), off = angleTo(me.yaw, yaw);
        // (looking where he goes, ahead along his way: from play, "looking sideways when walking forwards")
        // (the way he's walking: his way's was off it as he steered round to it)
        look(new Vec3(me.p.x + Math.sin(me.yaw) * LOOK_AHEAD.far, LOOK_AHEAD.high, me.p.y + Math.cos(me.yaw) * LOOK_AHEAD.far));
        spin = lerp(spin, Math.sign(off) * Math.min(Math.abs(off) / Math.max(dt, 1e-3), 1 + TURN.onWay * Math.abs(off), TURN.most), clamp(dt * STEER, 0, 1));
        me.yaw += spin * dt;
        // (slowed as the way turns, near still for a sharp turn, and to the end of the way: stopped dead for each turn
        // and set off again, he moved as a machine does)
        let want = WALK.speed * pace * clamp(1.15 - Math.abs(off) / 1.1, 0, 1) * clamp((dist + past) / SLOWS.from, SLOWS.least, 1);
        // (the hero in his way: he waits for him a moment, then goes round him; waiting on, he stood there for good while
        // a hero stood in his way)
        // (he stops, goes on and takes another way as the lead's game has him do: each reckoning it from where it had him
        // itself, a few centimetres off, one went round the hero the other way about)
        // (slowed to a stop before a hero on the end of his way too: stopped at once, he stood still from a walk in a frame)
        const before = new Vec2(me.p.x + Math.sin(me.yaw) * 0.6, me.p.y + Math.cos(me.yaw) * 0.6);
        if (decides() && !short) goes({ held: taken || (!!hero2 && hero2.distanceTo(before) < IN_THE_WAY) });
        if (held) {
          want = 0;
          if (decides() && !taken && (waited += dt) > WAIT_MOST) {
            waited = 0;
            // (round him if there's a way; else he waits on and tries again: with no way round, a straight line to
            // the end of his way went through what stood between)
            const round = route(me.p, to, hero2!);
            if (found(round, me.p)) goes({ round: round.map((at) => [cm(at.x), cm(at.y)]) });
          }
        } else waited = 0;
        if (detour) { path = detour; detour = null; q = -1; break; }
        speed = lerp(speed, want, clamp(dt * (want < speed ? TURN.slows : 4), 0, 1));
        // (along the way he faces, slowed as he faces off his way's: near its end, eased to straight at it, as he'd never
        // come to it turning round it)
        const step = Math.min(dist, speed * dt), ahead = new Vec2(Math.sin(me.yaw), Math.cos(me.yaw));
        onWay = lerp(onWay, Math.max(0, Math.cos(off)), clamp(dt * STEER, 0, 1));
        // (drawn in to it: round a last corner close before his way's end, he was turned 40 degrees in a frame, and stopped
        // from a walk in another)
        home = lerp(home, last ? smooth(clamp((0.25 - dist) / 0.2, 0, 1)) : 0, clamp(dt * STEER, 0, 1));
        me.p.addScaledVector(ahead.lerp(d.normalize(), home).normalize(), step * onWay);
        act.walk = Math.max(speed, Math.abs(off) > 0.5 ? 0.12 : 0);
        // (what he carries with him: left where he picked it up, a book stayed in the air across the room)
        carry?.();
        yield;
      }
    }
    if (decides()) goes({ held: false });
    pass();
    act.walk = 0;
  }

  /** the hero who stands where he'd stand himself (the room's frame) */
  const heroOn = (at: Vec2): Vec3 | undefined => heroesHere().filter(({ player }) => !overhead(player))
    .map(({ player }) => g.worldToLocal(player.pos.clone())).find((p) => Math.hypot(p.x - at.x, p.z - at.y) < BERTH);
  /** He waits before `at` for the hero stood on it to make room, looking at him: whether he does before his patience is
   *  over, as the lead's game says. */
  function* roomAt(at: Vec2): Generator<void, boolean, void> {
    for (let waited = 0; ; waited += dt) {
      const hero = heroOn(at);
      if (decides()) {
        if (!hero || waited > PATIENCE) {
          // (looked for by his way again at once: the last look, a moment old, still had the hero there, so his walk ended
          // where it began and he found room again, over and over in the one frame: the game stood still)
          lookedAt = -Infinity;
          lookOut();
          say({ room: !hero });
          return !hero;
        }
      } else if (rooms.length) return rooms.shift()!;
      else if (waited > PATIENCE + GATE_LATE) return !hero;
      if (hero) look(hero.setY(LOOK_AHEAD.high * tall));
      carry?.();
      yield;
    }
  }
  /** (from where he stopped as the lead said it, not from where he is: the same on every game) */
  const stoppedShortOf = (at: Vec2) => !!short && short.distanceTo(at) > SHORT_MOST;
  /** Come to `at`, where he takes or puts a book: a hero stood on it, he waits before it, looking at him, till there's room.
   *  Whether he got there in his patience. (Stopped short there he went on with the book all the same: a metre from it, he
   *  slid to the case as he put it in.) */
  function* comeTo(at: Vec2): Generator<void, boolean, void> {
    yield* walkTo(at);
    while (stoppedShortOf(at)) {
      if (!(yield* roomAt(at))) return false;
      carry?.();
      yield;
      yield* walkTo(at);
    }
    return true;
  }

  function* getUp(): Generator<void, void, void> {
    doing = 'getting up from his table';
    // (his chair pushed back from the table first, his hands on its seat, as he sits on it: risen where he sat, his lap
    // and sleeves came up through the table's top; the canary leaves it where it is)
    if (!roundsPlant.chairStays) {
      yield* over(SEAT_REACH.takes, seatReach);
      yield* over(CHAIR_MOVE, (k) => {
        chairTo(CHAIR_OUT * smooth(k));
        me.p.copy(seatOut(-movingChair.position.z));
        seatHands(1);
      });
    }
    const from = me.p.clone(), way = beside(CHAIR_OUT).sub(from);
    act.seat = seatAt(from);
    // (out from between his chair and his table as he rises, as a man gets up from one: risen in his place first, he
    // stood in his chair)
    const out = (k: number) => smooth(clamp(k * 1.2 - 0.1, 0, 1));
    // (pushing himself up off its seat with his hands, then off his thighs, a hand at a time)
    const held = !roundsPlant.chairStays;
    const pushOff = (k: number) => {
      if (!held) return;
      if (act.sit > THIGHS_LEFT) pushingUp(k, true);
      else act.handL = act.handR = null;
    };
    yield* over(BEAT.rise * RISE.setOff, (k) => {
      act.sit = 1 - smooth(k * RISE.setOff);
      me.p.copy(from).addScaledVector(way, out(k * RISE.setOff));
      pushOff(k * RISE.setOff);
    });
    // (the rest of it as he sets off: added to where his steps take him)
    let k = RISE.setOff, was = out(k);
    // (the canary: the rest of it cut, there in a frame)
    if (roundsPlant.cut) { act.sit = 0; me.p.addScaledVector(way, 1 - was); return; }
    if (!held) hands(0);
    const rising = () => {
      k = Math.min(1, k + dt / BEAT.rise);
      act.sit = 1 - smooth(k);
      pushOff(k);
      me.p.addScaledVector(way, out(k) - was);
      was = out(k);
      return k < 1;
    };
    if (roundsPlant.chairStays) { alongside = rising; return; }
    // (risen and stepped out beside it, then turned to it, his hand on its back's rail, it pushed in to the table again,
    // as it was: his rise run out here, not alongside his first steps, as he has his chair to see to)
    while (rising()) yield;
    act.sit = 0;
    yield* chairPushed(CHAIR_OUT, 0);
  }
  /** His chair moved from `from` m out to `to`, by his right hand on its back's rail, as he stands beside it. */
  function* chairPushed(from: number, to: number): Generator<void, void, void> {
    doing = to > from ? 'drawing his chair out' : 'pushing his chair in';
    const facing = chairFrame.rotation.y - aisle() * Math.PI / 2;
    yield* turnTo(facing, () => railHand(0));
    // (stepping from where he stands, by as far as the chair goes: put where its side is, he stood 2 cm off it after his
    // walk and was there in a frame)
    const stood = me.p.clone(), was = beside(from);
    yield* over(CHAIR_MOVE * 1.25, (k) => {
      const moved = smooth(clamp((k - 0.4) / 0.5, 0, 1));
      chairTo(lerp(from, to, moved));
      me.p.copy(stood).add(beside(-movingChair.position.z).sub(was));
      act.walk = 0.08 * Math.sin(Math.PI * moved);
      // (his hand on its rail before it goes: going at once, his hand was 7 cm behind it)
      railHand(clamp(k / 0.35, 0, 1));
      look(onChair(0, CHAIR_AT.seatY, 0));
    });
    act.walk = 0;
    // (then let down to his side: let go of as the chair stopped, it dropped there at 2 m/s)
    yield* over(RAIL_LEFT, (k) => railHand(1 - k));
    hands(0);
    act.handL = act.handR = null;
    look(null);
  }
  function* sitDown(pace = 1): Generator<void, void, void> {
    pass();
    doing = 'going back to his table';
    yield* walkTo(roundsPlant.chairStays ? new Vec2(exit.x, exit.z) : beside(0), pace);
    // (his chair drawn out from the table by its back's rail, sat on out there, and drawn in under him by its seat)
    if (!roundsPlant.chairStays) yield* chairPushed(0, CHAIR_OUT);
    doing = 'going back to his table';
    // (turned to his table as he starts down: his back to his chair, a step or two round with it)
    const out = -movingChair.position.z;
    const from = me.p.clone(), to = seatOut(out), yaw = me.yaw, by = angleTo(yaw, chairFrame.rotation.y);
    look(new Vec3(me.p.x + Math.sin(chairFrame.rotation.y) * LOOK_AHEAD.far, LOOK_AHEAD.high, me.p.y + Math.cos(chairFrame.rotation.y) * LOOK_AHEAD.far));
    act.seat = seatAt(to);
    yield* over(BEAT.rise, (k) => {
      const turning = clamp(k / RISE.turned, 0, 1);
      me.yaw = yaw + by * smooth(turning);
      act.walk = Math.abs(by) > 0.05 ? SITS_ROUND * Math.sin(Math.PI * turning) : 0;
      act.sit = smooth(k);
      me.p.copy(from).lerp(to, smooth(clamp(k * 1.2 - 0.1, 0, 1)));
      // (his hands from his thighs down to its seat's sides as he settles on it, to draw it in: sat on it out from the
      // table with his hands where he reads, they reached for the book from that far back and went into its edge)
      if (out > 0 && act.sit > THIGHS_LEFT) pushingUp(k, false);
    });
    act.walk = 0;
    act.sit = 1;
    me.p.copy(to);
    me.yaw = chairFrame.rotation.y;
    look(null);
    if (out <= 0) return;
    doing = 'drawing his chair in';
    yield* over(CHAIR_MOVE, (k) => {
      chairTo(out * (1 - smooth(k)));
      me.p.copy(seatOut(-movingChair.position.z));
      seatHands(1);
    });
    chairTo(0);
    me.p.copy(seatOut(0));
    // (his hands back up to his book, over the table's edge, eased: let go of in a few frames once he's sat, with his
    // pose no longer followed, his arms turned 48 degrees a frame)
    yield* over(SEAT_REACH.takes, (k) => seatReach(1 - k));
    act.handL = act.handR = null;
    act.reachL = act.reachR = 0;
  }

  /** His eye along a case's shelves: from one end of what he can reach to the other, a row and the next. */
  function* scan(slot: Slot, seconds: number): Generator<void, void, void> {
    pass();
    doing = 'looking for a book';
    const along = new Vec3().crossVectors(new Vec3(0, 1, 0), slot.out).normalize();
    yield* over(seconds, (k) => {
      const row = Math.floor(k * 3), u = (k * 3) % 1;
      look(slot.at.clone().addScaledVector(along, lerp(-0.6, 0.6, row % 2 ? 1 - u : u)).setY(lerp(1.55, 1.0, row / 2) * tall));
    });
  }

  /** The spine he takes it by: its middle, a hair out of the shelf. */
  const spine = (slot: Slot, outBy: number) => slot.at.clone().addScaledVector(slot.out, slot.size.z / 2 + outBy);
  /** a book's way out of its spine (its +z), its way up (+y), and its spine's middle */
  const spineOf = (p: typeof pose, size: Vec3) => {
    const out = new Vec3(0, 0, 1).applyQuaternion(p.turn), up = new Vec3(0, 1, 0).applyQuaternion(p.turn);
    return { out, up, at: p.at.clone().addScaledVector(out, size.z / 2) };
  };
  /** his right hand's finger hooked over a book's top just behind its spine: his palm down, his fingers into the case */
  const onTop = (p: typeof pose, size: Vec3, raised = 0) => {
    const { out, up, at } = spineOf(p, size);
    // (his fingertips alone over its top, his hand before its spine: his palm over it too, his wrist went into the shelf
    // over a tall book)
    return reaching(at.addScaledVector(up, size.y / 2).addScaledVector(out, -HOOK.back), out, up, { ...HOOK, slant: HOOK.slant + raised });
  };
  /** His right hand (his left: `side` 1) palm down with its fingertips at `touch` on a book (out of it `out`, up it `up`),
   *  slanted up to it from his wrist and `turned` to his other side as his forearm comes. */
  const reaching = (touch: Vec3, out: Vec3, up: Vec3, { slant, along, under }: { slant: number; along: number; under: number }, side = -1, turned = REACH.turned) => {
    const ahead = out.clone().multiplyScalar(-Math.cos(turned)).addScaledVector(acrossOf(out, up), side * Math.sin(turned));
    const fingers = ahead.clone().multiplyScalar(Math.cos(slant)).addScaledVector(up, Math.sin(slant));
    const palm = ahead.multiplyScalar(Math.sin(slant)).addScaledVector(up, -Math.cos(slant));
    return aim(touch.addScaledVector(fingers, -along).addScaledVector(palm, -under), palm, fingers);
  };
  /** his right hand round a book's spine: his palm on it, his fingers round to its far cover (his left), his thumb on
   *  the near; as a book is held by its spine */
  const bySpine = (p: typeof pose, size: Vec3) => {
    const { out, up, at } = spineOf(p, size), across = acrossOf(out, up);
    return pinch(at, out, up, across, size);
  };
  /** A book held at its end `at` (out of it `out`, up it `up`) between his thumb and his fingers: his palm against the
   *  board `across` it (half a palm's thickness off it), his fingers flat along that board from the end toward its
   *  middle, his knuckles `PINCH.on` onto it, his wrist out past the end where that puts them, at `PINCH.up` of the way
   *  up it from its middle. Solved from the book's own place and size, as a person takes one by its spine: posed by a
   *  fixed aim beside it, his hand hung off it at some shelves and went into it at others, from play ("have him grab
   *  from other side of book"); closed round its spine as round a handle, his fingers went on round into the book. */
  /** his hand's pinch of a book `size` (`Pinch`: where its end lies across his hand), as `pinch` aims it */
  const pinchOf = (size: Vec3): Pinch => ({ board: PINCH.palm, thick: size.x, end: KNUCKLES.out - PINCH.on + PINCH.thumb * Math.tan(PINCH.slant), slant: PINCH.slant, at: PINCH.thumb, over: PINCH.over });
  /** his pinch of a book opened `open` of the way, off its boards: as his hand comes onto it or leaves it (open on a rest
   *  curl, his fingers went 35 mm through it either way). The book isn't in his hand by it. (`lying`: on another, his
   *  thumb along its spine) */
  const openPinch = (size: Vec3, open: number, lying = false): Pinch => {
    const shut = pinchOf(size);
    const board = lerp(shut.board, OPENED.board, open);
    loosened = { ...shut, spine: lying ? 1 : 0, board, thick: shut.thick + shut.board - board, open: OPENED.thumb * open };
    return loosened;
  };
  const pinch = (at: Vec3, out: Vec3, up: Vec3, across: Vec3, size: Vec3) => {
    const level = at.clone().addScaledVector(across, size.x / 2 + PINCH.palm).addScaledVector(up, Math.min(size.y * PINCH.up, size.y / 2 - PINCH.top));
    // (his fingers slanted up along the board, as his forearm rises to it: level at a spine close before his chest, his
    // wrist was bent 80 degrees to its side. The same however he holds it: the book is in his hand, and turns with it)
    const fingers = out.clone().multiplyScalar(-Math.cos(PINCH.slant)).addScaledVector(up, Math.sin(PINCH.slant));
    const wrist = level.addScaledVector(fingers, PINCH.on - KNUCKLES.out);
    return aim(wrist, across.clone().negate(), fingers);
  };
  /** the side of a book's end his right hand is on, the book's own way across: at the shelf, the book's right side (his
   *  palm to its right board, his thumb round onto its left), and so, the book turned in his hand to face him with its
   *  spine to his right, behind it (his fingers behind, his thumb on its front cover). Always one side of the book
   *  however it turns, from his right and front: on its left side at the shelf, as the spine came round to his right
   *  his hand's side was the way across his left left nothing of, and turned over there in a frame, the book upside
   *  down in it (from play: "rework how he holds the book") */
  const acrossOf = (out: Vec3, up: Vec3) => {
    const own = new Vec3().crossVectors(up, out).normalize();
    // (a book lying flat has neither side that way: its upper, or his hand went over and under it by a rounding)
    return own.dot(fwd().sub(left()).add(new Vec3(0, 0.1, 0))) < 0 ? own.negate() : own;
  };

  /** The book in `slot` taken off its shelf as a reader takes one: a finger hooked over its top tips it out of the row,
   *  his hand goes round its spine, it's drawn out and brought before him in both hands. Taken by its top alone and slid
   *  out flat, from play: "that's not how you grab a book". */
  function* take(slot: Slot): Generator<void, void, void> {
    pass();
    doing = 'taking a book from the shelf';
    look(spine(slot, 0));
    act.grip = HOOK.grip;
    const stood = standsOut(room.shelves, slot), p = { at: slot.at.clone().addScaledVector(slot.out, stood), turn: slot.turn.clone() };
    act.pinchR = null;
    if (me.p.distanceTo(stoodBack(slot)) > 0.05) yield* over(0.7, stepping(stoodBack(slot)));
    const stepIn = stepping(atReach(slot));
    yield* over(AT_SHELF.reach, (k) => {
      const inward = clamp((k - 0.4) / 0.6, 0, 1);
      stepIn(inward);
      // (his hand slanted further up while it's close before him, his forearm upright under it then)
      const off = 1 - smooth(inward);
      act.handR = onTop(p, slot.size, HOOK.raised * off);
      act.handR.at.addScaledVector(dirWorld(slot.out), HAND_CLEAR * off);
      act.reachR = clamp(k / 0.6, 0, 1);
    });
    // (the book itself: its look the shelf's, in his hand where it stood)
    const mat = (room.held.material as Material[])[0] as LitMaterial;
    dressAs(mat, slot);
    if (roundsPlant.otherBook) mat.color.setRGB(1, 1, 1);
    room.held.scale.copy(slot.size);
    shown.held = true;
    carried = room.held;
    setOut(room.shelves, slot, 0);
    showSlot(slot, false);
    gaps.push(slot);
    out = { mesh: room.shelves[slot.shelf].mesh, pages: room.shelves[slot.shelf].pages, index: slot.index, page: room.shelves[slot.shelf].offset + slot.index, matrix: room.shelves[slot.shelf].matrices[slot.index].clone() };
    putCarried(p);
    // (tipped out: turned on its bottom's front edge, its top coming out of the row)
    const up = new Vec3(0, 1, 0), axis = new Vec3().crossVectors(up, slot.out).normalize();
    const pivot = slot.at.clone().addScaledVector(slot.out, slot.size.z / 2).addScaledVector(up, -slot.size.y / 2);
    const tipped = (angle: number, outBy: number, over = 0) => {
      const q = new Quat().setFromAxisAngle(axis, angle);
      p.turn.copy(q).multiply(slot.turn);
      p.at.copy(slot.at).sub(pivot).applyQuaternion(q).add(pivot).addScaledVector(slot.out, outBy).addScaledVector(up, over);
      putCarried(p);
    };
    // (as far as the shelf over it lets its back's top corner rise: a tall book went 5 cm into it)
    const spare = slot.over - DRAW.over - TIP.spare;
    let tip = TIP.most;
    const rises = (angle: number) => slot.size.z * Math.sin(angle) - slot.size.y * (1 - Math.cos(angle));
    // (and his fingers lying back over its top, under that shelf too)
    while (tip > 0 && Math.max(rises(tip), TIP.fingers.back * Math.sin(tip) + TIP.fingers.over) > spare) tip = Math.max(0, tip - 0.01);
    // (and drawn by it out over the shelf's lip, he a step back with it, till his hands have room on it)
    const ahead = toHand(slot), step = stepping(drawnFrom(slot));
    yield* over(AT_SHELF.tip, (k) => {
      step(clamp((k - 0.25) / 0.75, 0, 1));
      // (stood on its foot again as it comes: held tipped till his hands had it, it hung half off the shelf on nothing)
      const leans = tip * smooth(clamp(k / 0.35, 0, 1)) * (1 - smooth(clamp((k - 0.4) / 0.5, 0, 1)));
      tipped(leans, Math.max(stood, ahead * smooth(clamp((k - 0.25) / 0.75, 0, 1))), DRAW.over * smooth(clamp(k / 0.35, 0, 1)));
      act.handR = onTop(p, slot.size);
      // (his left to its side once it's out of the row: before, his hand went to it through the shelf's edge)
      // (and from before the case: straight up from his side, his fingertips grazed the shelf's edge)
      act.reachL = clamp((k - 0.4) / 0.6, 0, 1);
      act.handL = steadied(p, slot.size, STEADY.comes * (1 - smooth(clamp((k - 0.8) / 0.2, 0, 1))));
      act.handL.at.addScaledVector(dirWorld(slot.out), HAND_CLEAR * (1 - act.reachL));
    });
    // (his hand round its spine as it leans out, closing on it as it gets there: closed as it set off over its top, his
    // fingers curled into the book on the way)
    // (and still a moment, his hand closed on it, before he draws it: drawn at once, he took it with his fingers 2 mm in it)
    yield* over(BEAT.grasp * 2, (time) => {
      const k = clamp(time * 1.25, 0, 1);
      tipped(0, ahead, DRAW.over);
      act.grip = k < 1 ? lerp(HOOK.grip, GRIP_SHUT * 0.99, smooth(clamp((k - 0.1) / 0.5, 0, 1))) : GRIP_SHUT;
      // (turned to its spine first, then brought down to it, kept out off the book on the way: turned as it came, his
      // fingers pointed into the book half the way; and kept less far out, they went up through the shelf over it)
      const from = onTop(p, slot.size), to = bySpine(p, slot.size), turned = mixAim(from, to, smooth(clamp(k / 0.7, 0, 1)));
      const out = new Vec3(0, 0, 1).applyQuaternion(p.turn);
      turned.at.copy(from.at).lerp(to.at, smooth(clamp((k - 0.25) / 0.75, 0, 1))).addScaledVector(dirWorld(out), 0.06 * Math.sin(Math.PI * k));
      act.handR = turned;
      act.handL = steadied(p, slot.size);
      act.pinchR = k > 0.5 ? pinchOf(slot.size) : null;
    });
    // (drawn clear)
    yield* over(BEAT.pull * 0.7, (k) => {
      tipped(0, lerp(ahead, DRAW.out, smooth(k)), DRAW.over);
      act.handL = steadied(p, slot.size);
      act.handR = bySpine(p, slot.size);
      act.pinchR = pinchOf(slot.size);
    });
    act.grip = GRIP_SHUT;
    const from = { at: p.at.clone(), turn: p.turn.clone() }, to = { at: new Vec3(), turn: new Quat() };
    // (his left hand from its side to under its foot before it goes anywhere, his right having it by its spine a moment:
    // gone round as the book came to him, it came on the fingers of one hand, the other hanging a hand's breadth under it)
    yield* over(AT_SHELF.under, (k) => {
      holdPose(to);
      putCarried(p);
      act.handR = bySpine(p, slot.size);
      act.pinchR = pinchOf(slot.size);
      roundIt(p, to.turn, slot.turn, slot.size, 1 - clamp(k / 0.8, 0, 1));
    });
    // (and the rest of his step back, with a deep one)
    const back = me.p.distanceTo(stoodBack(slot)) > 0.005 ? stepping(stoodBack(slot)) : null;
    yield* over(AT_SHELF.lift, (k) => {
      back?.(k);
      holdPose(to);
      p.at.copy(from.at).lerp(to.at, smooth(k));
      p.turn.copy(from.turn).slerp(to.turn, smooth(clamp((k - ROUND.turns) / (1 - ROUND.turns), 0, 1)));
      putCarried(p);
      const spineAim = bySpine(p, slot.size);
      handsOn(p, slot.size, 1);
      underIt(p, to.turn, slot.size);
      act.handR = mixAim(spineAim, act.handR!, smooth(clamp(k * 2, 0, 1)));
      look(p.at);
    });
  }

  /** how far ahead of him, the way he faces, the nearest thing he'd walk into stands (m) */
  const clearAhead = () => {
    const ahead = new Vec2(Math.sin(me.yaw), Math.cos(me.yaw));
    let clear = Infinity;
    for (const o of room.obstacles) {
      if (o === body || o.aloft) continue;
      const by = new Vec2(o.x, o.z).sub(me.p), on = by.dot(ahead);
      if (on > 0 && Math.abs(by.x * ahead.y - by.y * ahead.x) < o.r + CLOSE_BY.wide) clear = Math.min(clear, on - o.r);
    }
    return clear;
  };
  /** a closed book carried before his chest: standing, its spine to his right and nearer him, its top tipped from him, its
   *  bottom in his left palm and its front on his right (`size` a shelf's book's: thick, tall, deep). Held out before him
   *  flat in both hands as he walked, it looked carried on a tray, from play; upright and square to him at his waist, his
   *  right hand was folded 70 to 90 degrees up its front from a level forearm, as if his wrist were broken, from the PR's
   *  review. */
  const cradlePose = (out: typeof pose, size: Vec3, square = 0) => {
    const f = fwd(), l = left(), turned = lerp(CARRY.turned, CLOSE_BY.turned, square);
    const faces = f.clone().multiplyScalar(Math.cos(turned)).addScaledVector(l, -Math.sin(turned));
    out.at.set(me.p.x, CARRY.high * tall, me.p.y).addScaledVector(f, CARRY.ahead + size.x / 2).addScaledVector(l, -0.03);
    const y = new Vec3(0, Math.cos(CARRY.tilt), 0).addScaledVector(faces, Math.sin(CARRY.tilt));
    const x = faces.addScaledVector(y, -faces.dot(y)).normalize();
    out.turn.setFromRotationMatrix(new Mat4().makeBasis(x, y, new Vec3().crossVectors(x, y)));
    return out;
  };
  /** his hands on a book carried against his chest (`size` as `cradlePose` has it): his right still pinching its spine,
   *  its bottom in his left palm. Its bottom in his right palm, his right hand went from the spine to under it while
   *  the book was in that hand, and the book followed it down */
  const cradleHands = (p: typeof pose, size: Vec3) => {
    act.handR = bySpine(p, size);
    act.pinchR = pinchOf(size);
    act.pinchL = null;
    act.handL = underBottom(goingOn(p), size);
    act.reachL = act.reachR = 1;
    act.grip = GRIP_SHUT;
  };
  /** his left hand under a book on its way flat: palm up under all of it, whichever way it's turned, his fingers in under
   *  it ahead and to his right, as his forearm comes (square across it, his hand was square to his forearm; laid along its
   *  lower board as that turned, it was folded 74 degrees down) */
  const underBoard = (p: typeof pose, size: Vec3) => {
    // (tipped `BEAR.tips` of the way to the board as that turns flat: level all the while, it met the book's low corner
    // alone, a hand's breadth under the rest of it)
    const board = new Vec3(1, 0, 0).applyQuaternion(p.turn);
    const up = new Vec3(0, 1, 0).lerp(board.y < 0 ? board.negate() : board, BEAR.tips).normalize();
    const fingers = left().negate().addScaledVector(fwd(), BEAR.ahead);
    fingers.addScaledVector(up, -fingers.dot(up)).normalize();
    // (under the edge that's lowest as it turns: under its middle, his palm was 10 cm off it halfway, the book turning
    // upright on nothing)
    const rests = p.at.clone();
    let low = 0;
    for (const i of [0, 1, 2]) {
      const side = new Vec3().setComponent(i, 1).applyQuaternion(p.turn), rise = side.dot(up), half = size.getComponent(i) / 2;
      low += Math.abs(rise) * half;
      // (not by so little as a book is tipped as it's put down: led under its far edge by that, his fingers were 10 mm in
      // the stack)
      const leans = Math.sign(rise) * Math.max(0, Math.abs(rise) - RESTS.still);
      rests.addScaledVector(side, -half * clamp(leans / BEAR.edge, -1, 1));
    }
    rests.addScaledVector(up, p.at.clone().sub(rests).dot(up) - low);
    const wrist = rests.addScaledVector(up, -PALM_UNDER - BEAR.low).addScaledVector(fingers, -BEAR.back);
    // (his fingers up against it, his wrist lower: level with them, his cuff was 11 mm in the board's edge)
    const slope = BEAR.low / EDGE.hand, rising = fingers.clone().addScaledVector(up, slope).normalize();
    return { fingers: dirWorld(rising), aim: flatOn(wrist, up.clone().addScaledVector(fingers, -slope).normalize(), rising) };
  };
  /** his left hand's fingers in under a lying book by its spine (`EDGE`), `drawn` of the way out from there */
  const underSpine = (p: typeof pose, size: Vec3, drawn: number) => {
    const axis = (i: number) => new Vec3().setComponent(i, 1).applyQuaternion(p.turn);
    const spine = axis(2), up = axis(0), aside = axis(1);
    if (up.y < 0) up.negate();
    if (aside.dot(left()) < 0) aside.negate();
    const edge = p.at.clone().addScaledVector(spine, size.z / 2).addScaledVector(up, -size.x / 2).addScaledVector(aside, size.y * EDGE.aside);
    const fingers = spine.clone().negate().addScaledVector(aside, -EDGE.right).normalize();
    const wrist = edge.clone().addScaledVector(up, -PALM_UNDER).addScaledVector(fingers, EDGE.in - EDGE.hand - EDGE.out * drawn);
    return { aim: flatOn(wrist, up, fingers), flat: { at: toWorld(edge), normal: dirWorld(up.clone().negate()) } };
  };
  /** His hands on a book on its way between his chest and the stack, `down` of the way there: his right on its spine all
   *  along; his left goes from under its foot to under its lower board as it turns flat, then back to under its spine's side
   *  (`EDGE`), and is `drawn` out from there once its fore-edge is down. Under its foot it stays as at his chest (`held`:
   *  the book's turn there): turned with the book, his hand was folded 80 degrees over. */
  const layingHands = (p: typeof pose, held: Quat, size: Vec3, down: number, drawn = 0, next = goingOn(p)) => {
    cradleHands(p, size);
    act.handL = underBottom(next, size, held);
    const under = clamp((down - BEAR.from) / (BEAR.on - BEAR.from), 0, 1);
    if (!under) return;
    act.flatL = null;
    const board = underBoard(next, size);
    act.handL = mixAim(act.handL!, board.aim, smooth(under));
    // (round the corner between them: straight from the one to the other, his fingertips were 11 mm in a tome's)
    act.handL.at.y -= BEAR.round * Math.sin(Math.PI * smooth(under));
    const toEdge = smooth(clamp((down - EDGE.from) / (EDGE.to - EDGE.from), 0, 1));
    if (!toEdge) return;
    // (by where his right hand has it: led by the beat's own path, his fingertips came up through its board as it rose)
    const edge = underSpine(goingOn(p), size, drawn);
    act.handL = mixAim(act.handL!, edge.aim, toEdge);
    if (toEdge < 1 || drawn > 0) return;
    act.flatL = edge.flat;
    boardsAt.L = tick;
  };
  /** His hands on a book as he takes it up from the stack: as he lays one there, but his left waits beside it, and is under
   *  it as soon as there's room (let down, it went to his hip and back, the book hung from his right hand). Led by the beat's
   *  own path, twice as far ahead of the book as `UNDER.leads`: led by that, a fingertip was 11 mm up in it by his chest. */
  const takingUp = (p: typeof pose, size: Vec3, down: number, drawn = 0) =>
    layingHands(p, cradlePose({ at: new Vec3(), turn: new Quat() }, size).turn, size, down, drawn, p);
  /** `p` on its way between where he holds a book (`held`, `down` 0) and where it lies on the stack (`lying`, 1), either
   *  way: over the stack, and turned flat before it's down. Straight there, turning all the way, its low corner went
   *  through the book under it. It comes down on its fore-edge, its spine's side up yet (`RESTS`). */
  const layWay = (p: typeof pose, held: typeof pose, lying: typeof pose, size: Vec3, down: number) => {
    const way = smooth(down);
    p.at.copy(held.at).lerp(lying.at, way);
    p.at.y += BEAR.over * Math.sin(Math.PI * way);
    p.turn.copy(held.turn).slerp(lying.turn, smooth(clamp(down / FLAT_BY, 0, 1)));
    tipUp(p, size, smooth(clamp((down - RESTS.from) / (1 - RESTS.from), 0, 1)));
  };
  /** The book `p` tipped about its fore-edge's lower line, its spine's side `by` of `RESTS.rise` up. */
  const tipUp = (p: typeof pose, size: Vec3, by: number) => {
    const along = new Vec3(0, 1, 0).applyQuaternion(p.turn), thick = new Vec3(1, 0, 0).applyQuaternion(p.turn);
    const spine = new Vec3(0, 0, 1).applyQuaternion(p.turn);
    const edge = p.at.clone().addScaledVector(spine, -size.z / 2).addScaledVector(thick, -Math.sign(thick.y) * size.x / 2);
    // (about its long side, the way that takes its spine up)
    const angle = Math.asin(RESTS.rise * by / size.z) * Math.sign(new Vec3().crossVectors(along, spine).y);
    const turn = new Quat().setFromAxisAngle(along, angle);
    p.at.sub(edge).applyQuaternion(turn).add(edge);
    p.turn.premultiply(turn);
  };
  /** His thumb out from under the book `p` he puts down (`lying`: where it lies), `k` of the way: along its spine first,
   *  under it yet, then up beside it as that comes down on the stack. Backwards as he takes one up. */
  const thumbOut = (p: typeof pose, lying: typeof pose, size: Vec3, held: Quat, k: number, outBy = RESTS.thumb) => {
    p.at.copy(lying.at);
    p.turn.copy(lying.turn);
    tipUp(p, size, 1 - smooth(k));
    putCarried(p);
    layingHands(p, held, size, 1, smooth(clamp(k / RESTS.drawn, 0, 1)), p);
    act.pinchR = { ...pinchOf(size), spine: Math.min(1, k / outBy) };
  };
  /** A step of his to `to`, taken over a beat of what his hands do (`k` of it). */
  const stepping = (to: Vec2) => {
    const from = me.p.clone();
    stepsTo = to;
    return (k: number) => {
      me.p.copy(from).lerp(to, smooth(k));
      act.walk = k < 1 ? 0.15 * Math.sin(Math.PI * k) : 0;
    };
  };
  /** how far a book `size` in `slot` goes out till its spine is at its case's front (one kept and shelved stands with its
   *  middle where the slot's was). Taken for as far in as every other, one round the wall's post was left on the shelf's
   *  edge with two thirds of it out */
  const toFront = (slot: Slot, size = slot.size) => Math.max(0, slot.front + (slot.size.z - size.z) / 2);
  /** how far out his hands take its spine and its boards, and leave them on its way in, its foot still on the shelf: taken
   *  in the case, his wrist was in it too, and his forearm through the shelf's edge */
  const toHand = (slot: Slot, size = slot.size) => toFront(slot, size) + Math.min(HANDS_ROOM.most, size.z * HANDS_ROOM.share);
  /** where a book is held before its gap (`into`), clear of the case and over the shelf's lip */
  const beforeGap = (slot: Slot, into: Vec3) =>
    into.clone().addScaledVector(slot.out, DRAW.out).add(new Vec3(0, DRAW.over, 0));
  /** `p` pushed from `front` into its gap, `k` of the way: over the lip, then down onto the shelf. */
  const intoGap = (p: typeof pose, front: Vec3, into: Vec3, k: number) => {
    p.at.copy(front).lerp(into, smooth(k));
    p.at.y = lerp(front.y, into.y, smooth(clamp((k - 0.68) / 0.32, 0, 1)));
  };
  /** `p` on its way from where he holds a book (`held`) to before its place on a shelf (`front`), `k` of the way: at the
   *  shelf's height first, then toward it. Both at once, its foot went through the board's edge. */
  const shelfWay = (p: typeof pose, held: typeof pose, front: typeof pose, k: number) => {
    p.at.copy(held.at).lerp(front.at, smooth(k));
    p.at.y = lerp(held.at.y, front.at.y, smooth(clamp(k / RAISED.up, 0, 1)));
    p.turn.copy(held.turn).slerp(front.turn, smooth(k));
  };
  /** his right hand's fingertips on a book's spine, palm down (palm to its side, his wrist was bent 74 degrees to its own
   *  side, as his forearm rises to it) */
  const onSpine = (p: typeof pose, size: Vec3) => {
    const { out, up, at } = spineOf(p, size);
    return reaching(at.addScaledVector(up, size.y * PUSH_AT), out, up, TIPS);
  };
  /** His left hand flat on the left board of a book that stands at the shelf: it steadies it as his right hand goes from
   *  its top round to its spine (left by itself then, it stood tipped half off the shelf), and as his right has it alone. */
  const steadied = (p: typeof pose, size: Vec3, off = 0): HandAim => {
    const { out, up, at } = spineOf(p, size), across = acrossOf(out, up);
    // (still `off` it, its fingers as flat as on it)
    at.addScaledVector(across, -off);
    const fingers = out.clone().multiplyScalar(-Math.cos(STEADY.slant)).addScaledVector(up, Math.sin(STEADY.slant));
    const board = at.addScaledVector(across, -size.x / 2).addScaledVector(up, -size.y * STEADY.low - Math.max(0, STEADY.short - size.y) / 2);
    act.flatL = { at: toWorld(board), normal: dirWorld(across.clone().negate()) };
    boardsAt.L = tick;
    const tips = board.clone().addScaledVector(out, -STEADY.in).addScaledVector(across, -STEADY.palm);
    return flatOn(tips.addScaledVector(fingers, -STEADY.long), across, fingers);
  };
  /** His left hand under a book's foot on its way to or from a shelf, as he holds it before him (`held`: its turn there),
   *  its foot square to his palm however it leans now (kept to how it leant before him, his hand was folded 74 degrees at a
   *  high shelf, and his little finger was 12 mm up in its foot on the way there; turned with it too, his fingers pointed
   *  back at him under it). */
  const underIt = (p: typeof pose, held: Quat, size: Vec3): HandAim => {
    const up = new Vec3(0, 1, 0), next = goingOn(p);
    const stands = new Quat().setFromUnitVectors(up.clone().applyQuaternion(held), up.clone().applyQuaternion(next.turn));
    act.handL = underBottom(next, size, stands.multiply(held));
    return act.handL;
  };
  /** His left hand on its way from under a book's foot to flat on its left board, `k` of it, as it stands before the
   *  shelf (`standing`), wide of the book: straight from the one to the other, it went through its corner. */
  const roundIt = (p: typeof pose, held: Quat, standing: Quat, size: Vec3, k: number): void => {
    const foot = underIt(p, held, size), footFlat = act.flatL, there = { at: p.at, turn: standing };
    const way = smooth(k), wide = Math.sin(Math.PI * way);
    const { out, up } = spineOf(there, size), side = steadied(there, size, STEADY.comes * (1 - smooth(clamp((way - 0.7) / 0.3, 0, 1))));
    const across = dirWorld(acrossOf(out, up)), rest = side.at.clone().sub(foot.at), beside = rest.dot(across);
    rest.addScaledVector(across, -beside);
    act.handL = mixAim(foot, side, smooth(clamp((way - ROUND.turned) / (1 - ROUND.turned), 0, 1)));
    act.handL.at.copy(foot.at)
      .addScaledVector(across, beside * smooth(clamp(way / ROUND.out, 0, 1)) - STEADY.wide * wide)
      .addScaledVector(rest, smooth(clamp((way - ROUND.up) / (1 - ROUND.up), 0, 1)));
    act.handL.at.y -= ROUND.low * wide * (1 - way);
    if (k < 0.8) act.flatL = k > 0 ? null : footFlat;
  };
  /** The book in his hand put into its gap (`into`) from before it (`front`): by its spine onto
   *  the shelf, then his fingers off it, drawn back and round to its spine, and pushed home by their tips, he a step in
   *  with it. */
  function* pushHome(slot: Slot, p: typeof pose, front: Vec3, into: Vec3, size: Vec3): Generator<void, void, void> {
    const edge = into.clone().addScaledVector(slot.out, toHand(slot, size)).setY(front.y);
    // (his left hand stays where it is as the book goes in over it and the shelf has its foot, then goes down off it and
    // out to his own side while his right goes round to its spine: brought up to its side first, it left the book on his
    // right hand's fingers all the way to the shelf)
    const under = act.handL!, foot = act.flatL!, away = dirWorld(slot.out), outward = dirWorld(acrossOf(slot.out, new Vec3(0, 1, 0)).negate());
    let gone = 0;
    const leaves = () => {
      gone = Math.min(1, gone + dt / AT_SHELF.leaves);
      const down = smooth(clamp((gone - 0.25) / 0.25, 0, 1)), off = smooth(clamp((gone - 0.35) / 0.4, 0, 1));
      act.handL = { ...under, at: under.at.clone().addScaledVector(outward, STEADY.leaves * off).addScaledVector(away, STEADY.leaves * off) };
      act.handL.at.y -= STEADY.drops * down;
      act.flatL = down < 0.2 ? foot : null;
      act.reachL = 1 - clamp((gone - 0.4) / 0.6, 0, 1);
    };
    yield* over(BEAT.push * 0.8, (k) => {
      p.at.copy(front).lerp(edge, smooth(k));
      putCarried(p);
      act.handR = bySpine(p, size);
      act.pinchR = pinchOf(size);
      leaves();
    });
    // (held till the shelf has it: his hands are a few frames behind the beat, and it was let go of with half of it out)
    yield* over(AT_SHELF.has, () => { putCarried(p); leaves(); });
    const held = bySpine(p, size), tips = onSpine(p, size), way = tips.at.clone().sub(held.at), off = dirWorld(slot.out);
    const back = off.multiplyScalar(way.dot(off)), round = way.sub(back);
    // (its pinch opened first and kept so till it's off the book)
    yield* over(BEAT.push * 1.2, (k) => {
      putCarried(p);
      const turned = smooth(clamp((k - 0.45) / 0.55, 0, 1));
      act.handR = mixAim(held, tips, turned);
      act.handR.at.copy(held.at).addScaledVector(back, smooth(clamp((k - 0.22) / 0.4, 0, 1))).addScaledVector(round, turned);
      act.handR.at.addScaledVector(dirWorld(slot.out), OPENED.swing * Math.sin(Math.PI * smooth(clamp((k - 0.22) / 0.78, 0, 1))));
      act.pinchR = k < 0.55 ? openPinch(size, smooth(clamp(k / 0.2, 0, 1))) : null;
      act.grip = k < 0.55 ? GRIP_OPEN : 0;
      leaves();
    });
    act.reachL = 0;
    const step = stepping(atReach(slot)), led = { at: p.at.clone(), turn: p.turn.clone() };
    const takes = BEAT.push * PUSH.takes;
    yield* over(takes, (k) => {
      step(k);
      // (his fingertips where the book will be as his arm gets there, less and less as it catches up)
      intoGap(led, edge, into, Math.min(1, k + PUSH.leads * (1 - k) / takes));
      intoGap(p, edge, into, k);
      putCarried(p);
      act.handR = onSpine(led, size);
    });
  }
  /** His hands let go of a book he's put down (`p`): his right drawn back off its spine, then lowered. Lowered from where it
   *  held it, it went through the shelf's edge, or the book's corner. */
  function* letGo(p: typeof pose, held: HandAim, by: number, each: (k: number) => void, pinched?: Vec3): Generator<void, void, void> {
    const back = dirWorld(new Vec3(0, 0, 1).applyQuaternion(p.turn));
    // (off a book he held by its spine (`pinched`, its size) his fingers open first, and stay so till they're past it: at
    // rest at once, one came out through its pages as his hand drew back)
    const opens = pinched ? LETS.opens : 0;
    yield* over(pinched ? LETS.takes : BEAT.release, (k) => {
      act.handR = { ...held, at: held.at.clone().addScaledVector(back, by * smooth(clamp((k - opens) / (0.55 - opens / 2), 0, 1))) };
      if (pinched) {
        act.pinchR = k < LETS.past ? openPinch(pinched, smooth(clamp(k / opens, 0, 1)), true) : null;
        act.grip = k < LETS.past ? GRIP_OPEN : 0;
      }
      act.reachR = 1 - clamp((k - 0.4 - opens) / (0.6 - opens), 0, 1);
      act.reachL = Math.min(act.reachL, 1 - smooth(k));
      each(k);
    });
  }
  /** each hand's aim taken `t` of the way from `from`'s to the one it has now */
  const blendHands = (from: { L: HandAim; R: HandAim }, t: number) => {
    act.handL = mixAim(from.L, act.handL!, t);
    act.handR = mixAim(from.R, act.handR!, t);
  };
  /** A book in his hands brought from where it is (`p`, moved) to against his chest. */
  function* toCradle(p: typeof pose, size: Vec3): Generator<void, void, void> {
    const from = { at: p.at.clone(), turn: p.turn.clone() }, to = { at: new Vec3(), turn: new Quat() };
    // (his hands from where they held it, mixed over to holding it to him: set there at once, his left turned 30 degrees
    // in a frame)
    const held = { L: act.handL, R: act.handR };
    yield* over(BEAT.cradle, (k) => {
      cradlePose(to, size);
      p.at.copy(from.at).lerp(to.at, smooth(k));
      p.turn.copy(from.turn).slerp(to.turn, smooth(k));
      putCarried(p);
      cradleHands(p, size);
      if (held.L && held.R) blendHands({ L: held.L, R: held.R }, smooth(k));
    });
  }

  /** Turned to `yaw` with the book held before him. */
  function* turnHolding(slot: Slot, yaw: number): Generator<void, void, void> {
    const p = { at: new Vec3(), turn: new Quat() };
    yield* turnTo(yaw, () => {
      holdPose(p);
      putCarried(p);
      handsOn(p, slot.size, 1);
      look(p.at);
    });
  }

  /** The book in his hands looked over (turned this way and that), then opened and read a while, and closed. */
  function* inspectAndRead(slot: Slot, reading?: number): Generator<void, void, void> {
    pass();
    doing = 'looking a book over';
    const p = { at: new Vec3(), turn: new Quat() };
    yield* over(BEAT.inspect, (k) => {
      // (turned on his left palm, about its own upright through its bottom where his palm is: his right wrist turns it,
      // the book in his hand; rocked about his line of sight, it swung his right hand round its middle in the air)
      holdPose(p);
      const y = new Vec3(0, 1, 0).applyQuaternion(p.turn), z = new Vec3(0, 0, 1).applyQuaternion(p.turn);
      const pivot = p.at.clone().addScaledVector(y, -slot.size.y / 2).addScaledVector(z, -slot.size.z * UNDER.from / 2);
      const round = Math.sin(k * Math.PI * 2);
      const q = new Quat().setFromAxisAngle(y, (round > 0 ? LOOK_TURN.out : LOOK_TURN.in) * Math.min(1, (LOOK_TURN.deep / slot.size.z) ** 2) * round * smooth(Math.min(1, k * 4)));
      p.at.sub(pivot).applyQuaternion(q).add(pivot).addScaledVector(fwd(), LOOK_TURN.off * Math.max(0, -round));
      p.turn.premultiply(q);
      putCarried(p);
      handsOn(p, slot.size, 1);
      look(p.at);
    });
    doing = 'opening a book';
    const r = { at: new Vec3(), turn: new Quat() };
    // (the open book the very book he took, opened, and his hands on it as it's sized)
    const { colours, offset, mesh } = room.shelves[slot.shelf];
    room.openAs(slot.size, colours[slot.index], offset + slot.index, (mesh.material as LitMaterial).map);
    /** how far its boards go from its hinge, and how far its hinge is behind its middle (m) */
    const boards = slot.size.z * (1 - SPINE_OUT), hinged = slot.size.z / 2 - slot.size.z * SPINE_OUT;
    const open = OPEN_SIZE.clone().multiply(openScale(room.openHeld));
    const bookHands = { L: newBookHand(), R: newBookHand() };
    /** his hands under the open book at `r`: his left palm behind its spine low down, his right behind its right
     *  board, his fingers flat up the boards (curled, they came through its pages, from play), `behind` the book's
     *  origin (m: its cover's underside is `OPEN_UNDER` under it; aimed 1.7 cm behind, his palms were in its cover and
     *  pages, his fingers up through them by the gutter and his forearm's linen lying along it, from play: "fingers go
     *  through the book") */
    const readHands = (q: typeof r, behind: number) => {
      const y = new Vec3(0, 1, 0).applyQuaternion(q.turn);
      // (each hand square to the board, its fingers each laid along its back (`layFlat`): a hand at rest curls a
      // little, and its fingers rose 2 cm over their length into the pages; tipped back off the board by one rest curl
      // for all, their tips went up to 9 mm into its cover and stood 4.7 cm off it. The hold is a hero's too, in the
      // library's study: models/bookHold.ts)
      openBookHands(q.at, q.turn, open, behind, bookHands, as.reader?.hand ?? 0);
      act.handL = aim(bookHands.L.wrist, bookHands.L.palm, bookHands.L.fingers);
      act.handR = aim(bookHands.R.wrist, bookHands.R.palm, bookHands.R.fingers);
      act.reachL = act.reachR = 1;
      act.grip = 0;
      // (the cover's underside, its face toward his hands)
      act.flatL = act.flatR = { at: toWorld(q.at.clone().addScaledVector(y, -OPEN_UNDER)), normal: dirWorld(y.clone().negate()) };
      boardsAt.L = boardsAt.R = tick;
      // (the open book under his hands: no pinch on the shut one; kept, his hold was taken again as he read)
      act.pinchL = act.pinchR = null;
    };
    // (opened: his left hand round behind the shut book, his right from its spine onto its cover, the cover turned over
    // by it, and the open book brought up to read)
    const shut = holdPose({ at: new Vec3(), turn: new Quat() });
    /** the open book where the shut one at `shut` opens to: its pages to him, its spine up and down, its cover's
     *  underside where the shut one's back board is, so his hands round behind the shut book lie on the open one's
     *  cover as it opens. Opened in the shut one's own turn, its pages faced up, his hands round behind it were laid on
     *  a plane through the shut book, his fingers 44 mm into it. Its left half is where the shut book is, its
     *  spine at the shut one's */
    const opened = (q: typeof pose, out: typeof pose) => {
      out.turn.copy(q.turn).multiply(OPEN_FROM_SHUT);
      out.at.copy(q.at).addScaledVector(new Vec3(1, 0, 0).applyQuaternion(q.turn), slot.size.x / 2 - OPEN_UNDER)
        .addScaledVector(new Vec3(0, 0, 1).applyQuaternion(q.turn), hinged);
      return out;
    };
    const first = { at: new Vec3(), turn: new Quat() };
    // (raised to where he reads as his hands go round behind it: held low there, they folded 71 degrees up from level
    // forearms)
    const raised = (k: number) => {
      holdPose(shut);
      if (!as.reader) shut.at.y += (READ_UP + readOff.up + SWING.up) * smooth(k);
      // (and over to his left, its spine before him, for its other half to open out to his right)
      shut.at.addScaledVector(left(), (slot.size.z / 2) * smooth(k));
      // (and held further out before he opens it, brought in again once it's open: its half came round through his coat's
      // lapel, and held out only as it swung, his fingers went into its cover as it came back to him)
      shut.at.addScaledVector(fwd(), (SWING.ahead + Math.max(0, slot.size.x - SWING.thick)) * smooth(k));
      return shut;
    };
    /** his right hand off the shut book's spine to its side, `e` of the way, its pinch opened as it goes (closed, his
     *  fingertips came 5 mm into the book as it was lowered) */
    const offSpine = (e: number) => {
      act.handR = bySpine(shut, slot.size);
      act.handR.at.addScaledVector(dirWorld(spineOf(shut, slot.size).out), OPEN_SLIDE * e);
      act.pinchR = openPinch(slot.size, smooth(clamp(e * 1.3, 0, 1)));
      act.flatR = null;
    };
    /** the shut book raised `up` of the way, his right hand holding it by its spine as his left goes `k` of the way from
     *  under its foot to behind its back board. Let go of by both at once, it stayed up on nothing. */
    const leftBehind = (k: number, up = k) => {
      raised(up);
      putCarried(shut);
      readHands(opened(asHeld(shut), first), OPEN_UNDER + PALM_UNDER + 0.012);
      const behind = act.handL!, board = act.flatL!;
      handsOn(shut, slot.size, 1);
      // (back past its back board before it rises behind it: straight from under it to behind it, its fingers swept
      // through the book's bottom corner, 15 mm into it)
      const under = act.handL!, past = { ...under, at: under.at.clone().addScaledVector(dirWorld(new Vec3(1, 0, 0).applyQuaternion(shut.turn)), slot.size.x + OPEN_BACK).addScaledVector(dirWorld(new Vec3(0, 1, 0)), -READS.dip) };
      if (k > 0) act.handL = mixAim(mixAim(under, past, k), mixAim(past, behind, k), k);
      act.flatL = k <= 0 ? act.flatL : k > 0.7 ? board : null;
      look(shut.at);
    };
    /** His right hand on the cover that turns, `turned` from open (rad; pi shut), `off` it (m), his arm led to where
     *  the cover is at `led` as his fingers lie on it where it is: its palm on it all the
     *  way, from the slant his arm comes at with the book shut to how he holds it open. Turned with the cover the last
     *  third of the way alone, the book opened by itself before that, from the PR's review. */
    const onCover = (q: typeof pose, turned: number, off = 0, led = turned) => {
      const hinge = hingeHigh(room.openHeld, turned / Math.PI, slot.size.x);
      readHands(q, OPEN_UNDER + PALM_UNDER + SWING.off);
      const y = new Vec3(0, 1, 0).applyQuaternion(q.turn), out = new Vec3(1, 0, 0).applyQuaternion(q.turn), up = new Vec3(0, 0, -1).applyQuaternion(q.turn);
      const pivot = q.at.clone().addScaledVector(y, hinge - OPEN_UNDER), hinged = up.clone().negate(), by = new Quat().setFromAxisAngle(hinged, led);
      const { wrist, fingers } = bookHands.R, from = wrist.clone().sub(pivot);
      const shutBy = smooth(clamp((led - SWING.from) / (SWING.to - SWING.from), 0, 1));
      const slant = lerp(Math.atan2(fingers.dot(out), fingers.dot(up)), SWING.slant, shutBy);
      const across = lerp(from.dot(out), Math.min(boards, SWING.across) + SWING.over - (as.reader?.hand ?? TIPS.along) * Math.sin(SWING.slant), shutBy);
      const at = out.clone().multiplyScalar(across).addScaledVector(up, lerp(from.dot(up), -SWING.low, shutBy)).addScaledVector(y, from.dot(y) - off);
      const along = up.clone().multiplyScalar(Math.cos(slant)).addScaledVector(out, Math.sin(slant));
      act.handR = aim(at.applyQuaternion(by).add(pivot), y.clone().applyQuaternion(by), along.applyQuaternion(by));
      const pads = SWING.pads * smooth(clamp(turned / SWING.from, 0, 1));
      by.setFromAxisAngle(hinged, turned);
      act.flatR = { at: toWorld(new Vec3().addScaledVector(y, -hinge - pads).applyQuaternion(by).add(pivot)), normal: dirWorld(y.clone().negate().applyQuaternion(by)) };
      act.pinchR = null;
    };
    /** his right hand from the shut book's spine to its cover, `k` of the way: slid off its spine, then round before it */
    const rightToCover = (k: number) => {
      raised(1);
      putCarried(shut);
      onCover(opened(shut, first), Math.PI, 0.03 * (1 - k));
      const cover = act.handR!, board = act.flatR!;
      // (off it before it turns: turning as it slid, his fingertips swept 2 cm into the book)
      const slid = clamp(k / 0.45, 0, 1), round = smooth(clamp((k - 0.42) / 0.58, 0, 1));
      offSpine(smooth(slid));
      const right = left().negate();
      const by: HandAim = {
        at: cover.at.clone().addScaledVector(dirWorld(right), SWING.bySide).addScaledVector(dirWorld(fwd()), -SWING.byNear),
        palm: dirWorld(left()), fingers: dirWorld(new Vec3(0, 1, 0).addScaledVector(fwd(), 0.5).normalize()),
      };
      act.handR = mixAim(mixAim(act.handR!, by, round), mixAim(by, cover, round), round);
      // (not quite there, the book staying where it is as his hand goes: `bookInHand`)
      act.reachR = 0.99;
      if (round > 0.8) { act.flatR = board; act.pinchR = null; }
      look(shut.at);
    };
    /** the book swung open about its spine, `k` of the way: its left half on his left hand where the shut one was, its
     *  right half over it turned out to his right by his right hand. (Shown shut in one frame and open in the next, it
     *  opened and closed by itself) */
    const swing = (k: number, leads: number) => {
      raised(1);
      opened(shut, r);
      room.openHeld.position.copy(r.at);
      room.openHeld.quaternion.copy(r.turn);
      foldBook(room.openHeld, 1 - smooth(k), slot.size.x);
      const at = (by: number) => Math.PI * (1 - smooth(clamp(by, 0, 1)));
      onCover(r, at(k), 0, at(k + leads / (BEAT.open * SWING.takes)));
      look(r.at);
    };
    yield* over(BEAT.open * BEHIND, leftBehind);
    yield* over(BEAT.open * TO_COVER, rightToCover);
    shown.held = false;
    shown.openHeld = true;
    yield* over(BEAT.open * SWING.takes, (k) => swing(k, SWING.leads));
    const from = opened(shut, { at: new Vec3(), turn: new Quat() });
    const broughtUp = (k: number) => {
      readPose(r);
      r.at.lerp(from.at, 1 - smooth(k));
      r.turn.slerp(from.turn, 1 - smooth(k));
      room.openHeld.position.copy(r.at);
      room.openHeld.quaternion.copy(r.turn);
      // (his hands a little further back till it's up: his arm a few frames behind its pose as it rose, his thumb's
      // root came 2 mm into its cover)
      readHands(r, OPEN_UNDER + PALM_UNDER + 0.015 * (1 - k * k * k));
      look(r.at);
    };
    yield* over(BEAT.open, broughtUp);
    doing = 'reading a book standing';
    // (a reader's read may be cut short: a partner's copy reads till his game says he's done, `endRead`)
    readCut = false;
    const readFor = reading ?? lerp(BEAT.read[0], BEAT.read[1], rng());
    for (let t = 0; t < readFor && !readCut; t += dt) {
      readPose(r);
      room.openHeld.position.copy(r.at);
      room.openHeld.quaternion.copy(r.turn);
      readHands(r, OPEN_UNDER + PALM_UNDER);
      look(r.at);
      yield;
    }
    doing = 'closing a book';
    // (the opening backwards: lowered, shut over his hands, and they round to its spine and its foot. Shut where he read it,
    // in a frame, it was gone from between his hands and there before him, they still behind where it had been)
    opened(raised(1), from);
    yield* over(BEAT.open, (k) => broughtUp(1 - k));
    yield* over(BEAT.open * SWING.takes, (k) => swing(1 - k, -SWING.leads));
    shown.openHeld = false;
    shown.held = true;
    yield* over(BEAT.open * TO_COVER, (k) => rightToCover(1 - k));
    yield* over(BEAT.open * BEHIND, (k) => leftBehind(1 - k));
    act.grip = GRIP_SHUT;
  }

  /** The book in his hands put back in its gap: brought to it, pushed in, his hand let go of it. */
  function* putBack(slot: Slot): Generator<void, void, void> {
    pass();
    doing = 'putting a book back';
    const p = holdPose({ at: new Vec3(), turn: new Quat() }), from = { at: p.at.clone(), turn: p.turn.clone() };
    const front = beforeGap(slot, slot.at);
    look(slot.at);
    // (his hands closed on it before it goes: shut in his hands, it went off toward the shelf by itself as they came)
    yield* over(BEAT.settle, () => { putCarried(p); handsOn(p, slot.size, 1); act.reachR = 1; });
    yield* over(AT_SHELF.put, (k) => {
      shelfWay(p, from, { at: front, turn: slot.turn }, k);
      putCarried(p);
      // (from its side, where he held it, to its spine as it goes to the shelf)
      handsOn(p, slot.size, 1);
      act.handR = mixAim(act.handR!, bySpine(p, slot.size), smooth(k));
      underIt(p, from.turn, slot.size);
    });
    yield* pushHome(slot, p, front, slot.at, slot.size);
    showSlot(slot, true);
    gaps.splice(gaps.indexOf(slot), 1);
    out = null;
    shown.held = false;
    carried = null;
    act.grip = 0;
    yield* letGo(p, onSpine(p, slot.size), toFront(slot) + 0.03, stepping(stoodBack(slot)));
    act.handL = act.handR = null;
  }

  /** a mesh's place and turn in the room's frame (his table's stack is in the table's) */
  const inRoom = (m: Node) => {
    m.updateWorldMatrix(true, false);
    const at = g.worldToLocal(m.getWorldPosition(new Vec3()));
    const turn = g.getWorldQuaternion(new Quat()).invert().multiply(m.getWorldQuaternion(new Quat()));
    return { at, turn };
  };
  const stack = room.stack;
  /** where he stands to reach the stack, and its top */
  /** the first of his spots by the stack that's clear (the ladder's footprint leans by his table), else the nearest
   *  clear place to the first */
  const stackStand = () => {
    for (const stand of STACK.stands) {
      const at = stand.clone().applyMatrix4(desk.matrix);
      if (isFree(at.x, at.z)) return new Vec2(at.x, at.z);
    }
    const at = STACK.stands[0].clone().applyMatrix4(desk.matrix);
    return nearestFree(new Vec2(at.x, at.z));
  };
  const stackTop = () => {
    const top = stack[stack.length - 1], size = top.userData.size as Vec3;
    return inRoom(top).at.add(new Vec3(0, size.y / 2, 0));
  };
  const faceStack = () => { const base = inRoom(stack[0]).at; return Math.atan2(base.x - me.p.x, base.z - me.p.y); };

  /** a book lying on the stack, its spine turned `turned` (rad, the room's) */
  const lying = (turned: number) => new Quat().setFromAxisAngle(new Vec3(0, 1, 0), turned)
    .multiply(new Quat().setFromAxisAngle(new Vec3(0, 0, 1), Math.PI / 2));
  /** what he's done with the books, in turn, and each undone */
  const books: HollisWhole['books'] = [], undo: (() => void)[] = [];
  /** `slot`'s book laid on the stack, a book of its own there now, its gap left on the shelf. */
  function layOnStack(slot: Slot, turned: number, top: Vec3, flat: Quat): void {
    const [leather, paper] = room.held.material as Material[], cover = leather.clone();
    dressAs(cover as LitMaterial, slot);
    const kept = new Mesh(room.held.geometry, [cover, paper]);
    kept.position.copy(top);
    kept.quaternion.copy(flat);
    kept.scale.copy(slot.size);
    kept.castShadow = kept.receiveShadow = true;
    kept.userData.size = new Vec3(slot.size.y, slot.size.x, slot.size.z);
    kept.name = 'scholar desk books';
    g.add(kept);
    // (in his table's frame, as the stack is)
    desk.attach(kept);
    stack.push(kept);
    books.push([everySlot.indexOf(slot), Math.round(turned * 1000) / 1000]);
    undo.push(() => {
      stack.splice(stack.indexOf(kept), 1);
      kept.removeFromParent();
      cover.dispose();
      gaps.splice(gaps.indexOf(slot), 1);
      showSlot(slot, true);
    });
  }
  /** `book`, off the stack, standing in `slot`'s gap: `into` and `upright` its place there. */
  function standInGap(book: Mesh, slot: Slot, was: { at: Vec3; turn: Quat }, into: Vec3, upright: Quat): void {
    const { matrices } = room.shelves[slot.shelf], matrix = matrices[slot.index], spot = spots.find((one) => one.slots.includes(slot));
    gaps.splice(gaps.indexOf(slot), 1);
    matrices[slot.index] = new Mat4().compose(into, upright, new Vec3(1, 1, 1));
    if (slots.includes(slot)) slots.splice(slots.indexOf(slot), 1);
    spot?.slots.splice(spot.slots.indexOf(slot), 1);
    books.push([everySlot.indexOf(slot)]);
    undo.push(() => {
      gaps.push(slot);
      matrices[slot.index] = matrix;
      slots.push(slot);
      spot?.slots.push(slot);
      desk.add(book);
      book.position.copy(was.at);
      book.quaternion.copy(was.turn);
      stack.push(book);
    });
  }
  /** where `book`, one he laid on the stack (its height along x as it lies), stands in `slot`'s gap */
  const gapFor = (slot: Slot, book: Mesh) => ({
    into: slot.at.clone().setY(slot.at.y - slot.size.y / 2 + (book.userData.size as Vec3).x / 2), upright: slot.turn.clone(),
  });
  /** The rows as they are once the books in `squared` stand in line, and no other. */
  function rowsAs(squared: readonly number[]): void {
    const home = new Set(squared);
    for (const [at, by] of leftOut) setOut(room.shelves, everySlot[at], home.has(at) ? 0 : by);
    // (hidden still, as `setOut` shows it: a gap's book, and one he kept and has since shelved, which stands there as a
    // book of its own. Shown, it stood in itself)
    for (const slot of gaps) showSlot(slot, false);
    for (const [at, turned] of books) if (turned !== undefined) showSlot(everySlot[at], false);
  }
  /** The library's books as the day they were built, whatever he held let go of, and then `done` with them at once. */
  function booksAs(done: HollisWhole['books']): void {
    if (lifted) {
      const { book, was } = lifted;
      desk.add(book);
      book.position.copy(was.at);
      book.quaternion.copy(was.turn);
      stack.push(book);
      lifted = null;
    }
    const held = gaps.filter((slot) => !books.some(([at, turned]) => turned !== undefined && everySlot[at] === slot));
    for (const slot of held) { gaps.splice(gaps.indexOf(slot), 1); showSlot(slot, true); }
    if (JSON.stringify(books) === JSON.stringify(done)) return;
    while (undo.length) undo.pop()!();
    books.length = 0;
    for (const [at, turned] of done) {
      const slot = everySlot[at];
      if (!slot) continue;
      if (turned !== undefined) {
        gaps.push(slot);
        showSlot(slot, false);
        layOnStack(slot, turned, stackTop().add(new Vec3(0, slot.size.x / 2, 0)), lying(turned));
      } else {
        const book = stack.pop()!, was = { at: book.position.clone(), turn: book.quaternion.clone() };
        const { into, upright } = gapFor(slot, book);
        g.attach(book);
        book.position.copy(into);
        book.quaternion.copy(upright);
        standInGap(book, slot, was, into, upright);
      }
    }
  }
  /** the stack's book he carries to a shelf, and where it lay */
  let lifted: { book: Mesh; was: { at: Vec3; turn: Quat } } | null = null;

  /** The book in his hands kept: laid on top of his table's stack (a book of its own there now), its gap left. */
  function* keep(slot: Slot): Generator<void, void, void> {
    doing = 'carrying a book to a stack';
    const held = holdPose({ at: new Vec3(), turn: new Quat() });
    // (his hands closed on it before it goes, as `putBack`'s: taken to his chest at once, his right hand was still where
    // it held the open book, 18 cm off the shut one, and the book went in it there, 7 cm off his fingers all the way)
    yield* over(BEAT.settle, () => { holdPose(held); putCarried(held); handsOn(held, slot.size, 1); look(held.at); });
    yield* toCradle(held, slot.size);
    carry = () => { cradlePose(held, slot.size); putCarried(held); cradleHands(held, slot.size); };
    while (!(yield* comeTo(stackStand())));
    yield* turnTo(faceStack());
    carry = null;
    doing = 'laying a book on a stack';
    // (lying flat on the stack's top, its spine to him a little turned)
    const size = slot.size, laid = new Vec3(size.y, size.x, size.z);
    const top = stackTop().add(new Vec3(0, laid.y / 2, 0));
    // (its spine, in his right hand, toward him, a little turned: its spine to his side, the far end of a book across his
    // front, it lay 80 cm from his shoulder, past his reach, and the book in his hand stopped 22 cm short of the stack;
    // turned anyhow, one hand reached round to its far side)
    const turned = me.yaw + Math.PI + LAID.turned + (rng() - 0.5) * LAID.by, flat = lying(turned);
    const p = cradlePose({ at: new Vec3(), turn: new Quat() }, slot.size), from = { at: p.at.clone(), turn: p.turn.clone() };
    look(top);
    yield* over(BEAT.put * 2.1, (k) => {
      layWay(p, from, { at: top, turn: flat }, size, k);
      putCarried(p);
      // (leaning over it as it goes down: upright, his hand stopped 5 cm short of the stack's top, the book in it)
      act.lean = LAY_LEAN * smooth(k);
      layingHands(p, from.turn, size, k);
    });
    // (his left to his side as soon as it's out: kept there till his right let go, it waited by the stack palm up)
    const leftFree = (since: number) => { act.reachL = 1 - smooth(clamp((since - RESTS.takes * RESTS.drawn) / LEFT_WAY, 0, 1)); };
    yield* over(RESTS.takes, (k) => {
      thumbOut(p, { at: top, turn: flat }, size, from.turn, k);
      leftFree(k * RESTS.takes);
    });
    yield* letGo(p, bySpine(p, size), LETS.by, (k) => {
      putCarried(p);
      act.lean = LAY_LEAN * (1 - smooth(k));
      leftFree(RESTS.takes + k * LETS.takes);
    }, size);
    // (a book of its own on the stack: the held one's mesh and look copied)
    layOnStack(slot, turned, top, flat);
    out = null;
    shown.held = false;
    carried = null;
    act.grip = 0;
    act.lean = 0;
    act.handL = act.handR = null;
  }

  /** The top book of his table's stack shelved in a gap: picked up, carried, stood in the gap. */
  function* restock(): Generator<void, void, void> {
    let slot = gaps[(rng() * gaps.length) | 0];
    if (stack.length <= STACK.fewest || !slot) return;
    doing = 'fetching a book from a stack';
    while (!(yield* comeTo(stackStand())));
    yield* turnTo(faceStack());
    doing = 'picking a book up off a stack';
    // (always one he laid there: a shelf has a gap only while one of those is on the stack. Its axes are a shelf's book's, as
    // his hands and the shelf have it: taken for one of the table's own, whose long side is x, he had it a quarter turn
    // out: it rose with neither hand on it, was carried flat as a tray and went into its gap lying down, #1799)
    const book = stack[stack.length - 1], laid = book.userData.size as Vec3, size = new Vec3(laid.y, laid.x, laid.z);
    const p = inRoom(book);
    look(p.at);
    // (in his hands from here, in the room's frame as he carries it, though it lies there yet: his fingers open round it)
    stack.pop();
    lifted = { book, was: { at: book.position.clone(), turn: book.quaternion.clone() } };
    g.attach(book);
    carried = book;
    // (onto it from its spine, open round it: come down on it, his thumb went through it as his hand closed)
    const off = new Vec3(0, 0, 1).applyQuaternion(p.turn);
    // (his hand there first, off its spine and over it, as his fingers straighten (up from his side, it came through its
    // corner), then down level with it, onto it, and closed)
    // (his left up from his side as it's needed: up with his right, it waited beside the stack palm up for 1.5 s)
    const settles = BEAT.settle * 0.5, needed = BEAT.reach * 1.5 + settles + RESTS.takes * (1 - RESTS.drawn);
    const leftComes = (since: number) => { act.reachL = smooth(clamp(1 - (needed - since) / LEFT_WAY, 0, 1)); };
    yield* over(BEAT.reach * 1.5, (k) => {
      takingUp(p, size, 1, 1);
      act.handR!.at.addScaledVector(dirWorld(off), ONTO * (1 - smooth(clamp((k - 0.62) / 0.22, 0, 1))));
      act.handR!.at.y += ONTO * 3.5 * (1 - smooth(clamp((k - 0.4) / 0.27, 0, 1)));
      act.pinchR = openPinch(size, 1 - smooth(clamp((k - 0.84) / 0.16, 0, 1)), true);
      act.grip = GRIP_OPEN;
      act.reachR = smooth(clamp(k / 0.65, 0, 1));
      leftComes(k * BEAT.reach * 1.5);
      act.lean = LAY_LEAN * smooth(k);
    });
    act.grip = GRIP_SHUT;
    // (his hand closed on it before it lifts, as `putBack`'s; then its spine's side up, for his thumb to go under it)
    const from = { at: p.at.clone(), turn: p.turn.clone() };
    const atChest = cradlePose({ at: new Vec3(), turn: new Quat() }, size).turn;
    const thumbUnder = (k: number) => thumbOut(p, from, size, atChest, 1 - k, RESTS.under);
    yield* over(settles, (k) => {
      thumbUnder(0);
      leftComes(BEAT.reach * 1.5 + k * settles);
    });
    yield* over(RESTS.takes, (k) => {
      thumbUnder(k);
      leftComes(BEAT.reach * 1.5 + settles + k * RESTS.takes);
    });
    // (brought up to his chest, as it was laid down from it)
    yield* over(BEAT.lift * 1.5, (k) => {
      layWay(p, cradlePose({ at: new Vec3(), turn: new Quat() }, size), from, size, 1 - k);
      putCarried(p);
      act.lean = LAY_LEAN * (1 - smooth(k));
      takingUp(p, size, 1 - k);
      look(p.at);
    });
    act.lean = 0;
    doing = 'carrying a book to its shelf';
    let square = 0;
    carry = () => {
      const close = smooth(clamp((CLOSE_BY.from - clearAhead()) / (CLOSE_BY.from - CLOSE_BY.to), 0, 1));
      square = lerp(square, close, clamp(dt * CLOSE_BY.eases, 0, 1));
      cradlePose(p, size, square);
      putCarried(p);
      cradleHands(p, size);
    };
    // (a hero there who stays: to another gap, or he waits on)
    while (!(yield* comeTo(stoodBack(slot)))) slot = (yield* picked(() => gaps.find((gap) => !heroOn(stoodBack(gap))))) ?? slot;
    yield* turnTo(Math.atan2(-slot.out.x, -slot.out.z));
    carry = null;
    doing = 'shelving a book';
    // (in the gap, standing: its long side up, on the shelf)
    const { into, upright } = gapFor(slot, book);
    const front = beforeGap(slot, into), start = { at: p.at.clone(), turn: p.turn.clone() };
    look(slot.at);
    // (stood just where he puts one back from: 5 cm short of it as he came, his hand was off a deep book as it went in)
    const nigh = me.p.distanceTo(stoodBack(slot)) > 0.005 ? stepping(stoodBack(slot)) : null;
    yield* over(AT_SHELF.put, (k) => {
      nigh?.(k);
      shelfWay(p, start, { at: front, turn: upright }, k);
      putCarried(p);
      // (to the shelf as he puts a book back: his right hand on its spine, his left under its foot; held by its two ends,
      // the end at the top was out of his reach at a high shelf)
      handsOn(p, size, 1);
      underIt(p, start.turn, size);
    });
    yield* pushHome(slot, p, front, into, size);
    // (it stands in the gap now: the gap's gone)
    standInGap(book, slot, lifted!.was, into, upright);
    lifted = null;
    carried = null;
    act.grip = 0;
    yield* letGo(p, onSpine(p, size), toFront(slot, size) + 0.03, stepping(stoodBack(slot)));
    act.handL = act.handR = null;
  }

  /** A browse: to a case, his eye along it, a book taken, looked over and read, put back (or kept). */
  function* browse(kept: boolean): Generator<void, void, void> {
    // (the canary: the book where the ladder leans, its spot under the ladder)
    // (and for a picture, the book nearest it he may take: `byLadder`)
    const nearest = (of: Slot[]) => of.reduce((a, b) => (b.stand.distanceTo(foot) < a.stand.distanceTo(foot) ? b : a));
    const slot = roundsPlant.takeAt ? slotAt(roundsPlant.takeAt) : roundsPlant.underLadder ? nearest(everySlot) : roundsPlant.byLadder ? nearest(slots) : yield* pickBook();
    if (!slot) return;
    doing = 'walking to a case';
    if (!(yield* comeTo(stoodBack(slot)))) return;
    // (the canary: on, straight in between its rails, as the grid he walks would never take him)
    if (roundsPlant.underLadder) {
      const from = me.p.clone(), into = foot.clone().addScaledVector(new Vec2(slot.out.x, slot.out.z), -0.3);
      yield* over(1, (k) => { me.p.copy(from).lerp(into, smooth(k)); act.walk = 0.3; });
      act.walk = 0;
    }
    yield* turnTo(Math.atan2(-slot.out.x, -slot.out.z));
    if (!roundsPlant.quick) yield* scan(slot, lerp(BEAT.scan[0], BEAT.scan[1], rng()));
    yield* take(slot);
    // (turned half round to the room to look it over and read it, as a man steps back from a case with a book; and back
    // to the case to put it away)
    const atCase = me.yaw, side = turnSide(slot, atCase);
    yield* turnHolding(slot, atCase + side * ASIDE.turned);
    if (!roundsPlant.quick || roundsPlant.opens) yield* inspectAndRead(slot, roundsPlant.opens || undefined);
    if (kept && stack.length < STACK.most) yield* keep(slot);
    else {
      yield* turnHolding(slot, atCase);
      yield* putBack(slot);
    }
  }

  /** Which way he turns from the case with `slot`'s book, as he faces it at `yaw` (1 or -1): either, but where a case or
   *  a post stands close to that side of him, the other. */
  const turnSide = (slot: Slot, yaw: number): 1 | -1 => {
    const drawn = rng() < 0.5 ? 1 : -1, at = stoodBack(slot);
    const roomTo = (side: number): number => {
      const facing = yaw + side * ASIDE.turned, ahead = new Vec2(Math.sin(facing), Math.cos(facing)), across = new Vec2(ahead.y, -ahead.x);
      const places = [-1, 0, 1].map((hand) => at.clone().addScaledVector(ahead, ASIDE.ahead).addScaledVector(across, hand * ASIDE.arm));
      return Math.min(...places.flatMap((p) => room.obstacles.filter((o) => o !== body && !o.aloft).map((o) => Math.hypot(p.x - o.x, p.y - o.z) - o.r)));
    };
    const side = roomTo(drawn) > ASIDE.clear || roomTo(drawn) >= roomTo(-drawn) ? drawn : -drawn;
    return roundsPlant.turnSide ?? side as 1 | -1;
  };

  /** a spot's book at its lowest or highest (a harness's sweep: `roundsPlant.takeAt`) */
  const slotAt = (at: { spot: number; high: boolean; book?: ShelfSlot }, can: (slot: Slot) => boolean = () => true) => {
    const books = spots[at.spot].slots.filter((sl) => !gaps.includes(sl) && can(sl) && (!at.book || sl === at.book));
    return books.length ? books.reduce((a, b) => ((at.high ? b.at.y > a.at.y : b.at.y < a.at.y) ? b : a)) : undefined;
  };
  /** a case faced from where he stands for its book in `slot` */
  function* toCase(slot: Slot): Generator<void, void, void> {
    yield* walkTo(slot.stand);
    yield* turnTo(Math.atan2(-slot.out.x, -slot.out.z));
  }
  /** a place on a case's front: `along` it (m) from `slot`'s book and `up` (m), `out` from its spines (m) */
  const onCase = (slot: Slot, along: number, up: number, out: number) => {
    const side = new Vec3().crossVectors(new Vec3(0, 1, 0), slot.out).normalize();
    return spine(slot, out).addScaledVector(side, along).add(new Vec3(0, up, 0));
  };

  /** A case dusted: his cloth from his belt, its spines wiped along a row at a time from the top, a puff of dust off
   *  each stroke, and the cloth put away. */
  function* dust(): Generator<void, void, void> {
    const slot = yield* pickBook();
    if (!slot) return;
    doing = 'walking to a case to dust it';
    yield* toCase(slot);
    // (a step nearer, within an arm of its spines: nearer than his ways keep to a case, which keep his body's width off
    // it, his robe still clear of it; and back after)
    const near = slot.stand.clone().add(new Vec2(-slot.out.x, -slot.out.z).multiplyScalar(DUST.closer)), back = me.p.clone();
    const step = function* (to: Vec2): Generator<void, void, void> {
      const from = me.p.clone();
      yield* over(0.6, (k) => { me.p.copy(from).lerp(to, smooth(k)); act.walk = 0.15 * Math.sin(Math.PI * k); });
      act.walk = 0;
    };
    yield* step(near);
    doing = 'dusting a case';
    const into = slot.out.clone().negate();
    const fingers = new Vec3(0, 1, 0).addScaledVector(into, 0.3).normalize();
    const wipe = (along: number, up: number) => {
      const at = onCase(slot, along, up, 0.045);
      act.handR = aim(at, into, fingers);
    };
    const rows = DUST.rows.map((y) => y - slot.at.y);
    act.grip = 0.5;
    yield* over(BEAT.reach, (k) => { wipe(DUST.along[0], rows[0]); act.reachR = smooth(k); look(onCase(slot, 0, rows[0], 0)); });
    shown.cloth = true;
    for (let row = 0; row < rows.length; row++) {
      const up = rows[row];
      if (row) yield* over(0.5, (k) => wipe(DUST.along[0], lerp(rows[row - 1], up, smooth(k))));
      for (let n = 0; n < DUST.strokes * 2; n++) {
        const [a, b] = n % 2 ? [DUST.along[1], DUST.along[0]] : DUST.along;
        let puffed = 0;
        yield* over(DUST.stroke, (k) => {
          const along = lerp(a, b, smooth(k));
          wipe(along, up + 0.008 * Math.sin(k * Math.PI * 4));
          look(onCase(slot, along * 0.6, up, 0));
          if (k > puffed) { puffed += 0.25; room.puff(onCase(slot, along, up, 0.06)); }
        });
      }
    }
    shown.cloth = false;
    yield* over(BEAT.release, (k) => hands(1 - smooth(k)));
    act.handR = null;
    act.grip = 0;
    yield* step(back);
  }

  /** The books standing out of line that he could square from where he stands to take `slot`'s, how far each is to his
   *  right, and the book his other hand steadies meanwhile: well apart from it and on that hand's own side (by a case's
   *  end some have none: both his hands were sent to the one book there, 15 mm into each other). */
  function uneven(slot: Slot): { book: Slot; far: number; other: Slot }[] {
    const row = rowBeside(inReach, slot, rightAlong(slot), SQUARE.wide + SQUARE.apart);
    const pushes = row.filter(({ book, far }) => Math.abs(far) < SQUARE.wide && standsOut(room.shelves, book) > 0)
      .sort((a, b) => Math.abs(a.far) - Math.abs(b.far)).slice(0, SQUARE.most).sort((a, b) => a.far - b.far);
    const still = row.filter(({ book }) => amid(book) && !pushes.some((push) => push.book === book));
    return pushes.flatMap(({ book, far }) => {
      const side = far < 0 ? 1 : -1, best = side * Math.max(SQUARE.side, side * far + SQUARE.apart);
      const [other] = still.filter((one) => side * (one.far - far) >= SQUARE.side)
        .sort((a, b) => Math.abs(a.far - best) - Math.abs(b.far - best));
      return other ? [{ book, far, other: other.book }] : [];
    });
  }
  /** how many books stand out of line */
  const outOfLine = () => inReach.filter((slot) => standsOut(room.shelves, slot) > 0).length;
  /** whether `slot`'s book stands where he has a row to square: three books at least out of line */
  const toSquare = (slot: Slot): boolean => uneven(slot).length > 2;
  /** A row of books squared: each that stands out of line pushed home by his fingertips on its spine, from his left to his
   *  right, by the hand on its side of him, the other steadying the row beside it. */
  function* tidy(): Generator<void, void, void> {
    const slot = roundsPlant.takeAt ? slotAt(roundsPlant.takeAt, toSquare)
      : yield* pickBook(() => pickSlot(toSquare) ?? pickSlot());
    if (!slot) return;
    doing = 'walking to a case';
    yield* toCase(slot);
    doing = 'squaring the books on a shelf';
    // (where a book's spine is touched, `before` it: his palms on the spines, his forearms went through the shelf's edge)
    const touch = (book: Slot, before = 0) => onCase(book, 0, book.size.y * PUSH_AT, standsOut(room.shelves, book) + before);
    /** his hands' places for each push: which hand pushes, and the book each is on */
    const places = uneven(slot).map(({ book, far, other }) => {
      const leftPushes = far < 0;
      return { book, by: standsOut(room.shelves, book), leftPushes, left: leftPushes ? book : other, right: leftPushes ? other : book };
    });
    if (!places.length) return;
    const fingers = { L: touch(places[0].left, SQUARE.before), R: touch(places[0].right, SQUARE.before) };
    // (each hand in line with its forearm where it is: turned less the further to its own side, slanted up more the higher)
    const middle = touch(slot), across = rightAlong(slot);
    const put = (back: number, k: number) => {
      for (const [sd, hand] of [[1, 'L'], [-1, 'R']] as const) {
        const aside = -sd * fingers[hand].clone().sub(middle).dot(across);
        const turned = clamp(SQUARE.turned.middle - SQUARE.turned.aside * aside, SQUARE.turned.least, SQUARE.turned.most);
        const slant = clamp(SQUARE.slant.level + SQUARE.slant.rise * (fingers[hand].y - SQUARE.slant.at), SQUARE.slant.least, SQUARE.slant.most);
        const held = reaching(fingers[hand].clone().addScaledVector(slot.out, back), slot.out, new Vec3(0, 1, 0), { ...TIPS, slant }, sd, turned);
        if (hand === 'L') act.handL = held; else act.handR = held;
      }
      act.reachL = act.reachR = k;
    };
    act.grip = 0.1;
    look(touch(places[0].book));
    const step = stepping(atReach(slot));
    // (his hands up before the case, then in to it, and out again before they're let down)
    yield* over(BEAT.reach * 2.6, (k) => { step(k); put(SQUARE.clear * (1 - smooth(clamp((k - 0.4) / 0.6, 0, 1))), clamp(k / 0.6, 0, 1)); });
    for (const { book, by, leftPushes, left: onLeft, right: onRight } of places) {
      const from = { L: fingers.L.clone(), R: fingers.R.clone() }, [pushing, resting] = leftPushes ? ['L', 'R'] as const : ['R', 'L'] as const;
      const before = touch(book, SQUARE.before), rest = touch(leftPushes ? onRight : onLeft);
      yield* over(SQUARE.takes, (k) => {
        look(before);
        // (each hand lifted off the spines on its way along them)
        const go = smooth(clamp(k / 0.45, 0, 1)), lift = (hand: 'L' | 'R', to: Vec3) => Math.min(0.05, from[hand].distanceTo(to) * 0.4) * Math.sin(Math.PI * go);
        fingers[resting].copy(from[resting]).lerp(rest, go).addScaledVector(slot.out, lift(resting, rest));
        fingers[pushing].copy(from[pushing]).lerp(before, go).addScaledVector(slot.out, lift(pushing, before));
        if (k > 0.45) {
          const home = smooth(clamp((k - 0.45) / 0.45, 0, 1)), travel = (by + SQUARE.before) * home;
          fingers[pushing].copy(before).addScaledVector(slot.out, -travel);
          if (!roundsPlant.idle) setOut(room.shelves, book, Math.max(0, Math.min(by, by + SQUARE.before - travel)));
        }
        put(0, 1);
      });
    }
    yield* over(BEAT.release, (k) => put(SQUARE.clear * smooth(clamp(k / 0.55, 0, 1)), 1 - clamp((k - 0.4) / 0.6, 0, 1)));
    act.handL = act.handR = null;
  }

  /** The globe set turning: walked up to, a hand swept over it, watched as it slows. */
  let spin = 0;
  function* turnGlobe(): Generator<void, void, void> {
    const ball = room.globe, centre = ball.position.clone();
    const stand = nearestFree(new Vec2(centre.x + 0.75, centre.z));
    doing = 'walking to the globe';
    yield* walkTo(stand);
    yield* turnTo(Math.atan2(centre.x - me.p.x, centre.z - me.p.y));
    doing = 'turning the globe';
    look(centre);
    const l = left(), f = fwd(), up = new Vec3(0, 1, 0);
    // (his palm flat on the ball where it is, his fingers up and to his left along it: swept straight across before its
    // middle, his hand went 5 cm through it, his fingers bent back to his right)
    const onIt = (k: number, clear = 0) => {
      const round = lerp(ON_GLOBE.from, ON_GLOBE.to, k), high = Math.asin(ON_GLOBE.over / ON_GLOBE.round);
      const away = f.clone().multiplyScalar(-Math.cos(round)).addScaledVector(l, Math.sin(round)).multiplyScalar(Math.cos(high)).addScaledVector(up, Math.sin(high));
      const fingers = up.clone().multiplyScalar(0.7).addScaledVector(l, 0.3);
      fingers.addScaledVector(away, -fingers.dot(away)).normalize();
      const wrist = centre.clone().addScaledVector(away, ON_GLOBE.round + ON_GLOBE.off + ON_GLOBE.clear * clear).addScaledVector(fingers, -ON_GLOBE.palm);
      return aim(wrist, away.negate(), fingers);
    };
    act.grip = 0.1;
    yield* over(BEAT.reach * 1.6, (k) => { act.handR = onIt(0, 1 - smooth(clamp((k - 0.55) / 0.45, 0, 1))); act.reachR = clamp(k / 0.6, 0, 1); });
    yield* over(ON_GLOBE.sweeps, (k) => {
      // (quicker and quicker, as he lets it go: slowing to a stop, his hand lay still on it a second as it turned)
      act.handR = onIt(k * k);
      spin = Math.max(spin, SPIN.speed * smooth(clamp((k - 0.15) / 0.75, 0, 1)));
    });
    yield* over(BEAT.release * 1.5, (k) => { act.handR = onIt(1 + ON_GLOBE.on * smooth(clamp(k / 0.45, 0, 1)), smooth(clamp(k / 0.3, 0, 1))); act.reachR = 1 - clamp((k - 0.3) / 0.7, 0, 1); });
    act.handR = null;
    act.grip = 0;
    yield* over(4, () => look(centre));
  }

  let asked: Task | null = null;
  /** what he does next when he gets up (weights: browsing most; dusting only while `SCHOLAR_DOES` has it), drawn by
   *  `draw` (his own randomness, or a harness's) */
  const nextTask = (draw = rng): Task => {
    const can: [Task, number][] = [['browse', 3], ['keep', 1], ['globe', 1]];
    if (outOfLine() > 2 && slots.some(toSquare)) can.push(['tidy', 1.5]);
    if (SCHOLAR_DOES.dust) can.push(['dust', 2]);
    if (gaps.length && stack.length > STACK.fewest) can.push(['restock', 2]);
    let r = draw() * can.reduce((t, [, w]) => t + w, 0);
    for (const [task, w] of can) if ((r -= w) <= 0) return task;
    return 'browse';
  };
  /** the beat of his day under way: he reads (`reads` s), or gets up for `does` */
  let beat: { reads?: number; does?: Task; alone?: boolean } = { reads: READ.first };
  /** A beat of his day begun: its randomness, its waits and its picks its own. */
  function begin(what: typeof beat): void {
    beat = what;
    waits = gone = 0;
    picks.length = rooms.length = 0;
    if (his) placeLife.beat('hollis');
    rng = mulberry(seedOfBeat(seed, ++beats));
  }
  function* day(first: typeof beat = { reads: READ.first }): Generator<void, void, void> {
    for (let next = first; ;) {
      begin(next);
      const { reads, does, alone } = next;
      if (does) {
        yield* getUp();
        if (does === 'restock') yield* restock();
        else if (does === 'dust') yield* dust();
        else if (does === 'tidy') yield* tidy();
        else if (does === 'globe') yield* turnGlobe();
        else yield* browse(does === 'keep');
        // (now and then a second book before he sits again; never when a harness asked for one task)
        if (!alone && rng() < 0.35) yield* browse(false);
        yield* sitDown();
        next = { reads: lerp(READ.least, READ.most, rng()) };
        continue;
      }
      doing = 'reading at his table';
      for (let t = 0; t < reads! && !asked; t += dt) yield;
      next = { does: asked ?? nextTask(), ...(asked ? { alone: true } : {}) };
      asked = null;
      // (the page he's turning turned and his hand back on the book, or his hand back from his face, before he gets up:
      // from play, "he is in the middle of slipping a page at a desk, then suddenly he stands up")
      doing = 'finishing at his table';
      let calmFor = 0;
      yield* gate(() => s.calm || (calmFor += dt) >= CALM_MOST);
    }
  }
  /** each hand's aim, in his body's frame (his place and facing: a blend in it keeps up with him as he walks), the last
   *  frame's, and the one it's blending over from with how far through */
  type Local = { at: Vec3; palm: Vec3; fingers: Vec3 };
  const aims = {
    L: { last: null as Local | null, shown: null as Local | null, from: null as Local | null, t: 1 },
    R: { last: null as Local | null, shown: null as Local | null, from: null as Local | null, t: 1 },
  };
  const toLocal = (a: HandAim): Local => {
    const inv = new Mat4().makeRotationY(me.yaw).setPosition(me.p.x, 0, me.p.y).premultiply(g.matrixWorld).invert();
    const rot = new Mat4().extractRotation(inv);
    return { at: a.at.clone().applyMatrix4(inv), palm: a.palm.clone().applyMatrix4(rot), fingers: a.fingers.clone().applyMatrix4(rot) };
  };
  const toWorldAim = (l: Local): HandAim => {
    const m = new Mat4().makeRotationY(me.yaw).setPosition(me.p.x, 0, me.p.y).premultiply(g.matrixWorld);
    const rot = new Mat4().extractRotation(m);
    return { at: l.at.clone().applyMatrix4(m), palm: l.palm.clone().applyMatrix4(rot).normalize(), fingers: l.fingers.clone().applyMatrix4(rot).normalize() };
  };
  /** Each hand's aim this frame, where it jumped from the last, blended over from the last (`AIM_BLEND`): a beat that
   *  hands on to another holding a thing otherwise, its aims set anew, turned the hand at once. */
  function blendAims(): void {
    for (const side of ['L', 'R'] as const) {
      const aim = side === 'L' ? act.handL : act.handR, b = aims[side];
      if (!aim) { b.last = b.shown = b.from = null; b.t = 1; continue; }
      // (a jump told by this frame's aim against the last frame's as the beat set it, not as it was shown: against the
      // shown one, a blend under way read as a jump each frame and began again, and the hand crept 40 cm behind)
      const raw = toLocal(aim), now = toLocal(aim);
      if (b.last && b.shown && (raw.at.distanceTo(b.last.at) > AIM_JUMP.at || raw.palm.angleTo(b.last.palm) > AIM_JUMP.turn || raw.fingers.angleTo(b.last.fingers) > AIM_JUMP.turn)) {
        b.from = b.shown;
        b.t = 0;
      }
      if (b.from && b.t < 1) {
        b.t = Math.min(1, b.t + dt / AIM_BLEND);
        const k = smooth(b.t), f = b.from, q = aimTurn(f.fingers, f.palm).slerp(aimTurn(raw.fingers, raw.palm), k);
        now.at.copy(f.at).lerp(raw.at, k);
        now.fingers.set(0, 1, 0).applyQuaternion(q);
        now.palm.set(0, 0, 1).applyQuaternion(q);
        if (side === 'L') act.handL = toWorldAim(now); else act.handR = toWorldAim(now);
      }
      b.last = raw;
      b.shown = now;
    }
  }
  /** A reader's book (`readBook`): Hollis's browse from his turn to its case to its put-back, the read `reading` s
   *  long; then he stands. */
  function* readsBook(slot: Slot, reading: number): Generator<void, void, void> {
    yield* turnTo(Math.atan2(-slot.out.x, -slot.out.z));
    yield* scan(slot, lerp(BEAT.scan[0], BEAT.scan[1], rng()));
    yield* take(slot);
    const atCase = me.yaw, side = turnSide(slot, atCase);
    yield* turnHolding(slot, atCase + side * ASIDE.turned);
    yield* inspectAndRead(slot, reading);
    yield* turnHolding(slot, atCase);
    yield* putBack(slot);
    yield* standing();
  }
  /** a reader with no book: standing, his hands at his sides */
  function* standing(): Generator<void, void, void> {
    doing = 'standing';
    act.handL = act.handR = null;
    act.reachL = act.reachR = 0;
    for (;;) yield;
  }
  let rounds = as.reader ? standing() : day();
  let started = false, readCut = false;

  // --- his circlet held out to the hero as he gives it (the hunt's hand-in, issue #929) ---
  /** how far out his arm is (0 to 1), and his right hand's hold as it was before (put back as he stops) */
  let offerK = 0;
  let before: {
    handR: HandAim | null; reachR: number; pinchR: Pinch | null; flatR: ScholarAct['flatR'];
    handL: HandAim | null; reachL: number; pinchL: Pinch | null; flatL: ScholarAct['flatL']; grip: number;
  } | null = null;
  const shoulderR = s.root.getObjectByName('scholar shoulderR')!, shoulderL = s.root.getObjectByName('scholar shoulderL')!;
  const handL = s.root.getObjectByName('scholar handL')!;
  /** His hands going out with the circlet on them while `on`, palms up and open toward the hero side by side; let go
   *  of, his hands' holds put back at once (their aims' jumps blended, `blendAims`) and the circlet gone. */
  function offering(on: boolean): void {
    const gift = room.gift;
    if (!on) {
      if (before) {
        act.handR = before.handR; act.reachR = before.reachR; act.pinchR = before.pinchR; act.flatR = before.flatR;
        act.handL = before.handL; act.reachL = before.reachL; act.pinchL = before.pinchL; act.flatL = before.flatL;
        act.grip = before.grip;
        before = null;
      }
      offerK = 0;
      if (gift) gift.visible = false;
      return;
    }
    before ??= {
      handR: act.handR, reachR: act.reachR, pinchR: act.pinchR ?? null, flatR: act.flatR ?? null,
      handL: act.handL, reachL: act.reachL, pinchL: act.pinchL ?? null, flatL: act.flatL ?? null, grip: act.grip,
    };
    offerK = Math.min(1, offerK + dt / OFFER.reach);
    s.root.updateWorldMatrix(true, true);
    const middle = g.worldToLocal(shoulderR.getWorldPosition(new Vec3()))
      .lerp(g.worldToLocal(shoulderL.getWorldPosition(new Vec3())), 0.5);
    const f = fwd(), l = left();
    const at = middle.addScaledVector(f, OFFER.ahead).add(new Vec3(0, OFFER.up, 0));
    // (his palms up and level side by side, his fingers toward the hero: the circlet lies across his open hands)
    const up = new Vec3(0, 1, 0);
    act.handR = aim(at.clone().addScaledVector(l, -OFFER.apart), up, f);
    act.handL = aim(at.clone().addScaledVector(l, OFFER.apart), up, f);
    act.reachR = Math.max(before.reachR, smooth(offerK));
    act.reachL = Math.max(before.reachL, smooth(offerK));
    act.flatR = act.flatL = null;
    act.pinchR = act.pinchL = null;
    act.grip = OFFER.grip;
  }
  /** the circlet on his palms where his pose has them (after his pose is made): lying level across his open hands,
   *  its foot on the higher of the two, its front (its emerald, its brow point) his fingers' way, toward the hero */
  function giftInHand(): void {
    const gift = room.gift;
    if (!gift) return;
    gift.visible = offerK >= OFFER.shows;
    if (!gift.visible) return;
    const handR = hisHand!;
    handR.updateWorldMatrix(true, false);
    handL.updateWorldMatrix(true, false);
    const onR = handR.localToWorld(GIFT_ON_PALM.clone()), onL = handL.localToWorld(GIFT_ON_PALM.clone());
    const foot = onR.clone().lerp(onL, 0.5).setY(Math.max(onR.y, onL.y));
    // (its band round the world's up, its front along his fingers' way, level)
    const front = new Vec3(0, -1, 0).transformDirection(handR.matrixWorld).setY(0).normalize();
    const up = new Vec3(0, 1, 0), across = new Vec3().crossVectors(up, front);
    const turn = new Quat().setFromRotationMatrix(new Mat4().makeBasis(across, up, front));
    gift.position.copy(g.worldToLocal(foot));
    gift.quaternion.copy(g.getWorldQuaternion(new Quat()).invert().multiply(turn));
  }

  const rounds$: Rounds = {
    whole: () => ({
      seed, n: beats, ...beat, loop: Math.round((s.loopAt ?? 0) * 100) / 100, spin: Math.round(spin * 100) / 100,
      books: books.map((one) => [...one] as [number]), used: spots.map((spot) => spot.used),
      squared: leftOut.filter(([at]) => !standsOut(room.shelves, everySlot[at])).map(([at]) => at),
    }),
    take(from) {
      // (whatever he was at let go of: he's sat at his table as every beat begins)
      rowsAs(from.squared);
      booksAs(from.books);
      out = null; carried = null; carry = null; alongside = null;
      shown.held = shown.openHeld = shown.cloth = false;
      act.handL = act.handR = null; act.reachL = act.reachR = act.grip = act.lean = act.walk = 0;
      act.pinchL = act.pinchR = act.flatL = act.flatR = null;
      act.sit = 1;
      act.seat = null;
      look(null);
      chairTo(0);
      me.p.set(seat.x, seat.z);
      me.yaw = deskYaw;
      byWay = detour = null;
      held = false;
      short = null;
      from.used.forEach((used, i) => { if (spots[i]) spots[i].used = used; });
      s.loopAt = from.loop;
      spin = from.spin;
      seed = from.seed;
      beats = from.n;
      rounds = day({ reads: from.reads, does: from.does, alone: from.alone });
      place();
    },
    cue(what) {
      const said = what as { go?: number; book?: number; room?: boolean };
      if (said.go !== undefined) gone = Math.max(gone, said.go);
      else if (said.book !== undefined) picks.push(said.book);
      else if (said.room !== undefined) rooms.push(said.room);
      else walks(what as Walks);
    },
    live(seconds, talking) {
      dt = seconds;
      if (act.sit >= 1 && s.loopAt !== undefined) s.loopAt += seconds;
      if (!talking) {
        if (alongside && !alongside()) alongside = null;
        rounds.next();
      }
      if (spin > 0.01) { room.globe.rotateY(spin * seconds); spin *= Math.exp(-SPIN.slows * seconds); }
      place();
    },
    settle() {
      for (const side of ['L', 'R'] as const) Object.assign(aims[side], { last: null, shown: null, from: null, t: 1 });
      for (let i = 0; i < 20; i++) s.update(0.05, null, false);
    },
    hold: false,
    takeChair(slide, depth) {
      const frame = slide.parent!;
      frame.updateMatrix();
      const was = { at: me.p.clone(), yaw: me.yaw, doing, carry, act: { ...act }, chair: room.chair.position.z,
        heroAt, body: body.r, hand: room.held.visible, book: room.openHeld.visible, cloth: room.cloth.visible };
      carry = null;
      heroAt = null;
      body.r = 0;
      room.held.visible = room.openHeld.visible = room.cloth.visible = false;
      offering(false);
      act.pinchL = act.pinchR = act.flatL = act.flatR = null;
      act.lean = 0;
      function* changeSeats() {
        if (act.sit > 0.5) yield* getUp();
        act.atChess = true;
        act.sit = 0;
        act.handL = act.handR = null;
        act.reachL = act.reachR = 0;
        chairFrame = frame;
        movingChair = slide;
        sitAt = new Vec3(0, 0, depth);
        yield* sitDown(CHESS_WALK_PACE);
        doing = 'playing chess';
      }
      function* goBack() {
        yield* getUp();
        act.atChess = false;
        chairFrame = desk;
        movingChair = room.chair;
        sitAt = room.sat;
        if (was.act.sit > 0.5) yield* sitDown();
        else {
          yield* walkTo(was.at);
          yield* turnTo(was.yaw);
        }
      }
      let beats = changeSeats(), ready = false, goingBack = false;
      return {
        step(seconds, returning, listener) {
          dt = seconds;
          if (returning && ready && !goingBack) {
            goingBack = true;
            beats = goBack();
          }
          const done = !!beats.next().done;
          if (done) ready = true;
          place();
          act.chair = movingChair;
          s.update(dt, listener, !!listener);
          return done && returning === goingBack;
        },
        restore() {
          act.atChess = false;
          slide.position.z = 0;
          chairFrame = desk;
          movingChair = room.chair;
          sitAt = room.sat;
          room.chair.position.z = was.chair;
          me.p.copy(was.at);
          me.yaw = was.yaw;
          doing = was.doing;
          carry = was.carry;
          heroAt = was.heroAt;
          body.r = was.body;
          room.held.visible = was.hand;
          room.openHeld.visible = was.book;
          room.cloth.visible = was.cloth;
          Object.assign(act, was.act);
          place();
        },
      };
    },
    get doing() { return doing; },
    body,
    get carried() { return carried; },
    get gaps() { return gaps.length; },
    get out() { return out; },
    get gripped() { return gripped; },
    get spots() { return spots; },
    get slots() { return slots; },
    get outOfLine() { return outOfLine(); },
    get at() { return me; },
    get stepsTo() { return stepsTo; },
    readBook(slot, reading, yaw) {
      me.yaw = yaw;
      stepsTo = null;
      // (his beat said afresh: his turn to the case says none, and the last book's "reading a book standing" read on
      // to a hero's study as this book's read, its next beat as his putting it back)
      doing = 'turning to the case';
      rounds = readsBook(slot, reading);
    },
    endRead() {
      readCut = true;
    },
    stand() {
      // (a book still out put back on its shelf, and his hands let go: the study left mid-beat)
      for (const slot of gaps.splice(0)) showSlot(slot, true);
      out = null; carried = null; shown.held = shown.openHeld = false; act.grip = 0;
      act.pinchL = act.pinchR = null; act.flatL = act.flatR = null;
      // (let go here, not at `standing`'s first step: a book begun before it was stepped (the lab's takes at every
      // place, one after another) was looked for with the last one's cradle still in his hands, his right wrist 15 cm
      // across his chest)
      act.handL = act.handR = null; act.reachL = act.reachR = 0;
      room.held.visible = room.openHeld.visible = false;
      rounds = standing();
    },
    held() {
      bookInHand();
    },
    begin(task) {
      if (act.sit < 1 || carried) return;
      // (a task switched off, asked for anyway, isn't done)
      if (task === 'dust' && !SCHOLAR_DOES.dust) return;
      asked = task;
    },
    tasks(n, seed) {
      const draw = mulberry(seed);
      return Array.from({ length: n }, () => nextTask(draw));
    },
    get offered() { return offerK; },
    update(frameDt, hero, talking, said, offer = false, speaking = false) {
      // A passing remark holds his work, without turning his feet away from a shelf or a path.
      // (not in company: it's heard by the one it's said to alone, and the others see him go on)
      dt = speaking && !talking && !act.walk && !(his && placeLife.shared) ? frameDt * 0.1 : frameDt;
      lookOut();
      // (a reader stands where the hero is: his place his own game's, his way the beats')
      if (as.reader && hero) {
        const at = g.worldToLocal(hero.clone());
        me.p.set(at.x, at.z);
      }
      heroAt = hero && !as.reader ? g.worldToLocal(hero.clone()) : null;
      if (!started) { started = true; place(); }
      // (held at his table: a harness's)
      if (rounds$.hold && act.sit >= 1 && !carried) {
        rounds = day();
        doing = 'reading at his table';
      } else if (talking) {
        // (talked to: still, turned to the hero if he's up)
        act.walk = 0;
        if (act.sit <= 0 && heroAt) {
          const off = angleTo(me.yaw, Math.atan2(heroAt.x - me.p.x, heroAt.z - me.p.y));
          s.root.updateMatrixWorld(true);
          const was = s.root.matrixWorld.clone();
          me.yaw += Math.sign(off) * Math.min(Math.abs(off), 2 * dt);
          act.walk = Math.abs(off) > 0.05 ? 0.1 : 0;
          // (what he holds turned with him: his beats, which place it, wait meanwhile, and it stayed where it was as
          // his hands turned away from it)
          place();
          s.root.updateMatrixWorld(true);
          turnHeld(s.root.matrixWorld.clone().multiply(was.invert()));
        }
      } else {
        if (alongside && !alongside()) alongside = null;
        rounds.next();
      }
      // (a book's end let go of once no shut book is in his hands)
      if (!shutInHands()) act.pinchL = act.pinchR = null;
      // (a board his fingers lie on let go of once no beat lays them on it: kept while he's talked to, his beats waiting)
      if (!talking) {
        if (boardsAt.L !== tick) act.flatL = null;
        if (boardsAt.R !== tick) act.flatR = null;
      }
      tick++;
      act.minds = !talking && !roundsPlant.looksUp && MINDS.test(doing);
      offering(talking && offer);
      blendAims();
      place();
      room.held.visible = shown.held;
      room.openHeld.visible = shown.openHeld;
      room.cloth.visible = shown.cloth;
      // (the globe turning on, slowing)
      if (spin > 0.01) { room.globe.rotateY(spin * frameDt); spin *= Math.exp(-SPIN.slows * frameDt); }
      // (his body among the room's obstacles while he's up, and where he's talked to)
      const up = act.sit < 0.5 && !as.reader;
      body.x = me.p.x; body.z = me.p.y; body.r = up ? BODY : 0;
      // (and his chair's circle where the chair is: kept round it drawn out, tucked in it held a hero 40 cm off its back)
      if (tucked && room.chairBody && !as.reader) {
        room.chairBody.x = tucked.x - outward.x * room.chair.position.z;
        room.chairBody.z = tucked.z - outward.z * room.chair.position.z;
      }
      const f = fwd();
      if (up) {
        room.talk.at[0] = me.p.x; room.talk.at[1] = me.p.y;
        room.talk.stand[0] = me.p.x + f.x * 1.2; room.talk.stand[1] = me.p.y + f.z * 1.2;
      } else if (!as.reader) {
        room.talk.at[0] = talkAt[0]; room.talk.at[1] = talkAt[1];
        room.talk.stand[0] = talkStand[0]; room.talk.stand[1] = talkStand[1];
      }
      act.chair = movingChair;
      s.update(frameDt, hero, talking || speaking, said);
      // (a reader's book in his hand once his pose is made, later in his frame: `held`; the circlet Hollis's alone)
      if (!as.reader) {
        bookInHand();
        giftInHand();
      }
      // (his cloth in his right hand as his pose has it, under his palm: put where his hand was aimed, it stayed by the
      // spines as his arm fell short of them and as his pose followed, 11 cm off his palm)
      if (shown.cloth) {
        handRof().updateWorldMatrix(true, false);
        room.cloth.position.copy(g.worldToLocal(handRof().localToWorld(CLOTH_IN_HAND.clone())));
        room.cloth.quaternion.copy(g.getWorldQuaternion(new Quat()).invert().multiply(handRof().getWorldQuaternion(new Quat())));
      }
    },
  };
  return rounds$;
}
