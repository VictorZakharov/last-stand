// A process of `lab sitmotions`: a class's hero built in Node, sat by the game's own code (`Player.update`,
// `entities/sitting.ts`) on each kind of seat with each thing he can hold, and up again, read frame by frame.
import { planStep } from './chairPlan.mjs';
import { buildHero } from './hero.mjs';
import { gameHost } from './host.mjs';
import { SEAT_KINDS, stageSeat } from './seatStage.mjs';
import { paintNothing } from './unpainted.mjs';

const STEP = 1 / 60;
/** how long he stands before he's asked, is left sat, and may take over the walk, a way down or a way up (s) */
const STANDS = 3, SITS = 1.2, MOST = 14;
/** how much longer he stands for each further moment of his idle he sits from (`--moments`, s): no share of his idle's
 *  own beats, so each finds him elsewhere in them */
const MOMENTS_APART = 0.37;
/** how deep what he carries may go into him, the seat, a bed's soft bedding and the floor (cm) */
const INTO = { body: 6, belt: 2, seat: 5, bedding: 7, floor: 3 };
/** how far a hand or a piece's grip may go in a frame, and an elbow (cm: a blow of his goes 30), and a piece turn
 *  (degrees) */
const JUMP = { goes: 12, endGoes: 15, lapEndGoes: 20, elbowGoes: 10, ankleGoes: 15, turns: 10, handTurns: 40,
  lapTurns: 18 };
/** how many readings either side of a jump are said */
const ROUND_IT = 5;
/** what he sits by with no motion: a one-hander laid on his lap */
const LAP = 'his own sit';
/** and in a high-backed chair, where none of what he carries is drawn (the owner's: "for high back chair weapons would
 *  just disappear") */
const UNSEEN = 'nothing in his hands';
/** up from one: how long it may stay out of sight as his arms go back to how he carries it (s), and how far it may
 *  still turn once it's drawn (degrees: drawn at once, a staff swung up through 90 from behind him; a two-hander
  * settles
 *  12 to 13 as his other hand takes its handle, a one-hander 1), in how long (s) */
const COMES_BACK = { within: 0.5, turns: 20, over: 0.4 };
/** on a stool where his hands are needed a short weapon hangs on his belt: how far the point it hangs by may be from
 *  its hook's middle (cm) */
const IN_HOOK = 1.5;
/** his sit's phases from when he begins to go down until he's up */
const SEATED = ['down', 'sat', 'up'];
/** how deep things are is read one frame in so many: it is most of what a sit costs to read */
const READS_DEPTH = 4;
/** how far out an arm may be held to what it keeps as he sits (% of its length): straight out, it's held off him */
const ARM_BENT = 99;
/** how deep a hand or forearm may go into his own leg (cm: the game's `lab sit` reads the same) */
const IN_LEG = 5.6;
/** and into his trunk: his sleeve and his coat give there (cm) */
const IN_TRUNK = 5;
/** how far past its range a joint may be (degrees) */
const PAST = 8;
/** how far off the floor what he has stood there may be left, him sat (cm): a mage's rod, shorter than the staff
 * its motion
 *  was posed with, was left upright in the air beside his bed */
const OFF_FLOOR = 4;
/** how near his hand a piece is while he has hold of it, or reaches for it and falls short (m) */
const IN_HAND = 0.3;
/** how far from his fist a piece may be once he's up again (cm, degrees): a one-hander is held one of two ways, 13
 *  degrees apart, whether he sat or not, and a pair's left one of two ways 28 apart (it read less only where his arm
 *  passed through the first way as it settled into the second) */
const BACK = { off: 1, turned: 22, leftTurned: 32 };

const {
  classId, only, seats: kinds, deal: [mine, among], canary, plan, tries, moments = 1, most: asksMost,
} = JSON.parse(process.argv[2]);
const host = await gameHost({ width: 1280, height: 720 });
const { load } = host;
await paintNothing(load);
const { Node, PerspectiveCamera, Quat, Vec3 } = await load('/src/engine/api/index.ts');
const { G } = await load('/src/state.ts');
const { initLights } = await load('/src/fx/lights.ts');
const { handsNeeded } = await load('/src/world/seats.ts');
const { SLOT_INFO } = await load('/src/data/items.ts');
const { bodyShape, breaches, measureBody } = await load('/src/entities/models/anatomy.ts');
const { armsInLegs } = await load('/tools/lab/page/armsInLegs.ts');
const { armsInBody } = await load('/tools/lab/page/armsIn.ts');
const { InChair } = await load('/tools/lab/page/inChair.ts');
const { motionNamed } = await load('/src/entities/sitMotions.ts');
const { FLOOR_CANARY } = await load('/src/entities/sitMotion.ts');
FLOOR_CANARY.asPosed = !!canary;
const { seatSpotAt } = await load('/src/world/seats.ts');
const { beltShape, depthInBody, depthInSolids, pointsOver } = await load('/tools/pose/touch.ts');
G.scene = new Node();
// (how large he is on the screen: a window 720 high)
G.renderer = { domElement: { width: 1280, height: 720, clientWidth: 1280, clientHeight: 720 } };
G.time = 0;
initLights(G.scene);
(await load('/src/fx/particles.ts')).particles.init(G.scene);
G.camera = new PerspectiveCamera(50, 16 / 9, 0.1, 100);
G.camera.position.set(0, 1.7, 4);
G.camera.updateMatrixWorld(true);
await stageSeat(load, 'log');
const hero = await buildHero(load, classId);
hero.sits = true;

/** What the class can hold, by the weapons its data names (the mage's are the items' own). */
function holdings() {
  const { bases, twoHanded = [], dualWield } = hero.cls;
  const weapons = bases?.weapon ?? SLOT_INFO.weapon.bases;
  const school = hero.gear.school;
  const alone = (weapon) => ({ name: weapon, gear: { weapon, twoHanded: twoHanded.includes(weapon), school } });
  const all = weapons.map(alone);
  if (!dualWield) return all;
  const oneHanders = weapons.filter((weapon) => !twoHanded.includes(weapon));
  for (const weapon of oneHanders) all.push({ name: `${weapon}+shield`, gear: { weapon, shield: true } });
  for (const weapon of oneHanders) all.push({ name: `${weapon}+${weapon}`, gear: { weapon, offWeapon: weapon } });
  all.push({ name: 'shield', gear: { weapon: null, shield: true } });
  return all;
}

const NONE = { weapon: null, offWeapon: null, shield: false, twoHanded: false };
const placeOf = (node) => {
  const at = new Vec3(), turn = new Quat();
  node.matrixWorld.decompose(at, turn, new Vec3());
  return { at, turn };
};

/** Whether any of `node` is drawn: a part of it shown, and all it hangs from. */
function isDrawn(node) {
  for (let up = node; up && up !== hero.obj; up = up.parent) if (!up.visible) return false;
  let drawn = false;
  node.traverseVisible((part) => { drawn ||= !!part.isMesh; });
  return drawn;
}

/** `node` as his hand has it. */
function inHand(node, hand) {
  const held = placeOf(node), by = placeOf(hand);
  const undo = by.turn.clone().invert();
  return { at: held.at.sub(by.at).applyQuaternion(undo), turn: undo.multiply(held.turn) };
}

const degrees = (radians) => radians * 180 / Math.PI;

/** Keeps the worst of each thing read, and when. */
class Worst {
  found = {};
  said = [];
  /** each reading `--most` names at its most, whether or not it's over its limit */
  highest = {};
  /** every reading of what goes from frame to frame, so its worst is said with those either side of it: one alone
   *  among small ones is a jump, one at the top of a slope a fast move */
  each = {};
  /** A fault said whole, read elsewhere. */
  say(fault) {
    this.said.push(fault);
  }

  see(what, by, limit, at) {
    if (asksMost?.some((words) => what.includes(words)) && !(by <= this.highest[what]?.by)) {
      this.highest[what] = { by, at, limit };
    }
    const row = (this.each[what] ??= []);
    row.push(by);
    if (by <= limit) return;
    const had = this.found[what], index = row.length - 1;
    if (!had) this.found[what] = { by, at, index, frames: 1 };
    else {
      had.frames++;
      if (by > had.by) Object.assign(had, { by, at, index });
    }
  }
  /** What `--most` asks for, a line. */
  highestLine() {
    const each = Object.entries(this.highest).map(([what, { by, at, limit }]) => (
      `${what} ${by.toFixed(1)} of ${limit} at ${at}`));
    return each.length ? `at most: ${each.join(', ')}` : '';
  }

  /** The readings either side of a worst one, itself in the middle. */
  round(what, index) {
    if (!what.endsWith('goes')) return '';
    const near = this.each[what].slice(Math.max(0, index - ROUND_IT), index + ROUND_IT + 1);
    return `, frame by frame ${near.map((by) => by.toFixed(1)).join(' ')}`;
  }

  lines(unit = 'cm') {
    return [...this.said, ...Object.entries(this.found).map(([what, { by, at, index, frames }]) => (
      `${what} ${by.toFixed(1)}${/(turned|degrees)$/.test(what) ? '°' : ` ${unit}`} at ${at} (${frames} frames)`
        + this.round(what, index)))];
  }
}

/** How deep the deepest of `points` is in `mesh`, a box or a cylinder lying along x (cm). */
function depthInTop(points, mesh) {
  mesh.geometry.computeBoundingBox();
  const { min, max } = mesh.geometry.boundingBox;
  const round = mesh.name === 'round';
  let most = 0;
  for (const point of points) {
    const { x, y, z } = point.clone().sub(mesh.position);
    if (x < min.x || x > max.x) continue;
    const depth = round ? max.y - Math.hypot(y, z)
      : Math.min(max.y - y, y - min.y, max.z - z, z - min.z, max.x - x, x - min.x);
    most = Math.max(most, depth);
  }
  return most * 100;
}

/** How deep the deepest of `points` is in any part of `seat` (cm). */
function depthInSeat(points, seat) {
  const solids = [...seat.meshes, ...seat.outline.map(({ root }) => root)];
  return Math.max(0, ...solids.map((mesh) => depthInTop(points, mesh)));
}

/** How far out his arm is held, of its whole length. */
function reachOf(joints, left) {
  const side = left ? 'L' : 'R';
  const [shoulder, elbow, hand] = ['shoulder', 'elbow', 'hand'].map((name) => placeOf(joints[name + side]).at);
  return shoulder.distanceTo(hand) / (shoulder.distanceTo(elbow) + elbow.distanceTo(hand));
}

/** How far a short weapon is from the hook it hangs in (cm), and whether that's drawn. */
function offHook({ node, belt }) {
  const { at, turn } = placeOf(node);
  const way = new Vec3(0, 1, 0).applyQuaternion(turn);
  const off = at.addScaledVector(way, belt.at).sub(placeOf(belt.ring).at);
  return { off: off.length() * 100, drawn: isDrawn(belt.ring) };
}

/** What motion `by` stands on the floor as he sits and he has let go of, and how high each is off it (m). */
function stoodOnFloor(pieces, by) {
  const posed = motionNamed(by)?.pieces ?? {};
  const stood = [];
  for (const { name, node, left, hand, points } of pieces) {
    const world = points.map((point) => point.clone().applyMatrix4(node.matrixWorld));
    const fist = placeOf(hand).at;
    const onFloor = posed[name === 'shield' || (left && pieces.length > 1) ? 'offhand' : 'weapon']?.floor;
    if (!onFloor || world.some((point) => point.distanceTo(fist) < IN_HAND)) continue;
    stood.push({ name, height: Math.min(...world.map(({ y }) => y)) });
  }
  return stood;
}

/** The canary: a piece put off by a hand's length, or drawn where none is. */
function spoil(node, hides) {
  if (!hides) node?.position.addScalar(0.2);
  else if (node) {
    for (let up = node; up && up !== hero.obj; up = up.parent) up.visible = true;
    node.traverse((part) => { part.visible = true; });
  }
}

/** The belt's canary: a piece put through the middle of his belt for a frame. */
function sink(node, { solids: [belt] }) {
  node.position.copy(node.parent.worldToLocal(belt.at.localToWorld(belt.c.clone())));
}

/** What he carries coming back up from a high-backed chair, read frame by frame once he's on his feet: all of it drawn
 *  again within `COMES_BACK.within`, and in the place he carries it. */
class ComesBack {
  constructor(pieces, body, worst) {
    this.pieces = pieces;
    this.body = body;
    this.worst = worst;
    this.drawn = new Map();
  }

  read(t) {
    for (const { name, node } of this.pieces) {
      const turn = placeOf(this.body).turn.invert().multiply(placeOf(node).turn);
      const first = this.drawn.get(name);
      if (first && t - first.at <= COMES_BACK.over) {
        const turned = degrees(turn.angleTo(first.turn));
        this.worst.see(`${name} turned into place once drawn`, turned, COMES_BACK.turns, `${t.toFixed(2)} s after`);
      } else if (!first && isDrawn(node)) {
        // (the canary: drawn half a radian off)
        if (canary) turn.multiply(new Quat().setFromAxisAngle(new Vec3(1, 0, 0), 0.5));
        this.drawn.set(name, { at: t, turn });
      } else if (!first && t > COMES_BACK.within) {
        this.worst.see(`${name} not drawn, up again`, 1, 0, `${t.toFixed(2)} s after`);
      }
    }
  }
}

/** He sits on a seat of `kind` with `holding` once he has stood `stands` s, and up again. */
async function play(holding, kind, words = '', stands = STANDS) {
  const seat = await stageSeat(load, kind);
  const into = kind === 'bed' ? INTO.bedding : INTO.seat;
  const hides = !!SEAT_KINDS[kind].highBacked;
  Object.assign(hero.gear, NONE, { school: null }, holding.gear);
  hero.model.setGear(hero.gear);
  hero.sitting.clear();
  hero.pos.set(0, 0, seat.ground ? 2.4 : 1.6);
  hero.facing = Math.PI;
  const frame = () => {
    G.time += STEP;
    hero.update(STEP, true);
    hero.model.root.updateMatrixWorld(true);
  };
  const { model } = hero, { joints, hands } = model;
  const pieces = model.stows().map(({ node, left, belt }) => ({
    node, hand: hands[left ? 'L' : 'R'].vis, points: pointsOver(node), left, belt,
    name: node.name || (left ? 'offhand' : 'weapon'),
  }));
  // (all he holds short but his shield, on a stool in a room where he plays or drinks)
  const { half, room } = SEAT_KINDS[kind];
  const short = pieces.some(({ belt }) => belt) && pieces.every(({ belt, name }) => belt || name === 'shield');
  const hangs = short && half === 0 && !hides && handsNeeded(seat, room ?? null);
  // (undrawn with the rest in a high-backed chair, and in no hand: the ranger's quiver)
  const strapped = [];
  model.root.traverse((node) => { if (node.userData.wornOnStrap) strapped.push({ name: node.name, node }); });
  // (he turns what he holds in his fist as he idles: each moment of it, once he's settled)
  const stood = pieces.map(() => []);
  const worst = new Worst();
  const pair = holding.gear.weapon === 'Sword' && holding.gear.offWeapon === 'Sword';
  const wrists = (when) => {
    const drawn = measureBody(joints, { L: hands.L.vis, R: hands.R.vis });
    for (const { name, by } of breaches(drawn, 1)) {
      if (name.startsWith('wrist')) worst.see(`${name} past its range, degrees`, by, 1, when);
    }
  };
  for (let t = 0; t < stands; t += STEP) {
    frame();
    if (pair) wrists(`idle ${t.toFixed(2)} s`);
    if (t > STANDS / 2) pieces.forEach(({ node, hand }, k) => stood[k].push(inHand(node, hand)));
  }
  // Both tips were already through the floor as he stepped up. On the first seated frame
  // the lift put them back on the floor, throwing his elbows out by 16 cm.
  if (pair) for (const { name, node, points } of pieces) {
    const low = Math.min(...points.map((point) => point.clone().applyMatrix4(node.matrixWorld).y));
    worst.see(`${name} into the floor at rest`, -low * 100, INTO.floor, 'idle');
  }
  const shape = bodyShape(joints, { L: hands.L.vis, R: hands.R.vis });
  const belt = beltShape(joints, hangs ? classId : '');
  const spot = seatSpotAt(seat, 0, 0, hero.pos, hero.radius);
  if (!spot) return { name: `${holding.name} on the ${kind}`, wrong: ['no spot on it'], by: 'none' };
  hero.sitting.takeSeat(hero, spot);
  if (!Number.isFinite(spot.x + spot.z + spot.hip + spot.foot)) throw new Error(`the ${kind}'s spot is no place`);
  const last = new Map(), inSeat = [];
  const took = {};
  let by = hides ? UNSEEN : LAP, at = 'walking', since = 0, sat = 0, frames = 0;
  const inChair = hides ? new InChair(model, seat) : null, steps = [];
  let missed = false;
  const read = () => {
    const pose = hero.sitting.pose;
    if (pose?.motion) by = pose.motion;
    const when = `${at} ${(pose?.at ?? since).toFixed(2)} s`;
    // (where none of it is drawn, the frame it goes is read too: his arms stand otherwise with empty hands)
    const seated = SEATED.includes(hero.sitting.phase), unseen = hides && seated;
    const begun = at !== 'walking' || unseen;
    if (hides) {
      for (const { name, node } of [...pieces, ...strapped]) {
        if (unseen && isDrawn(node)) worst.see(`${name} drawn`, 1, 0, when);
        if (at === 'walking' && !unseen && !isDrawn(node)) worst.see(`${name} not drawn on his feet`, 1, 0, when);
      }
    }
    const carried = hides ? [] : pieces;
    const moving = [['hand L', hands.L.vis], ['hand R', hands.R.vis], ['elbow L', joints.elbowL],
      ['elbow R', joints.elbowR], ['ankle L', joints.ankleL], ['ankle R', joints.ankleR], ...carried.map(({ name,
        node }) => [name, node])];
    for (const [name, node] of moving) {
      const now = placeOf(node), was = last.get(name);
      if (was && begun) {
        const most = JUMP[`${name.split(' ')[0]}Goes`] ?? JUMP.goes;
        worst.see(`${name} goes`, now.at.distanceTo(was.at) * 100, most, when);
        const turned = degrees(now.turn.angleTo(was.turn));
        const limb = ['hand', 'elbow', 'ankle'].some((part) => name.startsWith(part));
        worst.see(`${name} turned`, turned, limb ? JUMP.handTurns : by === LAP ? JUMP.lapTurns : JUMP.turns, when);
      }
      last.set(name, now);
    }
    const approaching = pair && at === 'walking' && !unseen;
    if (approaching) wrists(when);
    for (const { name, node, points } of approaching ? pieces : carried) {
      const ends = points.map((point) => point.clone().applyMatrix4(node.matrixWorld)), were = last.get(points);
      if (approaching) {
        const low = Math.min(...ends.map(({ y }) => y));
        worst.see(`${name} into the floor on approach`, -low * 100, INTO.floor, when);
      }
      if (were && at !== 'walking') {
        const most = Math.max(...ends.map((end, k) => end.distanceTo(were[k])));
        worst.see(`${name}'s far end goes`, most * 100, by === LAP ? JUMP.lapEndGoes : JUMP.endGoes, when);
      }
      last.set(points, ends);
    }
    if (unseen) {
      inChair.observe(when, pose?.w ?? 0);
      if (plan) steps.push(planStep(joints, seat, when, hero.sitting.u));
    }
    if (at === 'walking' || !pose || frames++ % READS_DEPTH) return;
    for (const { name, by } of breaches(measureBody(joints, { L: hands.L.vis, R: hands.R.vis }))) {
      worst.see(`${name} past its range, degrees`, by, PAST, when);
    }
    for (const { side, limb, leg, depth } of armsInLegs(joints)) {
      worst.see(`${limb} ${side} into his ${leg}`, depth * 100, IN_LEG, when);
    }
    for (const { limb, solid, depth } of armsInBody(joints)) {
      worst.see(`${limb} into his ${solid}`, depth * 100, IN_TRUNK, when);
    }
    if (hangs && !by.startsWith('belt-')) worst.see('no motion onto his belt', 1, 0, when);
    for (const piece of hangs && at === 'sat' ? carried.filter(({ belt }) => belt) : []) {
      const { off, drawn } = offHook(piece);
      worst.see(`${piece.name} off its hook`, off, IN_HOOK, when);
      if (!drawn) worst.see(`${piece.name}'s hook not drawn`, 1, 0, when);
    }
    for (const { name, node, hand, points, left } of carried) {
      if (!isDrawn(node)) worst.see(`${name} not shown`, 1, 0, when);
      const world = points.map((point) => point.clone().applyMatrix4(node.matrixWorld));
      const fist = placeOf(hand).at;
      if (at === 'sat' && world.some((point) => point.distanceTo(fist) < IN_HAND)) {
        worst.see(`${name} held at arm's length, % of it`, 100 * reachOf(joints, left), ARM_BENT, when);
      }
      const { part, depth } = depthInBody(world, joints, shape);
      worst.see(`${name} into his ${part}`, depth * 100, INTO.body, when);
      worst.see(`${name} into his belt`, depthInSolids(world, belt).depth * 100, INTO.belt, when);
      inSeat.push({ name, depth: depthInSeat(world, seat), into, when });
      worst.see(`${name} into the floor`, -Math.min(...world.map(({ y }) => y)) * 100, INTO.floor, when);
    }
  };
  const until = (name, done) => {
    at = name;
    for (since = 0; since < MOST; since += STEP) {
      frame();
      // (one frame of it, put off by a hand's length)
      if (canary && name === 'up' && Math.abs(since - 0.5) < STEP / 2) spoil(pieces[0]?.node, hides);
      if (canary && name === 'sat' && hangs) spoil(pieces.find(({ belt }) => belt).node, false);
      if (canary && name === 'down' && hangs && Math.abs(since - 1) < STEP / 2) sink(pieces[0].node, belt);
      hero.model.root.updateMatrixWorld(true);
      read();
      if (done()) {
        took[name] = since;
        return;
      }
    }
    worst.see(`still ${name}`, MOST, 0, `${MOST} s`);
  };
  until('walking', () => hero.sitting.phase === 'down');
  until('down', () => hero.sitting.phase === 'sat');
  until('sat', () => (sat += STEP) > SITS);
  missed = !!inChair && !inChair.caught();
  for (const { name, height } of hides ? [] : stoodOnFloor(pieces, by)) {
    worst.see(`${name} left off the floor`, height * 100, OFF_FLOOR, 'sat');
  }
  hero.sitting.stand();
  // (hurried, as a key or a foe gets him up: what's flung then is flung only then)
  hero.sitting.hurries = true;
  until('up', () => !hero.sitting.phase);
  // (a longbow is a hand deep in a tall column whenever he stands before one: his carriage, not the motion's fault)
  hero.model.root.updateMatrixWorld(true);
  const standing = new Map(pieces.map(({ name, node, points }) => (
    [name, depthInSeat(points.map((point) => point.clone().applyMatrix4(node.matrixWorld)), seat)])));
  for (const { name, depth, into, when } of inSeat) {
    worst.see(`${name} into the seat`, depth, into + standing.get(name), when);
  }
  // (had again once it's as he had it at any moment)
  const back = pieces.map(() => ({ off: Infinity, turned: Infinity }));
  const comesBack = hides ? new ComesBack([...pieces, ...strapped], hero.obj, worst) : null;
  for (let t = 0; t < STANDS; t += STEP) {
    frame();
    if (pair) wrists(`standing again ${t.toFixed(2)} s`);
    comesBack?.read(t);
    pieces.forEach(({ node, hand }, k) => {
      const now = inHand(node, hand);
      for (const { at, turn } of stood[k]) {
        back[k].off = Math.min(back[k].off, now.at.distanceTo(at) * 100);
        back[k].turned = Math.min(back[k].turned, degrees(now.turn.angleTo(turn)));
      }
    });
  }
  pieces.forEach(({ name, left }, k) => {
    worst.see(`${name} off his fist, up again,`, back[k].off, BACK.off, 'the end');
    worst.see(`${name} in his fist, up again, turned`, back[k].turned, left ? BACK.leftTurned : BACK.turned, 'the end');
  });
  for (const said of inChair?.problems() ?? []) worst.say(said);
  if (missed) worst.say('the canary (his elbow put in the middle of the chair\'s back) was missed');
  // (drawn by the process that asked: no canvas is painted here)
  if (plan && hides) process.send({ plan: { name: `${classId} ${holding.name} ${words}`.trim(), steps } });
  const lasts = `down ${(took.down ?? 0).toFixed(1)} s, up ${(took.up ?? 0).toFixed(1)} s`;
  const listed = plan ? inChair?.listed ?? [] : [];
  const notes = [inChair?.summary(), worst.highestLine(), ...listed].filter(Boolean);
  const wrong = worst.lines();
  for (const said of canary && hangs ? ['into his belt', 'off its hook'] : []) {
    if (!wrong.some((line) => line.includes(said))) throw new Error(`the canary (${holding.name} ${said}) was missed`);
  }
  return { name: `${holding.name} on the ${kind}`, by, lasts, notes, wrong };
}

/** Every motion's file at hand, as his walk to a seat fetches it in play. */
async function fetchMotions() {
  const { readdirSync } = await import('node:fs');
  const names = readdirSync(new URL('../../../src/data/sitMotions', import.meta.url)).map((file) => file.slice(0, -5));
  while (names.some((name) => motionNamed(name) === undefined)) await new Promise((next) => setTimeout(next, 20));
}

await fetchMotions();
const named = ({ name }) => !only || only.some((each) => name.toLowerCase().includes(each.toLowerCase()));
/** each holding at each moment asked for, dealt among the processes */
const asked = holdings().filter(named).flatMap((holding) => (
  Array.from({ length: moments }, (_, moment) => ({ holding, moment }))
)).filter((_, k) => k % among === mine);
/** each set of values asked for (`--tries`), or the game's own alone */
const sets = tries ?? [{ words: '', tunes: {} }];
/** every value the sets change as the game has it, put back before each */
const paths = [...new Set(sets.flatMap(({ tunes }) => Object.keys(tunes)))];
const untuned = paths.map((path) => [path, globalThis.__tuned(path)]);
const cases = sets.flatMap((set) => asked.flatMap((each) => (
  kinds.map((kind) => ({ ...set, ...each, kind }))
)));
for (const { words, tunes, holding, moment, kind } of cases) {
  try {
    for (const [path, value] of [...untuned, ...Object.entries(tunes)]) globalThis.__tune(path, value);
    const began = performance.now();
    const stands = STANDS + moment * MOMENTS_APART;
    const { name: sits, by, lasts: took, notes = [], wrong } = await play(holding, kind, words, stands);
    const from = moments > 1 ? ` from moment ${moment}` : '';
    const name = [sits + from, words].filter(Boolean).join(' with ');
    const lasts = `${took} (read in ${((performance.now() - began) / 1000).toFixed(1)} s)`;
    const line = [`${wrong.length ? 'WRONG' : 'clear'} ${name}: ${by}, ${lasts}`, ...notes].join('\n    ');
    process.send({ line, wrong: wrong.map((each) => `${name}: ${each}`) });
  } catch (error) {
    const name = `${holding.name} on the ${kind}`;
    process.send({ line: `WRONG ${name}`, wrong: [`${name}: ${error.stack}`] });
  }
}
// (what it said is on its way: ended at once, Node on Windows fails closing its pipe)
setTimeout(() => process.exit(0), 50);
