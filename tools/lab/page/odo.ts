// `lab odo`: Odo's day in his shop as a player meets it (`src/entities/models/odoLife.ts`, posed by `merchant.ts`, his
// shop `src/world/houses/merchant.ts`). The hero walks in with Odo dusting his
// shelves: he must set the duster down, walk to his
// desk and greet the hero, looking at him, within `GREET_WITHIN`. The hero stays by the door; Odo goes back to work
// within `BACK_WITHIN`, and each of his tasks is taken up in turn and pictured at its heart (a jar lifted and set on
// the shelf, the shelves dusted, the dagger turned in his hands, the coin held up to his eye, a line written), with a
// glance at the hero now and then. Throughout, a foot the heroes' gait has planted (he walks on it as every folk figure
// does, folkGait.ts) must stay where it stands (`SLIP`: he never slides), no program may be compiled, and his update
// must cost no more than `COST` a frame by the browser's own clock (its figure is in the glance's notes: a line of the
// report must read the same on every run). `--canary` sets his feet afresh under him every frame, dragged along under
// his moving body, which the slip must catch. At his desk, each way of
// waiting held and a line written, no point of his hands
// may go into his open ledger (`odoLedger.ts`, #1068); `--ledger` reads that alone, its canary his hands sunk into it.
import { Maths, Mesh, Node, Quat, Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { RUST } from '../../../src/engine';
import { outsideOf } from '../../../src/data/houses';
import { enterRoom } from '../../../src/game/rooms';
import { portraitAlone, portraitMade, stepPortraits } from '../../../src/ui/guide/portraits';
import { groundHeight } from '../../../src/world/ground';
import type { Odo } from '../../../src/entities/models/merchant';
import { BODY_COST } from '../../../src/entities/models/person/dressed';
import type { OdoTask } from '../../../src/entities/models/odoLife';
import { bodyShape, overlaps } from '../../../src/entities/models/anatomy';
import { handCapsules, type HandJoints } from '../../../src/entities/models/hands';
import { segmentDistance } from './geometry';
import { slipOf } from './feet';
import { faceRead } from './folkFaces';
import { solePoints } from './soles';
import { toVillage } from './village';
import { PIPELINES } from '../../../src/engine/pipelinesAside';
import type { Waiting } from '../../../src/entities/models/odoLife';
import { INTO_LEDGER_MOST, handsIntoLedger } from './odoLedger';
import { handSkin, legSkin, type HandPoint, type Into as IntoLedger } from './odoHands';
import { freshPosture, judgePosture, readPosture, stoopCaught, type Posture } from './odoPosture';
import {
  PADS_OFF_MOST, PAD_ON_GLASS, TOUCH_MOST, intoBowl, intoCrates, intoJar, intoScale, padsOnJar, stickIntoShelves,
} from './odoTouch';
import { builtRoom } from './roomFrame';

/** `--canary`: his standing feet dragged along under him, and his hands sunk into his ledger; `--ledger`: his hands
 *  against his ledger alone; `--tasks`: only those tasks, from the hero by the door (none: the whole day). */
export interface OdoOptions {
  canary: boolean;
  ledger: boolean;
  motion: boolean;
  tasks: string[];
}

/** the most a standing foot may move a frame, and an ankle stand off where it's put (m) */
// (no worse than the heroes' own gait's, as Bertram's in `lab tavern`: `lab feet --class ranger --scenarios level`
// read 5.2 cm at its worst frame. On his own walker his ankles were reached to its feet, read by the ankle at 4 mm)
const SLIP = 0.055;
/** an ankle this near the floor is on it (m, as `lab tavern` reads Bertram's) */
const PLANTED = 0.13;
/** how soon he must greet the hero walking in, be back at work after, and come to each task's heart (s) */
const GREET_WITHIN = 9;
const BACK_WITHIN = 16;
const TASK_WITHIN = 40;
/** the most a frame of him may cost at its 90th percentile (ms): his day, his pose and his face, and his own body and
 *  what hangs on it */
const COST = { pose: 0.5, body: 1.2 };
/** the lab's frames a second */
const FPS = 60;
/** where the hero stands in the shop, by its door, out of reach of the counter (its frame) */
const BY_DOOR = { x: 0.6, z: 2.9 };

const programs = (): number => PIPELINES.made;
const realNow = (): number => (window as unknown as { __labClock: { realNow: () => number } }).__labClock.realNow();
const footName = (i: number): string => (i === 0 ? 'left' : 'right');
const mm = (m: number): string => (m * 1000).toFixed(1);
const secs = (frames: number): string => (frames / FPS).toFixed(1);

/** how far (m) his arm may go into the counter, his arms into his body, and the quill or the dagger's blade into a
 *  hand's capsules (a hand's surface, its fingers as their capsules: a pad pressed on a shaft is a millimetre or
 *  two) */
const INTO = { counter: 0.012, body: 0.02, held: 0.004 };
/** the counter's half length along x (shop.ts: 4.2 m and its top's overhang) */
const COUNTER_HALF = 2.15;

/** The deepest a check found, and where. */
interface Deepest { depth: number; at: string }

/** What is watched every frame he's posed: his feet, his ankles, his arms against the counter and his body, the quill
 *  and the dagger's blade against his hands; and his update's cost every frame. */
interface Watch {
  slip: number;
  slipAt: string;
  costs: number[];
  /** and what his own body and what hangs on it took of the frame besides */
  bodies: number[];
  counter: Deepest;
  body: Deepest;
  quill: Deepest;
  blade: Deepest;
  /** his hands into the jars, the scale and the gems' bowl, and the duster's stick into the shelves, each with the
   *  frame it went deepest past `TOUCH_MOST` pictured */
  touched: Record<Touched, Deepest & { worst?: Pictured }>;
  /** the body's worst moment pictured, as it was found */
  bodyAt?: Pictured;
  /** his head's most side tilt off his chest's up (degrees), and when */
  tilt: Deepest;
  /** the most of his left hand's digits off a jar's glass as he holds one (`PADS_OFF_MOST`), its pads' gaps then, and
   *  the frames he's held one steady (read from `HELD_STEADY` frames on) */
  pads: Deepest & { read: number };
  /** his spine, neck, eyes and shoulders as he restocks (`odoPosture.ts`) */
  posture: Posture;
}

/** the most his head may tilt to the side off his chest's up (degrees: from play, bent over the crate it rolled about
 *  45 off his neck, "no more than a slight side tilt"); the canary's roll (rad) */
const TILT_MOST = 12, TILT_CANARY = 0.6;
/** how many frames a jar must have been held for his pads to be read on it (his fingers close as he takes it) */
const HELD_STEADY = 20;

/** what his hands and the duster are read against */
type Touched = 'jar' | 'crate' | 'legs' | 'scale' | 'bowl' | 'stick';
const TOUCHED: Record<Touched, string> = {
  jar: 'his hand into a jar',
  crate: 'his hand into the crate',
  legs: 'his legs into the crate',
  scale: 'his hand into the scale',
  bowl: "his hand into the gems' tray",
  stick: "the duster's stick into a shelf",
};
/** the canary's plant: the jars and the scale read this much wider (m), the gems' tray's velvet this much higher (his
 *  hand comes no lower over it than 3.4 cm, taking a stone by its top: 1.5 and 3 cm higher reached nothing), the
 *  shelves 5 cm out past their edges (the stick's top stands 3 cm short of them) */
const TOUCH_CANARY: Record<Touched, number> = {
  jar: 0.015, crate: 0.015, legs: 0.15, scale: 0.015, bowl: 0.05, stick: 0.05,
};
/** how near the crates he must stand for his legs to be read against them (m) */
const BY_CRATE = 0.95;
/** how near a hand's wrist must be to a thing for its skin to be read against it (m) */
const TOUCH_NEAR = 0.4;

/** `found` kept in `deepest` if it's deeper */
function deeper(deepest: Deepest, depth: number, at: string): void {
  if (depth > deepest.depth) Object.assign(deepest, { depth, at });
}

/** How far the point `at` (the shop's frame) is inside the counter, or 0. */
function intoCounter(odo: Odo, at: Vec3): number {
  const { top, near, far } = odo.life.shop.counter;
  const depth = Math.min(at.x + COUNTER_HALF, COUNTER_HALF - at.x, at.z - near, far - at.z, top - at.y);
  return Math.max(0, depth);
}

/** His arms' points (the upper arm's middle, the elbow, the forearm's middle, the wrist) against the counter. */
function armsAgainstCounter(odo: Odo, seen: Watch): void {
  const j = odo.joints, shop = odo.root.parent!;
  const point = new Vec3();
  const elbow = new Vec3();
  const hand = new Vec3();
  const shoulder = new Vec3();
  const arms = [['left', j.shoulderL, j.elbowL, j.handL], ['right', j.shoulderR, j.elbowR, j.handR]] as const;
  for (const [name, s, e, h] of arms) {
    s.getWorldPosition(shoulder);
    e.getWorldPosition(elbow);
    h.getWorldPosition(hand);
    const points: [string, Vec3][] = [
      ['upper arm', shoulder.clone().lerp(elbow, 0.5)],
      ['elbow', elbow],
      ['forearm', elbow.clone().lerp(hand, 0.5)],
      ['wrist', hand],
    ];
    for (const [part, at] of points) {
      deeper(seen.counter, intoCounter(odo, shop.worldToLocal(point.copy(at))), `${odo.life.now}, his ${name} ${part}`);
    }
  }
}

/** where his hands are wanted this frame (his root's frame, and how far toward it), to say where a fault was */
function handsAimed(odo: Odo): string {
  const d = odo.life.doing;
  const at = (v: Vec3) => `${v.x.toFixed(2)},${v.y.toFixed(2)},${v.z.toFixed(2)}`;
  const elbow = (joint: Node) => at(odo.root.worldToLocal(joint.getWorldPosition(new Vec3())));
  const w = odo.life.walker;
  const inHand = odo.life.things.filter((t) => t.held).map((t) => `${t.obj.name || t.obj.type} in ${t.held}`);
  const held = inHand.join(', ') || 'nothing';
  const stand = `at ${w.x.toFixed(2)},${w.z.toFixed(2)} facing ${w.yaw.toFixed(2)}, holding ${held}; `;
  return ` (${stand}left to ${at(d.L.at)} by ${d.L.w.toFixed(2)}, its elbow at ${elbow(odo.joints.elbowL)}; right to `
    + `${at(d.R.at)} by ${d.R.w.toFixed(2)}, its elbow at ${elbow(odo.joints.elbowR)})`;
}

/** The capsules of `hand` in the world: each its two ends and its radius. */
function capsulesOf(hand: HandJoints): [Vec3, Vec3, number][] {
  return handCapsules(hand).map(([[ja, pa], [jb, pb], r]) => {
    const capsule: [Vec3, Vec3, number] = [
      ja.localToWorld(pa.clone()), jb.localToWorld(pb.clone()), r,
    ];
    return capsule;
  });
}

/** How far the segment a to b (`r` thick) goes into any of `hands`' capsules. */
function intoHands(hands: HandJoints[], a: Vec3, b: Vec3, r: number): number {
  let depth = 0;
  for (const hand of hands) {
    for (const [ca, cb, cr] of capsulesOf(hand)) depth = Math.max(depth, cr + r - segmentDistance(a, b, ca, cb));
  }
  return depth;
}

/** The quill's shaft past his pinch (from 3.5 cm up from its nib), and the dagger's blade, against his hands. */
function heldAgainstHands(odo: Odo, seen: Watch): void {
  const quill = odo.root.getObjectByName('odo quill shaft')?.parent;
  if (quill && quill.getWorldScale(new Vec3()).x > 0.5) {
    const a = quill.localToWorld(new Vec3(0, 0.035, 0));
    const b = quill.localToWorld(new Vec3(0, 0.21, 0));
    deeper(seen.quill, intoHands([odo.hands.L], a, b, 0.002), `${odo.life.now}, the quill`);
  }
  const dagger = odo.life.shop.blade.dagger;
  if (dagger.held) {
    const a = dagger.obj.localToWorld(new Vec3(0, 0.13, 0));
    const b = dagger.obj.localToWorld(new Vec3(0, 0.3, 0));
    deeper(seen.blade, intoHands([odo.hands.L], a, b, 0.004), `${odo.life.now}, the blade into his left hand`);
    deeper(seen.blade, intoHands([odo.hands.R], a, b, 0.004), `${odo.life.now}, the blade into his right hand`);
  }
}

/** The hero put at (x, z) of the shop's frame, facing `facing`. */
function standInShop(x: number, z: number, facing: number): void {
  const room = builtRoom('merchant');
  room.group.updateMatrixWorld(true);
  const at = room.group.localToWorld(new Vec3(x, 0, z));
  G.player.walkTo = null;
  G.player.place(new Vec3(at.x, groundHeight(at.x, at.z), at.z), facing);
}

/** His hands' skin against the jars, his scale and the gems' bowl where a wrist is near one, and the duster's stick
 *  against the shelves while he holds it (`canary`: each read wider, `TOUCH_CANARY`); the worst frame past
 *  `TOUCH_MOST` pictured. */
function touch(lab: Lab, odo: Odo, seen: Watch, canary: boolean): void {
  const life = odo.life, shop = life.shop, room = odo.root.parent!;
  const wrists = { L: odo.joints.handL, R: odo.joints.handR };
  const skins: Partial<Record<'L' | 'R', HandPoint[]>> = {};
  const skinOf = (hand: 'L' | 'R') => (skins[hand] ??= handSkin(odo, hand));
  const wristAt = (hand: 'L' | 'R') => room.worldToLocal(wrists[hand].getWorldPosition(new Vec3()));
  const near = (hand: 'L' | 'R', at: Vec3) => wristAt(hand).distanceTo(at) < TOUCH_NEAR;
  const read = (what: Touched, into: IntoLedger) => {
    const kept = seen.touched[what];
    const before = kept.worst ? kept.depth : TOUCH_MOST;
    const to = (arm: typeof life.doing.L) => `${arm.at.toArray().map((n) => n.toFixed(2))} by ${arm.w.toFixed(2)}`;
    const d = life.doing;
    const grip = d.pinch === 'coin' ? `, coin grip ${d.R.curl.toFixed(2)}, held ${d.coin}` : '';
    const hands = `left to ${to(d.L)}, right to ${to(d.R)}${grip}`;
    deeper(kept, into.depth, `${life.now}, ${into.at}; ${hands}`);
    if (canary || into.depth < before + 0.003) return;
    const notes = [`${TOUCHED[what]} by ${mm(into.depth)} mm (${life.now}, ${into.at})`];
    const framing =
      what === 'legs'
        ? { joint: 'kneeR', distance: 1.6 }
        : { joint: what === 'jar' ? 'odo handL' : 'odo handR', distance: what === 'stick' ? 1.1 : 0.6 };
    const atCrate = what === 'jar' || what === 'crate' || what === 'legs';
    const sides = what === 'stick' || atCrate ? [OVER_RIGHT, RIGHT, LEFT] : [FRONT, SIDE];
    kept.worst = pictureOdo(lab, odo, `odo-into-${what}`, sides, notes, framing);
  };
  const wide = (what: Touched) => (canary ? TOUCH_CANARY[what] : 0);
  for (const hand of ['L', 'R'] as const) {
    for (const jar of shop.stock.jars) {
      if (near(hand, jar.obj.getWorldPosition(new Vec3()).applyMatrix4(room.matrixWorld.clone().invert()))) {
        read('jar', intoJar(odo, jar, skinOf(hand), wide('jar')));
      }
    }
    const { crates } = shop.stock,
      lid = crates[1];
    if (near(hand, new Vec3(lid.x, lid.y + lid.h, lid.z)))
      read('crate', intoCrates(crates, skinOf(hand), wide('crate')));
    if (near(hand, shop.scale.drums[0].at)) read('scale', intoScale(shop.scale, skinOf(hand), wide('scale')));
    if (near(hand, shop.bowl.at)) read('bowl', intoBowl(shop.bowl, skinOf(hand), wide('bowl')));
  }
  const { crates } = shop.stock, { x, z } = life.walker;
  if (odo.worn.real?.body && Math.hypot(x - crates[0].x, z - crates[0].z) < BY_CRATE) {
    read('legs', intoCrates(crates, legSkin(odo), wide('legs')));
  }
  const duster = shop.dust.duster;
  if (!duster.held) return;
  const stick = stickIntoShelves(odo, duster, shop.dust.boards, wide('stick'));
  const w = life.walker;
  stick.at += `, he at ${w.x.toFixed(2)},${w.z.toFixed(2)} facing ${w.yaw.toFixed(2)}${w.arrived ? '' : ' walking'}`;
  read('stick', stick);
}
/** His head's side tilt off his chest's up every frame, and his left hand's pads on a jar he's held steady (`canary`:
 *  his head rolled `TILT_CANARY` and his fingers straightened off the glass, each of which must be caught). */
function headAndPads(odo: Odo, seen: Watch, canary: boolean): void {
  const { head, chest, handL } = odo.joints;
  if (canary) {
    head.rotateZ(TILT_CANARY);
    for (const digit of [...odo.hands.L.f, odo.hands.L.thumb]) for (const joint of digit.j) joint.rotation.x *= 0.2;
    odo.root.updateMatrixWorld(true);
  }
  const across = new Vec3(1, 0, 0).transformDirection(head.matrixWorld);
  const up = new Vec3(0, 1, 0).transformDirection(chest.matrixWorld);
  const tilt = Maths.radToDeg(Math.asin(Math.min(1, Math.abs(across.dot(up)))));
  deeper(seen.tilt, tilt, `${odo.life.now}, his look ${odo.life.doing.look.toArray().map((n) => n.toFixed(2))}`);
  const jar = odo.life.shop.stock.jars.find((thing) => thing.obj.parent === handL);
  heldFor = jar ? heldFor + 1 : 0;
  if (!jar || heldFor < HELD_STEADY) return;
  const pads = padsOnJar(odo, jar, handSkin(odo, 'L'));
  seen.pads.read++;
  const gaps = pads.gaps.map(({ digit, gap }) => `${digit} ${mm(gap)}`).join(', ');
  if (pads.off > seen.pads.depth || seen.pads.at === 'none') {
    Object.assign(seen.pads, { depth: pads.off, at: `${odo.life.now}: ${gaps} mm` });
  }
}
let heldFor = 0;

/** The canary's fault: his feet set afresh under his moving body every frame (the leg IK restarted from the pose),
 *  which is what sliding is. */
function dragFeet(odo: Odo): void {
  odo.legs.reset();
}

/** His update wrapped: timed, and his feet read after it each frame he's posed (`canary`: his feet dragged first). */
function watch(lab: Lab, odo: Odo, seen: Watch, canary: boolean): void {
  const update = odo.update.bind(odo);
  const shape = bodyShape(odo.joints, { L: odo.hands.L.vis, R: odo.hands.R.vis });
  const life = odo.life;
  const ankles = [odo.root.getObjectByName('odo ankleL')!, odo.root.getObjectByName('odo ankleR')!];
  // (each sole's points this frame and the last: a slip is the least any point on the floor moved, `slipOf`, as `lab
  // feet` reads the heroes': by the ankle, a foot turning on its ball read as a slide)
  const shapes = odo.legs.measureFeet();
  let soles: Vec3[][] = [[], []];
  const stood = [false, false];
  const now = new Vec3();
  odo.update = (dt, scene, far) => {
    if (canary) dragFeet(odo);
    const arrivals = life.arrivals;
    const start = realNow(), bodyWas = BODY_COST.joints + BODY_COST.cloth;
    update(dt, scene, far);
    const body = BODY_COST.joints + BODY_COST.cloth - bodyWas;
    seen.costs.push(realNow() - start - body);
    seen.bodies.push(body);
    // (stood in his place as the shop opens: no step)
    if (life.arrivals !== arrivals) stood.fill(false);
    if (!odo.posed) return;
    const shop = odo.root.parent!;
    shop.updateMatrixWorld(true);
    armsAgainstCounter(odo, seen);
    heldAgainstHands(odo, seen);
    touch(lab, odo, seen, canary);
    headAndPads(odo, seen, canary);
    readPosture(odo, seen.posture, canary);
    const into = overlaps(shape, 0)[0];
    if (into && into.depth > seen.body.depth + 0.01) {
      const notes = [`his ${into.limb} into his ${into.solid} by ${mm(into.depth)} mm, at ${life.now}`];
      seen.bodyAt = pictureOdo(lab, odo, 'odo-into-body', [FRONT, SIDE, BEHIND], notes, { distance: 2.2 });
    }
    if (into) deeper(seen.body, into.depth, `${life.now}, his ${into.limb} into his ${into.solid}${handsAimed(odo)}`);
    const solesWas = soles;
    soles = ankles.map((ankle, i) => solePoints(ankle, shapes[i]));
    odo.legs.feet.forEach((foot, i) => {
      ankles[i].getWorldPosition(now);
      // (planted by the leg IK both frames, near the floor: a foot swung low past it isn't one)
      const standing = foot.state === 'plant' && now.y - groundHeight(now.x, now.z) < PLANTED;
      if (standing && stood[i]) {
        const slip = slipOf(soles[i], solesWas[i]);
        if (slip > seen.slip) Object.assign(seen, { slip, slipAt: `${life.now}, his ${footName(i)} foot` });
      }
      stood[i] = standing;
    });
  };
}

/** Where a picture is taken from round Odo: an angle from his own front (rad, his left +), or (`room`) from the
 *  shop's door's way, or (`along`) along the way behind his counter from its further end; and its name. */
interface Side {
  angle: number;
  name: string;
  room?: boolean;
  along?: boolean;
  /** from above it at that angle (the lab's `above` view), not level with it */
  above?: boolean;
  below?: boolean;
}
const FRONT: Side = { angle: 0.5, name: 'front, three-quarters' };
const SIDE: Side = { angle: 1.4, name: 'side' };
/** facing a wall (stocking, dusting): from over each shoulder and from each side, on the room's open side */
const OVER_RIGHT: Side = { angle: -2.3, name: 'over his right shoulder' };
const RIGHT: Side = { angle: -1.5, name: 'his right' };
const OVER_LEFT: Side = { angle: 2.3, name: 'over his left shoulder' };
const LEFT: Side = { angle: 1.5, name: 'his left' };
/** straight behind him, and straight on from the room */
const BEHIND: Side = { angle: Math.PI, name: 'behind' };
const ROOM_ON: Side = { angle: 0, name: 'the room from its door', room: true };
/** over his hand from above and in front, as the player looks down on him writing */
const ABOVE: Side = { angle: 0.3, name: 'from above', above: true };
/** how far round from the hero's facing the lab's `above` view looks from (lab.ts's close-ups) */
const ABOVE_TURN = Math.PI + 0.35;
/** walking or turning: from the room's side, wherever he faces (from its left the armour stand stood in the way) */
const ROOM: Side = { angle: -0.6, name: 'from the room', room: true };
/** his legs and steps, which the counter hides from the room */
const ALONG: Side = { angle: 0, name: 'along behind the counter', room: true, along: true };

/** The camera's way from Odo for `side`, as an angle in the shop's frame. */
function sideYaw(odo: Odo, side: Side): number {
  const walker = odo.life.walker;
  if (side.along) return walker.x < 0 ? Math.PI / 2 : -Math.PI / 2;
  return (side.room ? 0 : walker.yaw) + side.angle;
}

/** How a picture of him is framed: from how far, and on what (one of his joints by name, or a point of his root's
 *  frame; his middle by default). */
interface Framing {
  distance?: number;
  joint?: string;
  point?: Vec3;
  /** how far above the joint (m, the world's up) */
  lift?: number;
}

/** Where `framing` points in the world. */
function framedOn(odo: Odo, framing: Framing): Vec3 {
  odo.root.updateMatrixWorld(true);
  const joint = framing.joint ? odo.root.getObjectByName(framing.joint) : undefined;
  if (joint) return joint.getWorldPosition(new Vec3()).add(new Vec3(0, framing.lift ?? 0, 0));
  return odo.root.localToWorld((framing.point ?? new Vec3(0, 1.0, 0.1)).clone());
}

/**
 * Odo pictured from each of `sides`, framed as `framing` says. The lab's views turn with the hero's facing, so the
 * hero (who is out of the picture) is turned for each to put the camera there, and turned back.
 */
function pictureOdo(
  lab: Lab, odo: Odo, label: string, sides: Side[], notes: string[], framing: Framing = {},
): Pictured {
  const shop = odo.root.parent!;
  const at = framedOn(odo, framing);
  const distance = framing.distance ?? 3.2;
  const turn = shop.getWorldQuaternion(new Quat());
  const keep = G.player.facing;
  const tiles: Pictured['tiles'] = [];
  for (const side of sides) {
    const yaw = sideYaw(odo, side);
    const way = new Vec3(Math.sin(yaw), 0, Math.cos(yaw)).applyQuaternion(turn);
    // (the 'front' view looks from the hero's facing; 'above' from half a turn and a little round from it, high)
    G.player.facing = Math.atan2(way.x, way.z) - (side.above ? ABOVE_TURN : side.below ? 1.1 : 0);
    const shot = lab.picture(label, [side.above ? 'above' : side.below ? 'below' : 'front'], [], { at, distance });
    tiles.push(...shot.tiles.map((tile) => ({ ...tile, view: side.name })));
  }
  G.player.facing = keep;
  return { label, tiles, notes };
}

/** Frames stepped until `done` (at most `limit` s of them): the frames it took, or -1. */
async function stepUntil(lab: Lab, done: () => boolean, limit: number): Promise<number> {
  for (let frame = 0; frame < limit * FPS; frame++) {
    if (done()) return frame;
    await lab.step(1);
  }
  return done() ? limit * FPS : -1;
}

/** A close-up taken with a task's heart. */
interface CloseUp {
  label: string;
  sides: Side[];
  framing: Framing;
  notes: string;
}

/** A task's heart: the moment it's pictured at (once `at` holds, `wait` s after), from where, and its close-ups. */
interface Heart {
  task: OdoTask;
  at: (odo: Odo) => boolean;
  wait: number;
  sides: Side[];
  notes: string;
  closeUps?: CloseUp[];
  /** Follow the coin down to the pan again before switching to the gem. */
  coin?: boolean;
  /** taken up afresh even if it's the task under way, `prepare`d first (a coin or a gem weighed, in turn) */
  again?: boolean;
  prepare?: (odo: Odo) => void;
}
const HEARTS: Heart[] = [
  {
    task: 'stock', at: (o) => o.life.shop.stock.jars[0].held === 'L', wait: 0.1, sides: [LEFT, FRONT, OVER_RIGHT],
    notes: 'stocking: a jar taken up from the crate, his hand round its belly',
    closeUps: [{
      label: 'odo-grip-jar', sides: [LEFT, FRONT, OVER_LEFT], framing: { joint: 'odo handL', distance: 0.6 },
      notes: 'the jar in his hand, as he takes it from the crate',
    }],
  },
  {
    task: 'stock', at: (o) => o.life.shop.stock.jars[1].held === 'L', wait: 1.1, sides: [OVER_RIGHT, RIGHT],
    notes: 'stocking: the second jar set on the shelf',
  },
  {
    task: 'dust', at: (o) => !!o.life.doing.dusting, wait: 0.5, sides: [OVER_RIGHT, RIGHT],
    notes: 'dusting the shelves',
    closeUps: [{
      label: 'odo-grip-duster', sides: [RIGHT, OVER_RIGHT], framing: { joint: 'odo handR', distance: 0.9 },
      notes: 'the duster in his hand, its stick short of the shelf, its feathers over the row',
    }, {
      label: 'odo-shoulder', sides: [OVER_RIGHT, BEHIND], framing: { joint: 'odo shoulderR', distance: 1.0 },
      notes: 'his shoulder from above and behind: the sleeve closed at its top',
    }],
  },
  {
    task: 'inspect', at: (o) => o.life.shop.blade.dagger.held === 'R', wait: 2.2, sides: [FRONT, SIDE],
    notes: 'looking over the dagger, turning it in his hands',
    closeUps: [{
      label: 'odo-elbow', sides: [SIDE, FRONT], framing: { joint: 'odo elbowR', distance: 0.9 },
      notes: 'his elbow bent: the rolled sleeve and the forearm',
    }, {
      label: 'odo-grip-dagger', sides: [FRONT, SIDE, ABOVE], framing: { joint: 'odo handR', distance: 0.7 },
      notes: 'the dagger in his hands',
    }],
  },
  {
    task: 'weigh', coin: true, at: (o) => o.life.doing.pinch === 'coin', wait: 2.6, sides: [FRONT, SIDE],
    again: true, prepare: (o) => { o.life.weighed = 0; },
    notes: 'a coin from the scale held up to his eye',
    closeUps: [{
      label: 'odo-grip-coin', sides: [FRONT, SIDE], framing: { joint: 'odo coin', distance: 0.5 },
      notes: 'the coin pinched in his fingers',
    }, {
      label: 'odo-scale', sides: [FRONT, ABOVE], framing: { point: new Vec3(-0.5, 1.22, 0.6), distance: 1.0 },
      notes: 'his scale and the gems in their bowl',
    }, {
      label: 'odo-pan-reach', sides: [FRONT, ABOVE], framing: { joint: 'odo handR', distance: 0.55 },
      notes: 'his hand at the scale\'s pan',
    }],
  },
  {
    task: 'weigh', at: (o) => o.life.doing.gem, wait: 2.6, sides: [FRONT, SIDE], again: true,
    prepare: (o) => { o.life.weighed = 1; },
    notes: 'a gem from the bowl held up to his eye',
    closeUps: [{
      label: 'odo-grip-gem', sides: [FRONT, SIDE], framing: { joint: 'odo gem', distance: 0.5 },
      notes: 'the gem pinched in his fingers',
    }],
  },
  {
    task: 'write', at: (o) => o.life.doing.quill, wait: 2.5, sides: [FRONT, SIDE],
    notes: 'writing in his ledger',
    closeUps: [
      {
        label: 'odo-pen',
        sides: [FRONT, SIDE, ABOVE],
        framing: { joint: 'odo handL', distance: 0.55 },
        notes: 'his hand on the pen, writing',
      },
      {
        label: 'odo-tailoring',
        sides: [SIDE, { ...BEHIND, below: true, name: 'low behind' }],
        framing: { joint: 'odo hips', distance: 1.45 },
        notes: 'waistcoat, belt and breeches as he bends',
      },
      {
        label: 'odo-counter',
        sides: [{ angle: 0, name: 'across the desk' }, FRONT, { angle: -0.7, name: 'from his right' }],
        framing: { joint: 'odo neck', distance: 1.95 },
        notes: 'how his hat, face and collar read together',
      },
      {
        label: 'odo-profile',
        sides: [{ ...FRONT, below: true, name: 'under the brim' }, SIDE, { angle: -0.3, name: 'from his right' }],
        framing: { joint: 'odo head', lift: 0.1, distance: 0.94 },
        notes: 'his brow, cheeks and chin as he looks down',
      },
    ],
  },
];

/** How far (degrees) his head's way is off the hero's, flat. */
function headOffHero(odo: Odo): number {
  const head = odo.root.getObjectByName('odo head')!;
  const at = head.getWorldPosition(new Vec3());
  const ahead = new Vec3(0, 0, 1).applyQuaternion(head.getWorldQuaternion(new Quat()));
  ahead.setY(0).normalize();
  const toHero = G.player.pos.clone().sub(at).setY(0).normalize();
  return Maths.radToDeg(Math.acos(Maths.clamp(ahead.dot(toHero), -1, 1)));
}

/** Where the duster is: in his hand, in its pot, or set down on the counter. */
function dusterIs(odo: Odo): string {
  const duster = odo.life.shop.dust.duster;
  if (duster.held) return 'still in his hand';
  return duster.at.pos.distanceTo(duster.home.pos) < 0.02 ? 'in its pot' : 'set down on the counter';
}

/** The hero walks in on Odo dusting: the duster set down, his desk reached, the hero greeted and looked at. */
async function walkIn(lab: Lab, odo: Odo, lines: string[], problems: string[], moments: Pictured[]): Promise<void> {
  const life = odo.life;
  const out = outsideOf('merchant');
  G.player.place(new Vec3(out.x, groundHeight(out.x, out.z), out.z), out.facing + Math.PI);
  await lab.step(5);
  // (some way into his dusting as the shop is come into)
  life.asked = 'dust';
  enterRoom('merchant');
  await lab.until(() => G.arena.room === 'merchant', 600, 'the shop never opened');
  standInShop(BY_DOOR.x, BY_DOOR.z, Math.PI);
  await lab.step(2);
  lines.push(`walked in: he was ${life.now === 'serve' ? 'serving' : `at ${life.now}`}`);
  moments.push(pictureOdo(lab, odo, 'odo-greet-1-noticed', [ROOM, ALONG], ['the hero walks in: Odo stops dusting']));
  const walking = await stepUntil(lab, () => life.walker.speed > 0.3, 4);
  if (walking >= 0) {
    const notes = ['he walks to his desk, a step at a time'];
    moments.push(pictureOdo(lab, odo, 'odo-greet-2-walking', [ALONG, ROOM], notes));
    moments.push(await walkFrames(lab, odo));
  }
  const desk = life.shop.desk;
  const atDesk = () => Math.hypot(life.walker.x - desk.x, life.walker.z - desk.z) < 0.05 && life.walker.arrived;
  const reached = await stepUntil(lab, atDesk, GREET_WITHIN);
  if (reached < 0) problems.push(`walked in on, he wasn't at his desk within ${GREET_WITHIN} s (${life.now})`);
  await lab.step(Math.round(0.6 * FPS));
  const greets = ['at his desk he nods and raises a hand to the hero'];
  moments.push(pictureOdo(lab, odo, 'odo-greet-3-greets', [FRONT, SIDE], greets, { distance: 3 }));
  moments.push(await lab.screen('odo-greet-4-player', ['as the player sees him greet them']));
  // (what the frame the player sees takes to draw: the screen's render just drawn)
  // (the engine's counts: three's `info.render` is its own, the overlays' alone under the engine)
  const drawn = RUST.bridge?.stats;
  lines.push(`the shop as the player sees it: ${drawn?.draws ?? 0} draws, ${drawn?.triangles ?? 0} triangles`);
  const off = headOffHero(odo);
  lines.push(`greeting: at his desk ${reached >= 0 ? `after ${secs(reached)} s` : 'never'}, `
    + `his head ${off.toFixed(0)} deg off the hero`);
  if (off > 25) problems.push(`greeting, his head is ${off.toFixed(0)} deg off the hero`);
  lines.push(`the duster: ${dusterIs(odo)}`);
  if (odo.life.shop.dust.duster.held) problems.push('greeting, he still holds the duster');
  // (waiting at his desk for the hero, and the room round him)
  await lab.step(Math.round(2.5 * FPS));
  const waits = ['waiting at his desk while the hero looks round'];
  moments.push(pictureOdo(lab, odo, 'odo-waiting', [FRONT, SIDE], waits, { distance: 2.6 }));
  // (his face close, from the front, each side and behind: his ears against his head, under his hat's brim)
  const faceSides: Side[] = [
    { angle: 0, name: 'front' }, { angle: 1.5, name: 'his left' }, { angle: -1.5, name: 'his right' }, BEHIND,
  ];
  // (framed on his eyes, a hand over the head's joint: on the joint, it showed his beard and not his ears)
  const face = { joint: 'odo head', distance: 0.55, lift: 0.1 };
  moments.push(pictureOdo(lab, odo, 'odo-face', faceSides, ['his face and ears, close'], face));
  // (his elbow at the rolled sleeve, bent as his hands rest on the counter, from his side and behind)
  const elbowSides: Side[] = [{ angle: 1.6, name: 'his left' }, { angle: 2.4, name: 'behind his left' }];
  const elbowAt = { joint: 'odo elbowL', distance: 0.5 };
  moments.push(pictureOdo(lab, odo, 'odo-elbow-bent', elbowSides, ['his elbow bent, at the rolled sleeve'], elbowAt));
  const room = ['his shop round him: shelves, crate, counter, scale, ledger'];
  const roomFraming = { point: new Vec3(0, 1.2, 0.4), distance: 5 };
  moments.push(pictureOdo(lab, odo, 'odo-room', [ROOM_ON, ROOM], room, roomFraming));
  // (the showpieces: the sword on its velvet board behind his desk, and the circlet on its stand at the counter's end)
  const sword = { point: new Vec3(-0.1, 1.6, -0.8), distance: 1.9 };
  moments.push(pictureOdo(lab, odo, 'odo-showpiece-sword', [{ angle: 0.45, name: 'from the counter', room: true }],
    ['the showpiece behind his desk'], sword));
  const circlet = { point: new Vec3(-1.85, 1.2, 0.7), distance: 0.75 };
  moments.push(pictureOdo(lab, odo, 'odo-showpiece-circlet', [{ angle: 0.5, name: 'from the counter', room: true }],
    ['the circlet on its stand'], circlet));
  // (the display table by the door, from above as the player sees it and level with it; in his frame at his desk)
  const table = { point: new Vec3(-1.7, 0.85, 4.35), distance: 1.6 };
  const tableSides: Side[] = [
    { angle: 1.2, name: 'from above, as the player sees it', room: true, above: true },
    { angle: 0.9, name: 'level with it', room: true },
  ];
  moments.push(pictureOdo(lab, odo, 'odo-display-table', tableSides, ['the display table by the door'], table));
}

/** His walk in four frames a fifth of a second apart, from along behind the counter, framed on his legs. */
async function walkFrames(lab: Lab, odo: Odo): Promise<Pictured> {
  const tiles: Pictured['tiles'] = [];
  for (let frame = 0; frame < 4; frame++) {
    const legs = { point: new Vec3(0, 0.75, 0), distance: 2.6 };
    const shot = pictureOdo(lab, odo, 'odo-walk-frames', [ALONG], [], legs);
    tiles.push(...shot.tiles.map((tile) => ({ ...tile, view: `${(frame * 0.2).toFixed(1)} s` })));
    await lab.step(Math.round(0.2 * FPS));
  }
  // (from low behind as he walks along behind the counter, the one way nothing stands between: what he wears under
  // his waistcoat, which a low camera sees)
  const low = { point: new Vec3(0, 0.55, 0), distance: 1.7 };
  const behind = pictureOdo(lab, odo, 'odo-walk-frames', [BEHIND, SIDE], [], low);
  tiles.push(...behind.tiles.map((tile) => ({ ...tile, view: `low, ${tile.view}` })));
  return { label: 'odo-walk-frames', tiles, notes: ['his walk, a fifth of a second apart; then from low behind'] };
}

/** The hero stood by the shop's door, in it (`--tasks`: no walk-in). */
async function byTheDoor(lab: Lab): Promise<void> {
  if (G.arena.room !== 'merchant') {
    enterRoom('merchant');
    await lab.until(() => G.arena.room === 'merchant', 600, 'the shop never opened');
  }
  standInShop(BY_DOOR.x, BY_DOOR.z, Math.PI);
  await lab.step(2);
}

/** Compare the merchant and scholar under the same portrait lights, away from the shop's candles. */
async function compareFolk(lab: Lab, moments: Pictured[], problems: string[]): Promise<void> {
  const tiles: Pictured['tiles'] = [];
  for (const id of ['odo', 'scholar'] as const) {
    void portraitAlone(id);
    for (let frame = 0; frame < 600 && !portraitMade(id); frame++) {
      stepPortraits(false);
      await lab.step(1);
      await window.__labClock.realFrame();
    }
    const pic = portraitMade(id);
    if (!pic) problems.push(`no card portrait for ${id}`);
    else tiles.push({ view: id, png: pic.toDataURL(), width: pic.width, height: pic.height });
  }
  if (tiles.length) moments.push({ label: 'odo-portraits', tiles, notes: ['Odo and Brother Hollis on their cards'] });
}

const COIN_LIFT = 1.1;
/** Follow the whole exchange at the scale. A still at eye level misses both turns of the wrist. */
async function coinPass(
  lab: Lab, odo: Odo, taking: boolean, lines: string[], problems: string[], moments: Pictured[],
): Promise<void> {
  const hand = odo.joints.handR, d = odo.life.doing;
  const label = taking ? 'pickup' : 'return';
  const coin = odo.root.getObjectByName('odo coin')!;
  const down = new Vec3(0, -1, 0);
  let peak = 0, transfer = -1, gap = Infinity, contact = 0, samples = 0, next = taking ? 24 : 96;
  const tiles: Pictured['tiles'] = [];
  for (let i = 0; i < FPS * 5 && d.pinch === 'coin'; i++) {
    if (odo.posed) {
      const bend = Maths.radToDeg(down.angleTo(down.clone().applyQuaternion(hand.quaternion)));
      peak = Math.max(peak, bend);
      const changed = (coin.scale.x > 0.5) === taking && transfer < 0;
      if (changed) {
        transfer = i;
        contact = bend;
        gap = odo.root.parent!.worldToLocal(coin.getWorldPosition(new Vec3())).distanceTo(odo.life.shop.pan);
      }
      if (changed || i >= next) {
        next = i + 24;
        const at = odo.root.worldToLocal(hand.getWorldPosition(new Vec3()));
        const frame = pictureOdo(lab, odo, label, [RIGHT], [], { point: at, distance: 1.05 });
        tiles.push({ ...frame.tiles[0], view: (changed ? 'contact' : '#' + i) + ', ' + bend.toFixed(0) + ' deg' });
      }
      samples++;
    }
    if (taking && transfer >= 0 && i - transfer >= COIN_LIFT * FPS) break;
    await lab.step(1);
  }
  lines.push(
    `coin ${label}: ${samples} poses, peak bend ${peak.toFixed(1)} deg, at contact ${contact.toFixed(1)} deg, gap ` +
    `${mm(gap)} mm`
  );
  if (transfer < 0 || !samples || (!taking && d.pinch)) problems.push('coin ' + label + ': incomplete transfer');
  if (peak > 50 || contact > 35 || gap > 0.01) problems.push('coin ' + label + ': bent wrist or missed the stack');
  moments.push({ label: 'odo-coin-' + label, tiles, notes: ['right wrist, frame and bend in degrees'] });
}

/** Each task taken up in turn and pictured at its heart (`only`: those tasks alone). */
async function eachTask(
  lab: Lab, odo: Odo, lines: string[], problems: string[], moments: Pictured[], only: string[] = [],
): Promise<void> {
  const life = odo.life;
  for (const heart of HEARTS) {
    if (only.length && !only.includes(heart.task)) continue;
    if (life.now !== heart.task || heart.again) {
      heart.prepare?.(odo);
      life.force(heart.task);
      await lab.step(1);
    }
    const found = await stepUntil(lab, () => life.now === heart.task && heart.at(odo), TASK_WITHIN);
    if (found < 0) {
      problems.push(`${heart.task}: never came to "${heart.notes}" (at ${life.now})`);
      continue;
    }
    if (heart.coin) await coinPass(lab, odo, true, lines, problems, moments);
    await lab.step(Math.round((heart.wait - (heart.coin ? COIN_LIFT : 0)) * FPS));
    moments.push(pictureOdo(lab, odo, `odo-${heart.task}-${moments.length}`, heart.sides, [heart.notes]));
    for (const close of heart.closeUps ?? []) {
      moments.push(pictureOdo(lab, odo, close.label, close.sides, [close.notes], close.framing));
    }
    lines.push(`${heart.task}: "${heart.notes}" after ${secs(found)} s`);
    if (heart.coin) {
      coinInFingers(odo, lines, problems);
      await coinPass(lab, odo, false, lines, problems, moments);
    }
  }
}

/** how far the coin's middle may be from the nearest of his digits' last joints (m): its last segment (about 2 cm)
 *  and the coin's half (1.7 cm) held out past its pad; in his palm it was 4 cm off */
const COIN_NEAR = 0.045;

/** The coin as he holds it up: shown at its size, in his right hand, its middle within `COIN_NEAR` of his
 *  fingertips (from play: stuck to the middle of a flat palm, "never seen a person hold a coin
 *  like that"). */
function coinInFingers(odo: Odo, lines: string[], problems: string[]): void {
  const coin = odo.root.getObjectByName('odo coin');
  const hand = odo.root.getObjectByName('odo handR');
  if (!coin || !hand) {
    problems.push('weigh: no coin or right hand to read');
    return;
  }
  odo.root.updateMatrixWorld(true);
  const at = coin.getWorldPosition(new Vec3());
  // (the nearest of his digits' last joints, each a leaf of the hand's joints, its tip's segment)
  let near = Infinity;
  hand.traverse((joint) => {
    // (a joint with no child that is no mesh: the coin and the gem, meshes on the hand, are no fingertip joint)
    if (joint.children.length || joint instanceof Mesh) return;
    near = Math.min(near, joint.getWorldPosition(new Vec3()).distanceTo(at));
  });
  const size = coin.getWorldScale(new Vec3()).x;
  lines.push(`weigh: the coin at ${size > 0.5 ? 'its size' : 'no size'}, ${(near * 100).toFixed(1)} cm from his `
    + `nearest fingertip joint, in his ${coin.parent === hand ? 'right hand' : 'other place'}`);
  if (size < 0.5) problems.push('weigh: the coin is not shown as he holds it up');
  if (near > COIN_NEAR) {
    problems.push(`weigh: the coin is ${(near * 100).toFixed(1)} cm from his fingertips, not in them`);
  }
}

/** The watch's verdicts: his feet, the programs, his cost (its figure returned for a picture's notes). */
function judge(seen: Watch, compiled: number, lines: string[], problems: string[], stocked = true): string {
  lines.push(`feet: a planted foot moved at most ${mm(seen.slip)} mm a frame (${seen.slipAt || 'none'})`);
  lines.push(`programs compiled in the shop: ${compiled}`);
  const checks: [string, Deepest, number][] = [
    ['his arm into the counter', seen.counter, INTO.counter], ['his arm into his body', seen.body, INTO.body],
    ['the quill into his hand', seen.quill, INTO.held], ["the dagger's blade into his hands", seen.blade, INTO.held],
    ...(Object.keys(TOUCHED) as Touched[]).map((what): [string, Deepest, number] => {
      return [TOUCHED[what], seen.touched[what], TOUCH_MOST];
    }),
  ];
  for (const [what, deepest, most] of checks) {
    lines.push(`${what}: at most ${mm(deepest.depth)} mm (${deepest.at})`);
    if (deepest.depth > most) problems.push(`${what} by ${mm(deepest.depth)} mm (${deepest.at})`);
  }
  const tilt = seen.tilt.depth.toFixed(1);
  lines.push(`his head: tilted at most ${tilt} degrees to the side off his chest (${seen.tilt.at})`);
  if (seen.tilt.depth > TILT_MOST) problems.push(`his head tilted ${tilt} degrees to the side (${seen.tilt.at})`);
  if (seen.pads.read) {
    const past = `past ${mm(PAD_ON_GLASS)} mm`;
    lines.push(`a jar held: at most ${seen.pads.depth} of his digits' pads off its glass (${past}), `
      + `over ${seen.pads.read} frames (${seen.pads.at})`);
    if (seen.pads.depth > PADS_OFF_MOST) {
      problems.push(`${seen.pads.depth} of his digits off the jar's glass (${seen.pads.at})`);
    }
  }
  if (stocked) judgePosture(seen.posture, lines, problems);
  if (seen.slip > SLIP) problems.push(`a planted foot slid ${mm(seen.slip)} mm in a frame (${seen.slipAt})`);
  if (compiled) problems.push(`${compiled} programs compiled in the shop`);
  const spent = (
    [
      ['his pose', seen.costs, COST.pose],
      ['his own body', seen.bodies, COST.body],
    ] as const
  ).map(([what, costs, most]) => {
    const sorted = [...costs].sort((a, b) => a - b);
    const mean = sorted.reduce((sum, cost) => sum + cost, 0) / Math.max(1, sorted.length);
    const p90 = sorted[Math.floor(sorted.length * 0.9)] ?? 0;
    if (p90 > most) problems.push(`${what} took ${p90.toFixed(3)} ms a frame at its 90th percentile, over ${most}`);
    return `${what}: ${mean.toFixed(3)} ms a frame on average, ${p90.toFixed(3)} at the 90th percentile`;
  });
  lines.push(...spent);
  return spent.join('; ');
}

/** Open the real shop on each task, read the hands before another update, then through the greeting.
 *  Read in his frame, so a turn of the whole shopkeeper doesn't count as a flick of the wrist. */
async function motion(lab: Lab, odo: Odo, canary: boolean): Promise<Report> {
  const { life, joints: j, root } = odo, { duster } = life.shop.dust;
  const problems: string[] = [], lines: string[] = [], moments: Pictured[] = [];
  life.asked = 'write';
  await byTheDoor(lab);
  // Keep the hero out of the close-ups. He can browse here between the desk and the door.
  standInShop(0, 0.55, Math.PI);
  lab.drawing = false;
  const hands = [j.handL, j.handR];
  const local = (o: Node) => root.worldToLocal(o.getWorldPosition(new Vec3()));
  const turn = (o: Node) => root.getWorldQuaternion(new Quat()).invert().multiply(o.getWorldQuaternion(new Quat()));
  const grip = () =>
    duster.held === 'R' && duster.obj.parent === j.handR && duster.obj.position.distanceTo(duster.grip.pos) < 0.001;
  let scale = 0;
  let fastest = 0;
  let caught = false;
  for (const task of ['stock', 'weigh', 'weigh', 'inspect', 'write', 'dust'] as const) {
    const before = life.arrivals;
    G.arena.showRoom(null);
    life.asked = task;
    G.arena.showRoom('merchant');
    const d = life.doing;
    const active =
      task === 'dust'
        ? grip()
        : task === 'stock'
          ? life.shop.stock.jars.some(t => t.obj.parent === j.handL)
          : task === 'inspect'
            ? life.shop.blade.dagger.obj.parent === j.handR
            : task === 'weigh'
              ? d.coin || d.gem
              : d.quill;
    if (life.arrivals !== before + 1 || life.now !== task || !active)
      problems.push(`${task}: missing first pose or prop`);
    const name = d.gem ? 'gem' : d.coin ? 'coin' : task;
    const sides = task === 'dust' ? [OVER_RIGHT, RIGHT] : task === 'stock' ? [LEFT, FRONT] : [FRONT, SIDE];
    moments.push(
      pictureOdo(lab, odo, 'odo-entry-' + name, sides, ['before the first step'], {
        point: new Vec3(0, 1.38, 0.18),
        distance: 3.7,
      })
    );
    if (task === 'dust') {
      const at = local(duster.obj);
      if (!(await faceRead('odo')) || !grip() || at.distanceTo(local(duster.obj)) > 0.001)
        problems.push('portrait disturbed his duster');
    }
    const last = hands.map(local), turns = hands.map(turn);
    const lastDuster = local(duster.obj);
    let moved = 0, twist = 0, bent = 0, samples = 0, elapsed = 0, waving = false;
    let peak = '', turnPeak = '';
    const update = odo.update;
    odo.update = (dt, scene, far) => {
      update(dt, scene, far);
      elapsed += dt;
      if (!odo.posed || !elapsed) return;
      if (task === 'dust' && duster.held) {
        const here = local(duster.obj);
        fastest = Math.max(fastest, here.distanceTo(lastDuster) / elapsed);
        lastDuster.copy(here);
      }
      for (const [i, hand] of hands.entries()) {
        const at = local(hand), q = turn(hand);
        if (canary && task === 'dust' && !samples && i === 1) at.y -= 0.4;
        const when = () =>
          `${life.now} ${i ? 'R' : 'L'} #${samples} dt=${elapsed.toFixed(3)}, ` +
          `${last[i].toArray().map(x => x.toFixed(2))} to ${at.toArray().map(x => x.toFixed(2))}`;
        if (at.distanceTo(last[i]) / elapsed > moved) peak = when();
        if (q.angleTo(turns[i]) / elapsed > twist) turnPeak = when();
        moved = Math.max(moved, at.distanceTo(last[i]) / elapsed);
        twist = Math.max(twist, q.angleTo(turns[i]) / elapsed);
        if (life.serving && !life.things.some(t => t.held) && !d.L.round) {
          if (i === 1 && d.onCounter) scale = Math.max(scale, intoScale(life.shop.scale, handSkin(odo, 'R'), 0).depth);
          const down = new Vec3(0, -1, 0);
          bent = Math.max(bent, Maths.radToDeg(down.angleTo(down.clone().applyQuaternion(hand.quaternion))));
          if (d.onCounter && d.R.w > 0.95 && at.y > 1.25 && i === 1) waving = true;
        }
        last[i].copy(at);
        turns[i].copy(q);
      }
      elapsed = 0;
      samples++;
    };
    try {
      if (await stepUntil(lab, () => waving, 13) < 0) problems.push(name + ': missed greeting ' + handsAimed(odo));
      await lab.step(12);
      if (task === 'dust') {
        moments.push(
          pictureOdo(lab, odo, 'odo-wave', [FRONT, SIDE], ['greeting'], {
            point: new Vec3(0, 1.32, 0.18),
            distance: 3.6,
          })
        );
        const front = life.shop.counter.front;
        standInShop(front.x, front.z, Math.PI);
        for (const way of WAYS) {
          life.holdWaiting = way;
          if (await stepUntil(lab, () => life.waiting === way, 9) < 0) problems.push('missed ' + way);
          await lab.step(2 * FPS);
          moments.push(
            pictureOdo(lab, odo, 'odo-wait-' + way, [FRONT, SIDE], [way], {
              point: new Vec3(0, 1.32, 0.18),
              distance: 3.6,
            })
          );
        }
        life.holdWaiting = null;
        if (duster.obj.parent !== root.parent || duster.obj.position.distanceTo(duster.home.pos) > 0.002)
          problems.push('duster left out');
      }
    } finally {
      odo.update = update;
    }
    lines.push(
      `${name}: ${samples} poses, peak wrist ${moved.toFixed(2)} m/s, ${
        twist.toFixed(1)
      } rad/s, greeting and rest bend ${
        bent.toFixed(1)
      } deg`
    );
    if (moved > 4 || twist > 13 || bent > 50 || !samples)
      problems.push(name + ': wrist jump or excessive bend, peak ' + peak + ', turn ' + turnPeak);
    if (task === 'dust' && moved > 4) caught = true;
  }
  lines.push('duster in hand: peak ' + fastest.toFixed(2) + ' m/s');
  if (fastest < 0.15 || fastest > 4) problems.push('duster frozen or jumped in hand');
  lines.push('greeting and rest, right hand into scale: ' + mm(scale) + ' mm');
  if (scale > TOUCH_MOST) problems.push('his right hand went into the scale');
  return canaryJudged(
    { text: lines.join('\n'), problems, moments },
    canary,
    caught,
    'right wrist dropped 40 cm on entry'
  );
}

/** Observe Odo’s routine in the shop. */
export async function odo(lab: Lab, options: OdoOptions): Promise<Report> {
  heldFor = 0;
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  await toVillage(lab);
  const odo = G.arena.rooms.merchant?.odo?.();
  if (!odo) return { text: 'no Odo', problems: ['the shop or Odo is not built'], moments };
  lab.drawing = true;
  if (options.motion) return motion(lab, odo, options.canary);
  if (options.ledger) {
    const report = { text: 'his hands against his ledger', problems, moments };
    const caught = await atLedger(lab, odo, report, options.canary);
    return canaryJudged(report, options.canary, caught, 'his hands sunk into his ledger');
  }
  const none = (): Deepest => ({ depth: 0, at: 'none' });
  const seen: Watch = {
    slip: 0, slipAt: '', costs: [], bodies: [], counter: none(), body: none(), quill: none(), blade: none(),
    touched: { jar: none(), crate: none(), legs: none(), scale: none(), bowl: none(), stick: none() },
    tilt: none(), pads: { ...none(), read: 0 }, posture: freshPosture(),
  };
  watch(lab, odo, seen, options.canary);
  const compiledBefore = programs();
  if (options.tasks.length) {
    await byTheDoor(lab);
    await eachTask(lab, odo, lines, problems, moments, options.tasks);
    judge(seen, programs() - compiledBefore, lines, problems, options.tasks.includes('stock'));
    for (const kept of Object.values(seen.touched)) if (kept.worst && kept.depth > TOUCH_MOST) moments.push(kept.worst);
    if (seen.bodyAt && seen.body.depth > INTO.body) moments.push(seen.bodyAt);
    if (options.tasks.includes('write')) await compareFolk(lab, moments, problems);
    return { text: lines.join('\n'), problems, moments };
  }
  await walkIn(lab, odo, lines, problems, moments);
  // --- the hero stays by the door: back to work, each task, a glance ---
  const back = await stepUntil(lab, () => odo.life.now !== 'serve', BACK_WITHIN);
  lines.push(`back to work: ${back >= 0 ? `after ${secs(back)} s, at ${odo.life.now}` : 'never'}`);
  if (back < 0) problems.push(`with the hero by the door he didn't go back to work within ${BACK_WITHIN} s`);
  await eachTask(lab, odo, lines, problems, moments);
  // (at his ledger, facing the room: a glance up from it)
  odo.life.force('write');
  const glance = await stepUntil(lab, () => odo.life.glancing > 0.6 && odo.life.glancing < 1.4, 30);
  const cost = judge(seen, programs() - compiledBefore, lines, problems);
  if (glance >= 0) {
    const notes = ['now and then he glances over at the hero', cost];
    moments.push(pictureOdo(lab, odo, 'odo-glance', [FRONT, SIDE], notes));
    lines.push(`a glance at the hero while ${odo.life.now} after ${secs(glance)} s`);
  } else {
    problems.push('in 30 s at work he never glanced at the hero');
  }
  if (seen.bodyAt && seen.body.depth > INTO.body) moments.push(seen.bodyAt);
  for (const kept of Object.values(seen.touched)) if (kept.worst && kept.depth > TOUCH_MOST) moments.push(kept.worst);
  const slid = problems.some((line) => line.startsWith('a standing foot slid'));
  const report = { text: lines.join('\n'), problems, moments };
  const ledgerCaught = await atLedger(lab, odo, report, options.canary);
  if (!options.canary) await compareFolk(lab, moments, problems);
  const touchCaught = (Object.keys(TOUCHED) as Touched[]).every((what) => seen.touched[what].depth > TOUCH_MOST);
  const headCaught = seen.tilt.depth > TILT_MOST && seen.pads.depth > PADS_OFF_MOST;
  const caught = slid && ledgerCaught && touchCaught && headCaught && stoopCaught(seen.posture);
  const plants = 'his standing feet dragged, his hands sunk, the jars, the scale, the bowl and the shelves read wider, '
    + 'his head rolled, his fingers straightened off a jar, his old stoop over the crate';
  return canaryJudged(report, options.canary, caught, plants);
}

/** `report` as a canary run judges it: every plant `caught`, said in a line, its problems the plants' alone. */
function canaryJudged(report: Report, canary: boolean, caught: boolean, plant: string): Report {
  if (!canary) return report;
  const text = `${report.text}\ncanary: ${caught ? 'caught' : 'missed'} (${plant})`;
  return { ...report, text, problems: caught ? [] : ['canary: a planted fault went unseen'] };
}

/** the ways he waits at his desk, each held in turn, and how long each is read (s): longer than one way's longest
 *  (odoLife.ts: 3.5 to 6.5 s), so each is read from his hands coming to it to their last */
const WAYS: Waiting[] = ['rest', 'read', 'lean', 'belt'];
const WAY_READ = 7;
/** how long a line written is read (s: the task's 9 and its hand's coming) */
const WRITE_READ = 10;
/** the canary's plant: his hands read this far lower (m), sunk into the ledger where they rest on it */
const LEDGER_CANARY = 0.015;

/** A read of his hands against his ledger: the deepest their skin went, and that frame pictured past
 *  `INTO_LEDGER_MOST`. */
interface LedgerRead {
  skin: IntoLedger;
  worst?: Pictured;
}

/** A report as it's written: its text, its problems and its moments pictured. */
type Said = Required<Pick<Report, 'text' | 'problems' | 'moments'>>;

/** Nothing read yet of his hands against his ledger. */
const unread = (): LedgerRead => ({ skin: { depth: 0, at: 'none' } });

/** how much deeper than the last a frame must go to be pictured again (m) */
const PICTURE_DEEPER = 0.003;

/** His hands against his ledger read every frame for `seconds` s (the canary's `sunk`) into `read`, `what` they do. */
async function readLedger(lab: Lab, odo: Odo, seconds: number, sunk: number, read: LedgerRead, what: string) {
  for (let frame = 0; frame < seconds * FPS; frame++) {
    await lab.step(1);
    if (!odo.posed) continue;
    const into = handsIntoLedger(odo, sunk);
    const when = `, ${secs(frame + 1)} s in`;
    const before = read.worst ? read.skin.depth : INTO_LEDGER_MOST;
    deeper(read.skin, into.depth, into.at + when);
    if (sunk || into.depth < before + PICTURE_DEEPER) continue;
    const notes = [`${what}: ${mm(into.depth)} mm into his ledger (${into.at}${when})`];
    read.worst = pictureLedger(lab, odo, 'odo-ledger-into', notes);
  }
}

/** The ledger close: from over the counter as the player stands at it, looking down on his hands (Kenneth's angle,
 *  #1068), and from his side. */
function pictureLedger(lab: Lab, odo: Odo, label: string, notes: string[]): Pictured {
  const shop = odo.root.parent!;
  const book = odo.life.shop.book;
  const at = odo.root.worldToLocal(shop.localToWorld(book.at.clone().setY(book.at.y + 0.05)));
  const sides: Side[] = [{ angle: 0.15, name: 'over the counter, from above', above: true }, SIDE];
  return pictureOdo(lab, odo, label, sides, notes, { point: at, distance: 0.75 });
}

/** The verdict on one read of his hands against his ledger: a line, and a problem (its frame pictured) past
 *  `INTO_LEDGER_MOST`. Returns whether it was past it. */
function judgeLedger(what: string, read: LedgerRead, report: Said): boolean {
  const { skin } = read;
  report.text += `\nledger, ${what}: his hands at most ${mm(skin.depth)} mm into it (${skin.at})`;
  if (skin.depth <= INTO_LEDGER_MOST) return false;
  report.problems.push(`ledger, ${what}: his hand ${mm(skin.depth)} mm into it (${skin.at})`);
  if (read.worst) report.moments.push(read.worst);
  return true;
}

/** At his desk with the hero at the counter, each way of waiting held in turn, then a line written with the hero by
 *  the door: no point of his hands into his ledger (`INTO_LEDGER_MOST`), each way pictured from Kenneth's angle and
 *  the player's view at rest. Returns whether any read was past it (the canary caught, when it's planted). */
async function atLedger(lab: Lab, odo: Odo, report: Said, canary: boolean): Promise<boolean> {
  const life = odo.life;
  if (G.arena.room !== 'merchant') {
    enterRoom('merchant');
    await lab.until(() => G.arena.room === 'merchant', 600, 'the shop never opened');
  }
  const front = life.shop.counter.front;
  standInShop(front.x, front.z, Math.PI);
  const desk = life.shop.desk;
  const atDesk = (): boolean => life.now === 'serve' && life.walker.arrived
    && Math.hypot(life.walker.x - desk.x, life.walker.z - desk.z) < 0.05;
  if (await stepUntil(lab, atDesk, 30) < 0) {
    report.problems.push(`ledger: with the hero at the counter he never came to serve at his desk (${life.now})`);
    return false;
  }
  const sunk = canary ? LEDGER_CANARY : 0;
  let past = false;
  for (const way of WAYS) {
    life.holdWaiting = way;
    if (await stepUntil(lab, () => life.waiting === way, 10) < 0) {
      report.problems.push(`ledger: he never waited by ${way} at his desk`);
      continue;
    }
    const read = unread();
    const what = `waiting (${way})`;
    await readLedger(lab, odo, WAY_READ / 2, sunk, read, what);
    if (way !== 'belt') report.moments.push(pictureLedger(lab, odo, `odo-ledger-${way}`, [`${what}: his hands`]));
    await readLedger(lab, odo, WAY_READ / 2, sunk, read, what);
    past = judgeLedger(what, read, report) || past;
  }
  life.holdWaiting = 'rest';
  await stepUntil(lab, () => life.waiting === 'rest', 10);
  await lab.step(Math.round(2 * FPS));
  report.moments.push(await lab.screen('odo-ledger-player', ['as the player at his counter sees him, at rest']));
  life.holdWaiting = null;
  standInShop(BY_DOOR.x, BY_DOOR.z, Math.PI);
  life.force('write');
  if (await stepUntil(lab, () => life.now === 'write', 20) < 0) {
    report.problems.push(`ledger: he never came to write (${life.now})`);
    return past;
  }
  const read = unread();
  await readLedger(lab, odo, WRITE_READ / 2, sunk, read, 'writing');
  report.moments.push(pictureLedger(lab, odo, 'odo-ledger-write', ['writing: his hands']));
  await readLedger(lab, odo, WRITE_READ / 2, sunk, read, 'writing');
  return judgeLedger('writing', read, report) || past;
}
