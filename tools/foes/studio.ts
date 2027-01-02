// The sculpting studio's page (tools/foes): the engine and one foe or boss, nothing else of the game. A picture of a
// foe took a boot of the whole game, 20 to 80 s of each 55 to 95 s round; here the page is up in seconds. It draws
// through the lab's own studio (tools/lab/page/studio.ts: the same light, lens and cameras as `lab foelook`), so a
// picture here and one there are the same.
import { boundsOf, Vec3, World, type Mesh, type Node } from '../../src/engine/api/index.ts';
import { photosFor } from '../../src/core/pbr';
import { readyMap } from '../../src/core/textures';
import { initRenderer } from '../../src/core/renderer';
import { particles } from '../../src/fx/particles';
import { G } from '../../src/state';
import { FOES as AMBUSH } from '../../src/data/foes/highwaymen';
import { envMap } from '../../src/world/props';
import { setRelief } from '../../src/world/ground';
import { bossList, piecesReady } from '../../src/entities/models/form/lay';
import type { PackedPieces } from '../../src/entities/models/form/packed';
import { giveSculpted, SCULPTED_BOSSES } from '../../src/entities/models/form/sculpts';
import { FALL } from '../../src/entities/models/fallPose';
import { built } from '../../src/entities/models/steps';
import type { AnimState, Model } from '../../src/types';
import type { Lab } from '../lab/page/lab';
import { atEase, BOSS_FRAMES, FRAMES, framedFrom, type Frame } from '../lab/page/foeFrames';
import { FOLK_FRAMES, folkFramed } from '../lab/page/folkFrames';
import { bytesOf, countsOf, shoot, studio } from '../lab/page/studio';
import { FOLK } from './folk';
import type { Hole } from './holes';
import { listOf } from './lists';
import { scriptApart } from './scriptApart';
import type { PieceAsked, PieceMade } from './pieces.worker';

/** Each foe's builder, its module loaded as it's asked for: the models' registry would load every hero with it. */
const BUILDERS: Record<string, () => Promise<() => Model>> = {
  // sorted
  barkhulk: async () => (await import('../../src/entities/models/treant')).buildTreant,
  bellwarden: async () => {
    await piecesReady('bellghost');
    return (await import('../../src/entities/models/bellWarden')).buildBellWarden;
  },
  brigand: async () => {
    const { highwaymanSteps } = await import('../../src/entities/models/highwaymen');
    return () => built(highwaymanSteps(false));
  },
  brute: async () => (await import('../../src/entities/models/brute')).buildBrute,
  cantor: async () => (await import('../../src/entities/models/cantor')).buildCantor,
  colossus: async () => {
    const { buildBrute } = await import('../../src/entities/models/brute');
    return () => buildBrute('colossus');
  },
  deepstone: async () => (await import('../../src/entities/models/deepstone')).buildDeepstone,
  husk: async () => (await import('../../src/entities/models/husk')).buildHusk,
  imp: async () => (await import('../../src/entities/models/imp')).buildImp,
  lunaveil: async () => {
    await readyMap('moonWing');
    return (await import('../../src/entities/models/lunaveil')).buildLunaveil;
  },
  mossback: async () => (await import('../../src/entities/models/mossback')).buildMossback,
  outlaw: async () => {
    const { highwaymanSteps } = await import('../../src/entities/models/highwaymen');
    return () => built(highwaymanSteps(true));
  },
  rootmother: async () => (await import('../../src/entities/models/rootmother')).buildRootmother,
  sentinel: async () => (await import('../../src/entities/models/deepstone')).buildSentinel,
  sporecaller: async () => (await import('../../src/entities/models/sporecaller')).buildSporecaller,
  stag: async () => (await import('../../src/entities/models/stag')).buildStag,
  thornheart: async () => {
    const { buildTreant } = await import('../../src/entities/models/treant');
    return () => buildTreant('thornheart');
  },
  thornling: async () => (await import('../../src/entities/models/thornling')).buildThornling,
  twinreliquary: async () => (await import('../../src/entities/models/twins')).buildTwinReliquary,
  twinslab: async () => (await import('../../src/entities/models/twins')).buildTwinSlab,
  witch: async () => (await import('../../src/entities/models/witch')).buildWitch,
};

/** the pieces made at once: the PC is shared */
const AT_ONCE = Math.min(6, Math.max(1, Math.floor(navigator.hardwareConcurrency / 3)));

/** a foe pictured: each view's picture (a data URL), what it's drawn with, and where the time went (ms) */
export interface FoePictured {
  pictures: Record<string, string>;
  /** each action's pictures, by its moments */
  acting: Record<string, Record<string, string>>;
  triangles: number;
  bytes: number;
  /** how wide, high and deep it stands as pictured (m) */
  stands: [number, number, number];
  /** how its script's fall differs from its hand pose's, if it does */
  apart: string[];
  road?: string;
  pieces: { name: string; triangles: number; holes: Hole[]; faults: string[]; ms: number }[];
  took: Record<string, number>;
}

// (the lab's studio reads the browser's time from the lab's clock, which stands still there: here it's the browser's)
Object.assign(window, {
  __labClock: { realNow: () => performance.now(), realFrame: () => new Promise((done) => setTimeout(done, 8)) },
});

/** The engine, booted with an empty scene. */
async function boot(): Promise<void> {
  G.scene = new World();
  // (the bark is made on this page, not by the game's loading workers, and only from its photo once that's decoded:
  // without it the forest's foes were pictured in a bark the game never shows)
  await Promise.all([initRenderer(document.getElementById('game')!, false, G.scene), photosFor('bark')]);
  G.scene.environment = envMap(null, {} as Parameters<typeof envMap>[1]);
  particles.init(G.scene);
  // (the engine asks the arena which place a frame is of: here it is none)
  G.arena = { place: 'studio', room: null, hallShown: false, villageDaylight: 0 } as unknown as typeof G.arena;
}

/** `kind`'s pieces made, several workers at once, handed to its next build, those `without` names drawn as nothing;
 *  each one's triangles and time (none for a model with no list of pieces, made whole as it's built). */
async function sculpted(kind: string, without: string[]): Promise<FoePictured['pieces']> {
  const listed = listOf(kind);
  if (!listed) return [];
  if (SCULPTED_BOSSES.includes(kind)) await bossList(kind);
  const list = (await listed()).sculpt();
  const left = Object.keys(list);
  const unknown = without.filter((name) => !left.includes(name));
  if (unknown.length) throw new Error(`${kind} has no piece ${unknown.join(', ')} (its pieces: ${left.join(', ')})`);
  const made: PackedPieces = {};
  const told: FoePictured['pieces'] = [];
  const work = async (): Promise<void> => {
    const worker = new Worker(new URL('./pieces.worker.ts', import.meta.url), { type: 'module' });
    for (let name = left.shift(); name; name = left.shift()) {
      const { piece, holes = [], faults = [], ms, error } = await new Promise<PieceMade>((done, fail) => {
        worker.onmessage = ({ data }) => done(data);
        worker.onerror = (event) => fail(new Error(event.message));
        worker.postMessage({ kind, name } satisfies PieceAsked);
      });
      if (!piece) throw new Error(error);
      if (without.includes(name)) piece.index = new Uint32Array(3);
      made[name] = piece;
      const corners = piece.index?.length ?? piece.attributes.position.array.length / 3;
      told.push({ name, triangles: corners / 3 * (list[name].twin ? 2 : 1), holes, faults, ms });
    }
    worker.terminate();
  };
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, left.length) }, work));
  giveSculpted(kind, made);
  return told;
}

const booted = boot();

/** What else a foe is pictured by: the pieces left out, a place to look at close (`Frame.hand`), and the actions it's
 *  pictured through. */
export interface Asked { without?: string[]; close?: Frame['hand'] | null; acts?: string[]; grip?: boolean }

/** the moments of an action pictured (its shares; a blow lands on its `hit`), how long one is played (s), its step */
const MOMENTS = [0.1, 0.3, 0.45, 0.55, 0.7, 0.92];
/** ...and of a fall and the getting up from it, film enough to see how it goes */
const FALLING = Array.from({ length: 24 }, (_, k) => (k + 1) / 25);
const HIT = 0.55;
const PLAYED = 1.8;
const STEP = 1 / 60;
/** the seconds of idle between two actions */
const AT_REST = 0.6;
/** how much more than its body an action's frame takes in */
const REACHING = 1.35;

/** `model` through action `act`, a picture a moment: an attack's name, `walk` (a stride and a half), `fell` and
 * `facedown` (knocked down
 *  and up again), `die`, `startled` and `stunned` (its face: models/foeFace.ts) or `open` (a
 *  boss's weak spot bared); of the close-up asked for where `near`. */
async function acted(
  scene: World, model: Model, frame: Frame, act: string, near: boolean, apart: string[],
  swing?: { windup: number; recover: number },
): Promise<Record<string, string>> {
  const duration = swing ? swing.windup + swing.recover : PLAYED;
  const hit = swing ? swing.windup / duration : HIT;
  const wider = near ? 1 : REACHING;
  const shot = framedFrom({ ...frame, wide: frame.wide * wider, high: frame.high * wider })
    .filter(({ name }) => name === (near ? 'hand' : 'quarter'));
  const pictures: Record<string, string> = {};
  let t = 1;
  const step = (state: Partial<AnimState>): void => {
    model.animate({ t: t += STEP, dt: STEP, phase: 0, move: 0, action: null, hit: 0, dead: -1, ...state });
  };
  for (let k = 0; k < AT_REST / STEP; k++) step({});
  let share = 0;
  const falls = act === 'fell' || act === 'facedown';
  for (const moment of falls ? FALLING : MOMENTS) {
    for (; share < moment; share += STEP / duration) {
      if (act === 'walk') {
        if (swing) model.root.position.z += STEP * 2.9;
        step({ move: 1, phase: share * Math.PI * 3 });
      } else if (act === 'fell' || act === 'facedown') {
        step({ felled: share * FALL.stands, felledWay: act === 'fell' ? 1 : -1 });
      } else if (act === 'die') step({ dead: share });
      else if (act === 'startled') step({ shock: 1 - share });
      else if (act === 'stunned') step({ stunned: Math.min(1, share * 5) });
      else if (act === 'open') step({ boss: { phase: 0, weak: 1, warded: false } });
      else step({ action: { name: act, t: share, hit } });
    }
    if (falls) {
      const told = scriptApart(model, {
        t, dt: 0, phase: 0, move: 0, action: null, hit: 0, dead: -1,
        felled: share * FALL.stands, felledWay: act === 'fell' ? 1 : -1,
      });
      if (told) apart.push(`${act}: ${told}`);
    }
    const z = model.root.position.z;
    if (swing && act === 'walk') model.root.position.z = 0;
    scene.updateMatrixWorld(true);
    pictures[`${act} ${moment}`] = (await shoot({ drawing: false } as Lab, scene, shot)).tiles[0].png;
    model.root.position.z = z;
  }
  if (swing && act === 'walk') {
    model.root.position.z = 0;
    model.root.userData.legs.reset();
    // The walk translated its root and recentered only for the photographs. Return to rest before
    // measuring another action to avoid including the camera reset in the next wrist speed.
    atEase(model);
  }
  return pictures;
}

/** Foe `kind` made and pictured from each of its views, and by what else is `asked`. */
export async function picture(kind: string, asked: Asked = {}): Promise<FoePictured> {
  const { without = [], close, acts = [], grip } = asked;
  const marks: [string, number][] = [['start', performance.now()]];
  const mark = (name: string): void => { marks.push([name, performance.now()]); };
  await booted;
  mark('engine');
  const [build, pieces] = await Promise.all([BUILDERS[kind](), sculpted(kind, without)]);
  mark('sculpt');
  const highway = kind === 'brigand' || kind === 'outlaw';
  if (highway) setRelief({ half: 1, cell: 1, n: 3, heights: new Float32Array(9), dais: false });
  const model = atEase(build());
  if (grip && highway) {
    try {
      const road = (await import('./road')).checkGrip(model, kind);
      return { apart: [], pictures: {}, acting: {}, pieces, took: {}, triangles: 0, bytes: 0, stands: [0, 0, 0], road };
    } finally {
      model.dispose();
      setRelief(null);
    }
  }
  mark('model');
  const scene = studio(true);
  scene.add(model.root);
  scene.updateMatrixWorld(true);
  const frame: Frame = highway
    ? { wide: 1.55, high: 1.95, head: [1.67, 0.07], headSize: 0.51 }
    : { ...{ ...FRAMES, ...BOSS_FRAMES }[kind] };
  if (close) frame.hand = close;
  const { tiles } = await shoot({ drawing: false } as Lab, scene, framedFrom(frame));
  mark('pictures');
  const took = Object.fromEntries(marks.slice(1).map(([name, at], k) => [name, at - marks[k][1]]));
  const pictures = Object.fromEntries(tiles.map(({ view, png }) => [view, png]));
  const acting: FoePictured['acting'] = {};
  const { triangles } = countsOf(model.root);
  const bytes = bytesOf(model.root);
  const size = boundsOf(model.root).getSize(new Vec3());
  const apart: string[] = [];
  for (const act of acts) {
    const swing = highway && (act === 'attack' || act === 'walk') ? AMBUSH[kind]?.def : undefined;
    acting[act] = await acted(scene, model, frame, act, !!close, apart, swing);
  }
  const road = highway && acts.includes('attack') ? (await import('./road')).checkGrip(model, kind) : undefined;
  if (highway) setRelief(null);
  scene.remove(model.root);
  model.dispose();
  return { pictures, acting, apart, road, triangles, bytes, stands: [size.x, size.y, size.z], pieces, took };
}

/** A villager's triangles by his parts' names (a part nobody named by its joint's), nothing timed
 *  or looked for in them. */
function partsOf(root: Node): FoePictured['pieces'] {
  const parts = new Map<string, number>();
  root.traverseVisible((child) => {
    const mesh = child as Mesh;
    if (!mesh.isMesh) return;
    const name = mesh.name || mesh.parent?.name || 'unnamed';
    const { index, attributes } = mesh.geometry;
    parts.set(name, (parts.get(name) ?? 0) + (index ?? attributes.position).count / 3);
  });
  return [...parts].map(([name, triangles]) => ({ name, triangles, holes: [], faults: [], ms: 0 }));
}

/** Villager `who` built and pictured from each of his views, and as his talk's card shows him. */
async function pictureFolk(who: string): Promise<FoePictured> {
  const began = performance.now();
  await booted;
  const engine = performance.now();
  const { root, portrait } = await FOLK[who]();
  const model = performance.now();
  const scene = studio(true);
  scene.add(root);
  scene.updateMatrixWorld(true);
  const lab = { drawing: false } as Lab;
  const { tiles } = await shoot(lab, scene, folkFramed(FOLK_FRAMES[who]));
  const { triangles } = countsOf(root);
  const bytes = bytesOf(root);
  const size = boundsOf(root).getSize(new Vec3());
  scene.remove(root);
  const card = await portrait();
  tiles.push(...(await shoot(lab, card.scene, [{ name: 'portrait', camera: card.camera }])).tiles);
  const took = { engine: engine - began, model: model - engine, pictures: performance.now() - model };
  const pictures = Object.fromEntries(tiles.map(({ view, png }) => [view, png]));
  return {
    pictures, acting: {}, triangles, bytes, stands: [size.x, size.y, size.z], pieces: partsOf(root), took,
    apart: [],
  };
}

const pictured = (kind: string, asked: Asked = {}): Promise<FoePictured> => (
  kind in FOLK ? pictureFolk(kind) : picture(kind, asked)
);

Object.assign(window, { foeStudio: { picture: pictured, foes: [...Object.keys(BUILDERS), ...Object.keys(FOLK)] } });
