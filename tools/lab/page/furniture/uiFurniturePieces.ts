// Each piece of furniture pictured in the Homestead in one light (`uiStates/furniture*.ts`): placed alone, seen
// to stand, seat and hold its exhibits, and the moving ones (the aviary's dove, the fountain's lily) through a
// whole cycle; the mantel's necklace, the hearth and the stairs' rails close up; the loft's beds' layouts.
import { roomAt } from '../../../../src/data/houses';
import { HOME_LOFT } from '../../../../src/data/decor';
import { furnishing, furnitureIds, type FurnitureId } from '../../../../src/furniture/data/furniture';
import { stageCamera } from '../../../../src/core/renderer';
import { problem } from '../../../../src/furniture/game/furniture';
import { writeHome } from '../../../../src/game/rooms';
import { G } from '../../../../src/state';
import { furnitureNode } from '../../../../src/furniture/world/furniture';
import { homeDecor, showHomeDecor } from '../../../../src/world/homeDecor';
import { DOVE_CYCLE } from '../../../../src/furniture/world/joinery/joineryDove';
import { seatSpot } from '../../../../src/world/seats';
import { Vec3, type Node } from '../../../../src/engine/api/index.ts';
import type { Lab } from '../lab';
import type { Found } from '../uiKit';
import { inFrame } from './uiFurnitureGlare';
import { fromInside, inHome, pictures, squareCrop, stepPosed } from './uiFurnitureKit';
import { movedStash, railsShown } from './uiFurnitureRooms';
import { builtRoom } from '../roomFrame';

/** where each piece is placed alone to be pictured */
const AT = { x: 1.25, z: 7.25 };

/** each piece's height (m), its camera's aim and distance */
const HEIGHTS: Record<FurnitureId, number> = {
  doorCase: 2.6, trophyCase: 2.6, hallCase: 2.6, openShelf: 1.95, trophies: 2.16,
  bed: 1.1, blanket: .63, bedside: .62, runner: .018, press: 1.91, wash: 1,
  war: 1.04, chess: 1.07, wordwatch: .9, round: .88, reading: 1.08, writing: 1.07, chest: .85,
  drawers: 1.02, stool: .52, clerk: .52, blue: .018, red: .018,
  trestle: 1.36, wing: 1.47, atlas: 2.04, lodge: .87, beacon: 1.64, marble: .95,
  sofa: 1.23, footstool: .43, bench: .97, clock: 2.37, apothecary: 1.45, bureau: 1.35, tideGlobe: 1.34,
  telescope: 1.72, harp: 1.75, citrus: 1.84, fern: 1.49, aviary: 1.78, screen: 1.84, mirror: 1.69,
  vanity: 1.75, cart: 1.12, cellar: 1.46, hutch: 1.94, fountain: 1.1, music: 1.43, mosaic: .8,
  rack: 1.58, weaponCase: 1.34, armour: 1.97, spinet: 1.51, loom: 1.73,
  wheel: 1.29, voyager: 1.69, chart: 1.66, orrery: 1.65, kettle: 1.4,
  briarBed: 1.24, willowBed: 1.1, moonBed: 1.23, posyTable: .61, pearlTable: .62, starTable: .64,
  lancet: 1.55, hart: 1.28, thorn: 1.69, coral: 1.01, vesperBed: 1.81,
  feast: .81, octagon: .78, braid: .49, fold: .64, lily: .69,
  wardens: 2.05, coffer: .74, roseLight: 1.86, vigil: 1.56, bower: 2.05,
  macaw: 1.91, blueTit: 1.63, barnOwl: 1.99,
  garnetWeave: .018, reedWeave: .018, nightWeave: .018,
  oven: 1.21, pantry: 1.68, rose: 1.93, lantern: 1.72, chaise: 1.09,
};

/** the pieces a hero sits in, checked to seat him */
const SEATS: readonly FurnitureId[] = ['wing', 'hart', 'lancet', 'thorn'];
/** the pieces that show the hero's gear, waited for till they do */
const EXHIBITS: readonly FurnitureId[] = ['weaponCase', 'rack', 'armour'];

/**
 * What the gallery does past each piece's picture with the two that move (the aviary, the fountain): `still`
 * nothing, `perched` the dove pictured on its perch alone, `check` a whole cycle of each read, `film` that cycle
 * pictured frame by frame too (for review, where the lab takes screens).
 */
export type Moving = 'still' | 'perched' | 'check' | 'film';

/** The camera's place round a piece of `height` stood at `AT`, as each kind of piece is best seen. */
function pieceShot(id: FurnitureId): { pos: Vec3; look: Vec3; fov: number } {
  const height = HEIGHTS[id];
  const piece = furnishing(id);
  const yaw = ['reading', 'writing', 'drawers'].includes(id) ? 2 : 0;
  const width = yaw ? piece.d : piece.w;
  const depth = yaw ? piece.w : piece.d;
  const bed = id.endsWith('Bed') || id === 'bed';
  const upright = id === 'screen' || id === 'harp' || id === 'rack';
  const turn = piece.rug ? 0 : id === 'vesperBed' ? -.85 : bed ? -.49 : upright ? .15 : .45;
  const low = height < .9 || id === 'war' || id === 'chess';
  const pitch = piece.rug ? 1.32 : id === 'vesperBed' ? .325 : bed ? .57 : height > 1.4 ? .185 : low ? .53 : .325;
  const reach = Math.max(width * .91 + depth * .48, height * Math.cos(pitch) + depth * Math.sin(pitch)) * 2.85;
  const look = new Vec3(AT.x, height * .52, AT.z);
  const way = new Vec3(Math.sin(turn) * Math.cos(pitch), Math.sin(pitch), Math.cos(turn) * Math.cos(pitch));
  const { distance, fov } = fromInside(reach, 30);
  return { pos: look.clone().add(way.multiplyScalar(distance)), look, fov };
}

/** `id` placed alone in the Homestead: it stands, seats, holds its exhibits and shows one tabletop at most. */
async function placeAlone(lab: Lab, id: FurnitureId): Promise<void> {
  const yaw = ['reading', 'writing', 'drawers'].includes(id) ? 2 : 0;
  writeHome({ palette: { light: 1 }, war: { x: 3.3, z: 4.5, turn: 0 },
    red: { x: 0, z: 0, turn: 0, stored: true }, [id]: { ...AT, turn: yaw, ...(id === 'trestle' && { top: 2 }) } });
  stageCamera(pieceShot(id), true);
  await lab.step(5);
  const node = furnitureNode(id);
  if (!node.visible) throw new Error(`Missing delivery: ${id}`);
  if (SEATS.includes(id)) {
    const seat = G.arena.seats.find((s) => s.outline.some((outline) => outline.root === node));
    if (!seat || !seatSpot(seat, AT.x, AT.z + 1, .28)) throw new Error(`Cannot sit on ${id}`);
  }
  if (EXHIBITS.includes(id)) {
    const shown = () => node.getObjectByName(`Exhibit ${G.profile.classId}`);
    for (let n = 0; n < 45 && !shown(); n++) await lab.step(2);
  }
  const tops = node.children.filter((child) => child.userData.tabletop && child.visible);
  if (tops.length !== (id === 'trestle' ? 1 : 0)) throw new Error(`Overlapping tabletop displays on ${id}`);
}

/** The dove's or the lily's full cycle read (filmed as `film`): no full motion, or a dove that never rests, fails. */
async function cycle(lab: Lab, id: 'aviary' | 'fountain', moving: Node, film: boolean): Promise<void> {
  const wing = id === 'aviary';
  const crop = squareCrop();
  const node = furnitureNode(id);
  const feet = node.getObjectByName('Dove feet');
  const head = node.getObjectByName('Dove head');
  let hop = 0;
  let preen = 0;
  let peck = 0;
  let low = Infinity;
  let high = -Infinity;
  let raised = 0;
  // (one full perch cycle, even on a still run, so a constantly beating wing fails too)
  const duration = wing ? Math.round(60 * DOVE_CYCLE) : 150;
  const stride = wing ? 3 : 2;
  for (let time = 0; time < duration;) {
    const filming = film && time < (wing ? 548 : 150);
    const step = Math.min(duration - time, filming ? stride : 6);
    await stepPosed(lab, step);
    const value = wing ? moving.rotation.z : moving.scale.x;
    low = Math.min(low, value);
    high = Math.max(high, value);
    if (value > .01) raised += step;
    if (feet && head) {
      hop = Math.max(hop, feet.position.y);
      preen = Math.max(preen, head.rotation.y);
      peck = Math.max(peck, head.rotation.z);
    }
    if (filming) {
      const name = `${id}-motion-${String(time / stride).padStart(3, '0')}`;
      pictures.push(await lab.screenNow(name, [], crop));
    }
    time += step;
  }
  if (high - low < (wing ? .94 : .75)) throw new Error(`No full motion on ${id}: ${high - low}`);
  if (wing && (hop < .064 || preen < 1.45 || peck < .4)) throw new Error('Missing dove hop, preen or peck');
  if (wing && raised / duration > .1) throw new Error('Dove no longer rests between stretches');
}

/** The aviary's dove or the fountain's lily, placed: pictured perched, then its cycle read as `moving` asks. */
async function mover(lab: Lab, id: 'aviary' | 'fountain', moving: Moving): Promise<void> {
  const wing = id === 'aviary';
  const part = furnitureNode(id).getObjectByName(wing ? 'Dove wing' : 'Lily ripple');
  if (!part) throw new Error(`Room merge lost moving parts on ${id}`);
  const film = moving === 'film' && lab.captureScreens;
  if (wing) {
    const target = new Vec3(AT.x, 1.15, AT.z);
    stageCamera({ pos: target.clone().add(new Vec3(.085, .079, 1.41)), look: target, fov: 30 }, true);
    await lab.step(3);
    pictures.push(await lab.screenNow('perched', [], squareCrop()));
    if (moving === 'perched') return;
  } else if (film) {
    const target = new Vec3(AT.x, .534, AT.z);
    stageCamera({ pos: target.clone().add(new Vec3(.627, 1.47, 2.887)), look: target, fov: 30 }, true);
  }
  await cycle(lab, id, part, film);
}

/** Every one of `ids` placed alone and pictured; the moving ones read as `moving` asks. */
export async function gallery(lab: Lab, ids: readonly FurnitureId[], moving: Moving): Promise<void> {
  // (the pointer up in the roof: at rest on a chair, that was outlined in every picture)
  lab.aim = new Vec3(AT.x, 6, AT.z);
  for (const id of ids) {
    await placeAlone(lab, id);
    if (!inFrame(lab, furnitureNode(id))) throw new Error(`Nothing of the ${id} in its own picture`);
    pictures.push(await lab.screen(`piece-${id}`, [], squareCrop()));
    if (moving === 'still') continue;
    if (id === 'aviary' || id === 'fountain') await mover(lab, id, moving);
  }
}

/** The hearth's flames under its opening, at least one. */
function hearthLit(): void {
  let flames = 0;
  builtRoom('home').group.traverse((node) => {
    if (!node.userData.fireFlames) return;
    flames++;
    const uniforms = node.userData.flames;
    if (uniforms.uBox.value.y + uniforms.uCentre.value.y > 1.001) throw new Error('Flames above the hearth opening');
  });
  if (!flames) throw new Error('No live hearth');
}

/** The mantel's necklace close up, the hearth lit under it, and the stairs' three rails each with their finishes. */
export async function details(lab: Lab): Promise<void> {
  const shift = roomAt('home');
  const crop = squareCrop();
  showHomeDecor(new Map([['mantel-3', 'pearls']]));
  const necklace = homeDecor().find((piece) => piece.shown && piece.spot === 'mantel-3');
  if (!necklace?.piece.visible) throw new Error('Missing mantel necklace');
  const gem = necklace.piece.getWorldPosition(new Vec3());
  gem.y += .116;
  stageCamera({ pos: gem.clone().add(new Vec3(-.612, .488, .028)), look: gem, fov: 29 }, true);
  hearthLit();
  for (const tick of [1, 2, 3]) {
    await lab.step(28);
    pictures.push(await lab.screenNow(`shelf-${tick}`, [], crop));
  }
  const hearth = gem.clone().add(new Vec3(0, -.651, .19));
  stageCamera({ pos: gem.clone().add(new Vec3(-3.41, .324, .9)), look: hearth, fov: 39 }, true);
  await lab.step(4);
  pictures.push(await lab.screenNow('hearth', [], crop));
  for (const stairs of [0, 1, 2]) {
    writeHome({ palette: { light: 1, stairs, floor: [0, 4, 5][stairs], walls: [0, 6, 9][stairs] } });
    stageCamera({ pos: new Vec3(2.35, 3.73, shift + 3.5), look: new Vec3(-1.63, .88, shift + .74), fov: 54 }, true);
    await lab.step(5);
    railsShown(stairs);
    pictures.push(await lab.screenNow(`stairs-${stairs}`, [], crop));
  }
}

/** the loft's beds, each laid with its bedside table */
const LOFT_BEDS = ['briarBed', 'willowBed', 'moonBed'] as const;
/** the bedside table laid with each of `LOFT_BEDS` */
const LOFT_TABLES = ['posyTable', 'pearlTable', 'starTable'] as const;

/** Each loft bed laid with its table, a rug and the old bed stored: every layout allowed. */
export function loftLayouts(): void {
  const { x0, x1, z0, z1 } = HOME_LOFT.bed;
  const at = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, loft: true, turn: 0 };
  for (const [i, id] of LOFT_BEDS.entries()) {
    const layout = {
      bed: { ...at, stored: true }, [id]: at, [LOFT_TABLES[i]]: { x: 1.1, z: -2.9, turn: 0, loft: true },
      runner: { ...at, stored: true }, reedWeave: { x: 3.3, z: -2.16, turn: 0, loft: true },
    };
    const blocked = problem(layout);
    if (blocked) throw new Error(`${id} loft ${blocked}`);
  }
}

/** Every piece, the starter set too, pictured still (one picture a piece, none missing), then the stash moved. */
export async function catalogue(lab: Lab, found: Found): Promise<void> {
  await inHome(lab, () => gallery(lab, furnitureIds, 'still'));
  if (pictures.length !== furnitureIds.length) found.problems.push('Incomplete furniture catalogue');
  await movedStash(lab);
}
