// `lab bothways`: a hero is drawn merged (`HeroAsOne`), nearly always, and a piece of his whose gear changes on its own
// till he's merged again (`REBUILD_DELAY_FRAMES`). Nothing else of him may look otherwise meanwhile, or each gear
// change shows it and takes it back: the cords round the Warrior's wrists went, the mage's tattoos, the eyes sharpened
// (a blind review of #1812's clips). Two readings of one moment, the game's time held and his camera set at the
// over-the-shoulder view's distance:
// - him merged against him in his own pieces, from each side: how many of his pixels differ, and which of his pieces
//   they lie on, as the engine says what shows at each (`seen.ts`). Twice: against the pieces as they're played, and
//   against every triangle of them. The first is what a gear change could show. The second is what his rung loses: a
//   piece no slot merges is on the same rung both ways, and the mage's face, coarse on both, read as nothing apart. In
//   all his gear, then in none of it: his bare arms, and what hangs under his mail. No piece may be drawn as nothing
//   (`piecesGone.ts`);
// - each piece of his gear taken off and put on again: the change's fourth frame, before he's merged anew, against
//   him merged anew, at every pixel but the gear's own.
import type { Fixture, Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { Vec3, type Mesh } from './sceneApi.ts';
import { HERO_CLUSTERS } from '../../../src/entities/models/heroClusters';
import { HERO_LADDER, shadowPieceRung, sunRung } from '../../../src/entities/models/heroLadder';
import { casterHanded, casterKnown } from '../../../src/entities/models/farDetail';
import { wholeGeometryOf } from '../../../src/entities/models/wholeGeometry';
import { HERO_AS_ONE } from '../../../src/entities/models/heroAsOne';
import type { Gear } from '../../../src/types';
import { RUST } from '../../../src/engine';
import { drawNow, drawFrame, type Canvas, type CanvasBox } from './light';
import { drawnWhole } from './gpuTurns';
import { seenNow, type Seen } from './seen';
import { tileOf } from './ladderLook';
import { APART_LEVELS, apartOf, apartPicture, isHis, pieceName, piecesSaid, type Apart } from './heroApart';
import { piecesGone, piecesGonePlanted } from './piecesGone';

/** What `lab bothways` is asked. */
export interface BothWaysOptions {
  fixture: Fixture;
  /** how far the camera stands from him (m) */
  distance: number;
  /** each part of how he's drawn changed alone too: which of them makes the two differ */
  why: boolean;
  /** plant the faults: his slots on a coarser rung, and him drawn in his pieces whole at a gear change */
  canary: boolean;
}

/** the sides he's seen from: their names, and each one's turn from the way he faces (rad) */
const SIDES: readonly [string, number][] = [
  ['front', 0], ['left', Math.PI / 2], ['back', Math.PI], ['right', -Math.PI / 2],
];
/** the frames he's stood first: his detail made and handed over, the wave's banner gone */
const SETTLE_FRAMES = 300;
/** the frames drawn at the moment after a switch: his rungs handed over, the pool's clusters cut and taken */
const SWITCHED_FRAMES = 60;
/** the most of his pixels that may be apart between his merged body and his pieces as they're played (a share): 0.1 to
 *  1.3% a side, his edges and thin lines at a rung's few millimetres; the worst sides read 1.9 to 3.1% before */
const APART_MOST = 0.013;
/** the same between his merged body and every triangle of his pieces: what the nearest rung loses of him */
const LOST_MOST = 0.03;
/** the most pixels of the rest of him that may be apart as a piece of gear comes or goes: 0 to 121, the edge of a
 *  shadow the piece lays on him a pixel or two over; taken apart whole he reads 500 and up */
const REST_MOST = 150;
/** the rung `canary` puts his slots on: one coarser than he's ever drawn from this near */
const CANARY_RUNG = 2;
/** the gear he takes off and puts on: whether he has it, and what he is without it */
const GEAR_CHANGES: readonly { name: string; worn: (gear: Gear) => boolean; without: Partial<Gear> }[] = [
  { name: 'weapon', worn: (gear) => !!gear.weapon, without: { weapon: null, twoHanded: false } },
  { name: 'offhand', worn: (gear) => gear.shield || !!gear.offWeapon, without: { shield: false, offWeapon: null } },
  { name: 'helm', worn: (gear) => gear.helm, without: { helm: false } },
  { name: 'chest', worn: (gear) => gear.chest, without: { chest: false } },
  { name: 'hands', worn: (gear) => gear.hands, without: { hands: false } },
];
/** what he is with none of his gear on */
const BARE: Partial<Gear> = {
  weapon: null, twoHanded: false, shield: false, offWeapon: null, helm: false, chest: false, hands: false,
};
/** the sides a gear change is seen from */
const CHANGE_SIDES = [0, 2];
/** the frame of a gear change that's read: a piece that comes casts from every triangle of it in its first frame or
 *  two, till its fewer are handed to the engine (`casterGeometry` in farDetail.ts), as the piece itself comes */
const READ_FRAME = 4;
/** how high his middle stands over his feet (m), and half his height with room round him */
const MIDDLE = 0.95;
const HALF_TALL = 1.15;

/** One way he's drawn: its name, and what it sets. */
interface Way {
  name: string;
  merged: boolean;
  pool: boolean;
  rung: number;
}

/** as played: the pool's levels and the ladder's rungs by his size on the screen */
const MERGED: Way = { name: 'merged', merged: true, pool: true, rung: -1 };
/** his own pieces as a gear change shows them */
const PIECES: Way = { name: 'pieces', merged: false, pool: true, rung: -1 };
/** what he's made of: every triangle of each of his pieces */
const WHOLE: Way = { name: 'pieces, whole', merged: false, pool: false, rung: 0 };
/** `canary`'s: his slots on a rung coarser than his distance asks for */
const CANARY: Way = { name: 'merged', merged: true, pool: false, rung: CANARY_RUNG };
/** each part of it changed alone: the pool off, and every triangle drawn */
const WHY: Way[] = [
  { name: 'merged, no pool', merged: true, pool: false, rung: -1 },
  { name: 'merged, whole', merged: true, pool: false, rung: 0 },
  { name: 'pieces, no pool', merged: false, pool: false, rung: -1 },
];

/** The camera set `distance` from him on the side `turn` round from the way he faces: his box on the canvas. */
function stand(lab: Lab, turn: number, distance: number): CanvasBox {
  const camera = G.camera;
  const middle = lab.player.obj.position.clone().add(new Vec3(0, MIDDLE, 0));
  const angle = lab.player.facing + turn;
  camera.position.copy(middle).add(new Vec3(Math.sin(angle), 0.12, Math.cos(angle)).multiplyScalar(distance));
  camera.near = 0.05;
  camera.updateProjectionMatrix();
  camera.lookAt(middle);
  camera.updateMatrixWorld();
  const canvas = G.renderer.domElement;
  const perMetre = canvas.height / (2 * distance * Math.tan((Math.PI / 360) * camera.fov));
  const half = Math.min(Math.round(HALF_TALL * perMetre), Math.floor(canvas.height / 2));
  const wide = Math.min(Math.round(half * 0.9), Math.floor(canvas.width / 2));
  return {
    left: Math.round(canvas.width / 2) - wide, bottom: Math.round(canvas.height / 2) - half,
    width: wide * 2, height: half * 2,
  };
}

/** His pieces and slots drawn as `way` says from now on, the frames it takes to settle drawn at this moment. */
async function drawnAs(lab: Lab, way: Way, distance: number): Promise<void> {
  const hero = lab.player.heroAsOne;
  HERO_CLUSTERS.on = way.pool ? 1 : 0;
  HERO_LADDER.force = way.rung;
  if (way.merged) hero.resume();
  else hero.pause();
  for (let frame = 0; frame < SWITCHED_FRAMES; frame++) {
    lab.player.farDetail.update(distance);
    drawNow(lab);
    await window.__labClock.realFrame();
  }
  await drawnWhole(() => drawNow(lab));
  if (hero.merged !== way.merged) throw new Error(`lab: bothways: he never came to be drawn ${way.name}`);
}

/** What he's merged into: how many meshes, and the bones the engine makes the matrices of for them. */
function slotsSaid(lab: Lab): string {
  const slots = lab.player.heroAsOne.drawnMeshes();
  const bones = slots.reduce((sum, slot) => sum + slot.skeleton.bones.length, 0);
  return `merged into ${slots.length} meshes on ${bones} bones`;
}

/** One side's reading: its lines, its picture, and the shares of him apart from his pieces and lost to his rung. */
async function atSide(lab: Lab, name: string, turn: number, options: BothWaysOptions):
Promise<{ lines: string[]; moment: Pictured; apart: number; lost: number }> {
  const { distance } = options;
  const box = stand(lab, turn, distance);
  await drawnAs(lab, options.canary ? CANARY : MERGED, distance);
  const merged = drawFrame(lab, box);
  const again = drawFrame(lab, box);
  await drawnAs(lab, PIECES, distance);
  const pieces = drawFrame(lab, box);
  await drawnAs(lab, WHOLE, distance);
  const whole = drawFrame(lab, box);
  const seen = await seenNow(lab);
  const his = seen.shown((mesh) => isHis(lab, mesh)).pixels;
  const apart = apartOf(lab, pieces, merged, seen, box);
  const lost = apartOf(lab, whole, merged, seen, box);
  const noise = apartOf(lab, again, merged, seen, box);
  const share = (pixels: number): string => `${pixels} (${((pixels / his) * 100).toFixed(2)}%)`;
  const lines = [`  ${name}: ${share(apart.pixels)} of his ${his} pixels apart, by ${apart.most} levels at most `
    + `(${apart.mostOn}; merged drawn twice: ${noise.pixels}): ${piecesSaid(apart, 8)}`,
  `    from every triangle of him: ${share(lost.pixels)}, by ${lost.most} at most (${lost.mostOn}): `
    + piecesSaid(lost, 8)];
  const tiles = [tileOf(merged, `${name}: merged`), tileOf(pieces, 'in pieces'),
    tileOf(apartPicture(pieces, merged), 'apart'), tileOf(whole, 'pieces whole'),
    tileOf(apartPicture(whole, merged), 'apart from whole')];
  if (options.why) {
    const frames = new Map([[MERGED.name, merged], [PIECES.name, pieces], [WHOLE.name, whole]]);
    for (const way of WHY) {
      await drawnAs(lab, way, distance);
      const frame = drawFrame(lab, box);
      frames.set(way.name, frame);
      tiles.push(tileOf(frame, way.name));
    }
    const names = [...frames.keys()];
    names.forEach((one, at) => {
      for (const other of names.slice(at + 1)) {
        const between = apartOf(lab, frames.get(one)!, frames.get(other)!, seen, box);
        lines.push(`    ${one} / ${other}: ${share(between.pixels)}: ${piecesSaid(between, 5)}`);
      }
    });
  }
  const moment = { label: `${lab.player.cls.id}, ${name}`, tiles, notes: lines };
  return { lines, moment, apart: apart.pixels / his, lost: lost.pixels / his };
}

/** A frame of a gear change, from each of `CHANGE_SIDES`. */
interface ChangeFrame {
  frame: Canvas;
  seen: Seen;
  box: CanvasBox;
}

/** The frame drawn now from each of `CHANGE_SIDES`, with what shows at each pixel. */
async function changeFrames(lab: Lab, distance: number): Promise<ChangeFrame[]> {
  const frames: ChangeFrame[] = [];
  for (const side of CHANGE_SIDES) {
    const box = stand(lab, SIDES[side][1], distance);
    const frame = drawFrame(lab, box);
    frames.push({ frame, seen: await seenNow(lab), box });
  }
  return frames;
}

/** What a gear change shows of the rest of him: `gear` put on him as an item put on does it, its frame `READ_FRAME`
 *  against him merged anew. Counted where his merged body shows in it: not on the gear that came, drawn on its own till
 *  then. (Taken apart whole, as before and as the canary has him, no merged body shows: all of him is counted.) */
async function changeTo(lab: Lab, gear: Gear, distance: number): Promise<{ rest: Apart; first: ChangeFrame[];
  merged: ChangeFrame[]; casts: string }> {
  const hero = lab.player.heroAsOne;
  wear(lab, gear);
  for (let frame = 1; frame < READ_FRAME; frame++) {
    lab.player.farDetail.update(distance);
    drawNow(lab);
    await window.__labClock.realFrame();
  }
  const first = await changeFrames(lab, distance);
  const whole = !hero.drawnAsOne;
  const casts = castsSaid(lab);
  if (hero.merged) throw new Error('lab: bothways: he was merged again before the change was seen');
  await drawnAs(lab, MERGED, distance);
  const merged = await changeFrames(lab, distance);
  const rest: Apart = { pixels: 0, most: 0, mostOn: '', by: new Map() };
  first.forEach(({ frame, seen, box }, at) => {
    const slots = (mesh: Mesh): boolean => mesh.userData.bodyOf === lab.player.obj || (whole && isHis(lab, mesh));
    const apart = apartOf(lab, frame, merged[at].frame, seen, box, slots);
    rest.pixels += apart.pixels;
    rest.most = Math.max(rest.most, apart.most);
    for (const [name, pixels] of apart.by) rest.by.set(name, (rest.by.get(name) ?? 0) + pixels);
  });
  return { rest, first, merged, casts };
}

/** What the pieces of him drawn on their own now cast from, the largest first: each one's triangles, its shadow's as
 *  handed to the engine (none: it casts whole), and those his merged caster would hold of it. */
function castsSaid(lab: Lab): string {
  const said: { whole: number; line: string }[] = [];
  const trianglesOf = (index: ArrayLike<number> | null | undefined): number => Math.round((index?.length ?? 0) / 3);
  lab.player.model.root.traverseVisible((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh || !mesh.castShadow || mesh.layers.mask !== 1) return;
    const geometry = wholeGeometryOf(mesh);
    const whole = trianglesOf(geometry.index?.array) || Math.round(geometry.attributes.position.count / 3);
    const known = casterHanded(mesh) ? trianglesOf(casterKnown(mesh)?.index?.array) : 0;
    const named = geometry.userData.caster ? ', named' : '';
    const merged = trianglesOf(shadowPieceRung(geometry, sunRung(0)));
    const casts = `casts ${known || 'whole'}${named} (merged ${merged || 'whole'})`;
    said.push({ whole, line: `${pieceName(lab, mesh)} ${whole} ${casts}` });
  });
  said.sort((a, b) => b.whole - a.whole);
  return said.map((one) => one.line).join(', ') || 'none';
}

/** What the reading of a kind found. */
interface Found {
  lines: string[];
  problems: string[];
  moments: Pictured[];
  /** the largest it read, against what it may be: over 1, it fails */
  most: number;
}

/** Each piece of his gear taken off and put on again: what each change shows of the rest of him till he's merged. */
async function gearChanges(lab: Lab, options: BothWaysOptions): Promise<Found> {
  const found: Found = { lines: [], problems: [], moments: [], most: 0 };
  const worn = lab.player.gear;
  const changes = GEAR_CHANGES.filter((change) => change.worn(worn));
  if (!changes.length) throw new Error('lab: bothways: he wears nothing to change');
  HERO_AS_ONE.apart = options.canary ? 1 : 0;
  try {
    await drawnAs(lab, MERGED, options.distance);
    for (const { name, without } of changes) {
      for (const [what, gear] of [['off', { ...worn, ...without }], ['on', worn]] as [string, Gear][]) {
        const { rest, first, merged, casts } = await changeTo(lab, gear, options.distance);
        const change = `${name} ${what}`;
        const line = `  his ${change}: ${rest.pixels} pixels of the rest of him apart before he's merged anew, by `
          + `${rest.most} levels at most: ${piecesSaid(rest, 5)}`;
        found.lines.push(line);
        if (options.why) found.lines.push(`    on their own: ${casts}`);
        if (rest.pixels > REST_MOST) found.problems.push(`${line.trim()} (${REST_MOST} at most)`);
        found.most = Math.max(found.most, rest.pixels / REST_MOST);
        const tiles = [tileOf(first[0].frame, `${change}: meanwhile`), tileOf(merged[0].frame, 'merged anew'),
          tileOf(apartPicture(first[0].frame, merged[0].frame), 'apart')];
        found.moments.push({ label: `${lab.player.cls.id}, his ${change}`, tiles, notes: [line] });
      }
    }
  } finally {
    HERO_AS_ONE.apart = 0;
    wear(lab, worn);
  }
  return found;
}

/** `gear` put on him, as an item put on does it. */
function wear(lab: Lab, gear: Gear): void {
  lab.player.gear = gear;
  lab.player.model.setGear?.(gear);
  lab.player.heroAsOne.invalidate();
}

/** Him from each side with none of his gear on, merged and in his pieces. */
async function bareFromEachSide(lab: Lab, options: BothWaysOptions): Promise<Found> {
  const worn = lab.player.gear;
  wear(lab, { ...worn, ...BARE });
  try {
    return await fromEachSide(lab, options, 'bare ');
  } finally {
    wear(lab, worn);
  }
}

/** His pieces drawn as nothing from where he's seen, in his gear; none may be. */
async function goneFrom(lab: Lab, options: BothWaysOptions): Promise<Found> {
  stand(lab, 0, options.distance);
  await drawnAs(lab, MERGED, options.distance);
  const { gone, read } = options.canary ? piecesGonePlanted(lab) : piecesGone(lab);
  const line = `  of the ${read} pieces drawn on their own, drawn as nothing: ${gone.join(', ') || 'none'}`;
  const problems = gone.length ? [`drawn as nothing at ${options.distance} m: ${gone.join(', ')}`] : [];
  return { lines: [line], problems, moments: [], most: gone.length };
}

/** Him from each side, merged and in his pieces; `led` leads each side's name. */
async function fromEachSide(lab: Lab, options: BothWaysOptions, led = ''): Promise<Found> {
  const found: Found = { lines: [], problems: [], moments: [], most: 0 };
  for (const [side, turn] of SIDES) {
    const name = `${led}${side}`;
    const { lines, moment, apart, lost } = await atSide(lab, name, turn, options);
    found.lines.push(...lines);
    found.moments.push(moment);
    const readings: [number, number, string][] = [
      [apart, APART_MOST, 'his pieces'], [lost, LOST_MOST, 'every triangle of him'],
    ];
    for (const [share, most, from] of readings) {
      found.most = Math.max(found.most, share / most);
      if (share <= most) continue;
      found.problems.push(`${name}: ${(share * 100).toFixed(2)}% of him apart, merged from ${from} `
        + `(${(most * 100).toFixed(1)}% at most)`);
    }
  }
  return found;
}

/** `lab bothways`: the hero from each side, merged and in pieces, and the rest of him as his gear changes. */
export async function bothWays(lab: Lab, options: BothWaysOptions): Promise<Report> {
  await lab.setup(options.fixture);
  await lab.step(SETTLE_FRAMES);
  const slots = slotsSaid(lab);
  const { shadowTurns: turns, temporalAA: temporal } = RUST.tune;
  // (the sun's map drawn every frame: kept between turns, a frame reads the map of the way before)
  RUST.tune.shadowTurns = 0;
  // (and no frame blended into the next: the view is moved and one frame drawn, so every edge of the sky and the ruins
  // was still settling, and read as him changed)
  RUST.tune.temporalAA = 0;
  try {
    const sides = await fromEachSide(lab, options);
    const gone = await goneFrom(lab, options);
    const changes = await gearChanges(lab, options);
    const bare = await bareFromEachSide(lab, options);
    const found = [sides, gone, changes, bare];
    const lines = [`${lab.player.cls.id}, ${slots}`,
      `${options.distance} m off, pixels apart past ${APART_LEVELS} levels of 255:`,
      ...found.flatMap((one) => one.lines)];
    const problems = options.canary ? missed(sides, gone, changes, bare) : found.flatMap((one) => one.problems);
    return { text: lines.join('\n'), problems, moments: found.flatMap((one) => one.moments) };
  } finally {
    RUST.tune.shadowTurns = turns;
    RUST.tune.temporalAA = temporal;
    HERO_CLUSTERS.on = 1;
    HERO_LADDER.force = -1;
    lab.player.heroAsOne.resume();
  }
}

/** `canary`'s problems: a planted fault a reading let pass. */
function missed(sides: Found, gone: Found, changes: Found, bare: Found): string[] {
  const problems: string[] = [];
  const planted = `the canary (his slots on rung ${CANARY_RUNG}) was missed from every side`;
  if (sides.most <= 1) problems.push(planted);
  if (bare.most <= 1) problems.push(`${planted}, none of his gear on`);
  if (!gone.most) problems.push('the canary (his largest piece drawn from no triangle) was missed');
  if (changes.most <= 1) problems.push('the canary (him in his pieces whole at a gear change) was missed');
  return problems;
}
