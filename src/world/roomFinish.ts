// A room finished, on the page: what it does as it runs, apart from the rooms' kit (world/rooms.ts), which its
// builder loads and which a worker may run (#1506). Its walls sealed and cut away by the camera as ghosts, its
// hearth's logs and fire lit, its candles' flames burnt as fires, motes of dust drifting in the firelight, and for a
// builder that leaves its room unfinished (`Built`), what its house does as it runs (`life`, world/roomLives/<id>.ts).
import { Material, Mesh, Node, Vec3 } from '../engine/api/index.ts';
import { HOUSES, roomBehind, type RoomId } from '../data/houses';
import { particles, col } from '../fx/particles';
import { rand } from '../util';
import { flamesLive } from './candleFlames';
import { roomGhosts } from './roomGhosts';
import { pieceIn } from './pieceNamed';
import { buildFire, emberMat, type FireLog } from './fire';
import { HEARTH_LOGS, prepareRoom, type Prepared } from './roomPrepare';
import { HEARTH, isOutside, ROOM_LOOK, SIDE_NAMES, type Build, type Built, type HearthFire, type Laid,
  type Room } from './rooms';

/** What a house does as it runs, made from its room as built (its keeper, its folk): `life` of its file here; what
 *  it adds to the room once it's finished (`finished`: what its warm-up's draw shows, round the room's own); and what
 *  it builds into the finished room on the page in pieces (`finishing`: the Homestead's curios, from the save). */
export type RoomLife = (made: Built<never>) => Partial<Room> & {
  finished?(room: Room): void;
  finishing?(room: Room): FinishSteps<void>;
};

/** A finish in pieces: a piece a `next()`, a promise yielded where the next must wait for it. */
export type FinishSteps<T> = Generator<void | PromiseLike<unknown>, T, undefined>;
/** What a laid room's house makes of it as it runs (`Laid`): the whole of its room. */
export type LaidLife = (made: Laid<never>) => Room;
const LIVES = import.meta.glob<RoomLife | LaidLife>('./roomLives/*.ts', { eager: true, import: 'life' });
/** What a room's life starts as its build begins, where it waits on work of its own (`ahead`: the Homestead's bust's
 *  carving, its own worker's): begun as its life is made, after the worker's build and the unpack, the hold waited
 *  for it, as main's builder began it at its first piece (#1506) */
const AHEAD = import.meta.glob<{ ahead?: () => void;
  /** what the room's life builds into it first, a piece a step */
  before?: (made: Built<never>) => Generator<void, void, undefined> }>('./roomLives/*.ts', { eager: true });

/** What room `id`'s life wants begun as its build begins (`ahead` in its module), begun. */
export const beginAhead = (id: string): void => AHEAD[`./roomLives/${id}.ts`]?.ahead?.();

/** A room its builder left to the page: built of the rooms' kit and left to finish, or laid. */
export type Unfinished = Built<unknown> | Laid<unknown>;

/** A room its builder left unfinished, finished, a piece a step: what its house does as it runs made (where it has a
 *  life of its own) in the piece its builder ended with, as it was when the builder made it there itself, and the
 *  room finished in the next. */
export function* finishSteps(made: Unfinished): FinishSteps<Room> {
  pieceIn(`${made.id}: its life`);
  if ('laid' in made) {
    const live = LIVES[`./roomLives/${made.id}.ts`] as LaidLife | undefined;
    if (!live) throw new Error(`room "${made.id}" was laid with no life (world/roomLives/${made.id}.ts)`);
    // (made in the piece its build ended with, as a built room's life is: the lab reseeds its random numbers each
    // frame, and the stone drew its first trick's time a frame later)
    return live(made as Laid<never>);
  }
  const first = AHEAD[`./roomLives/${made.id}.ts`]?.before?.(made as Built<never>);
  if (first) yield* first;
  const life = (LIVES[`./roomLives/${made.id}.ts`] as RoomLife | undefined)?.(made as Built<never>);
  yield;
  const { finished, finishing, ...lived } = life ?? {};
  const extra = { ...made.extra, ...lived };
  let room: Room;
  if (made.prepared) {
    pieceIn(`${made.id}: its hearths`);
    yield* lightHearthSteps(made.b);
    yield;
    room = yield* finishPreparedSteps(made.id, made.b, made.prepared, extra);
  } else room = finish(made.id, made.b, extra);
  pieceIn(`${made.id}: finished`);
  finished?.(room);
  pieceIn(`${made.id}: its finishing`);
  if (finishing) yield* finishing(room);
  return room;
}

/** Each hearth of the room (`hearth` in rooms.ts) its logs' char (laid by `layLogs`, roomPrepare.ts) and its fire,
 *  its fire's updater where it stood among the room's as the hearth was built (`HearthFire.updaterAt`): before the
 *  room's ghosts take its materials. */
function lightHearths(b: Build): void {
  for (const _ of lightHearthSteps(b)) { /* each hearth at once */ }
}

/** `lightHearths` a hearth a step (a hearth's fire some 8 ms as the Homestead's door was held, #1506). */
function* lightHearthSteps(b: Build): Generator<void, void, undefined> {
  const hearths: Node[] = [];
  b.g.traverse((part) => { if (part.userData.hearthFire) hearths.push(part); });
  hearths.sort((one, other) => one.userData.hearthFire.updaterAt - other.userData.hearthFire.updaterAt);
  let added = 0;
  for (const h of hearths) {
    if (h !== hearths[0]) yield;
    const { at, turn, light, clearance, updaterAt, logs: laid } = h.userData.hearthFire as HearthFire;
    const up = new Vec3(0, 1, 0);
    const world = (x: number, y: number, z: number) => new Vec3(x, y, z).applyAxisAngle(up, turn).add(at);
    const logs: FireLog[] = [];
    const char = emberMat(world(0, 0.15, 0.4), 0.5);
    for (const [x0, y0, z0, x1, y1, z1, r] of HEARTH_LOGS) {
      const from = world(x0, y0, z0), to = world(x1, y1, z1);
      logs.push({ from, to, radius: r * 0.9 });
    }
    laid?.traverse((part) => { if ((part as Mesh).isMesh) (part as Mesh).material = char; });
    const updaters: Build['updaters'] = [];
    buildFire(b.g, {
      at: world(0, 0.06, 0.42), radius: 0.42, height: 0.85, clearance, dish: 0, light, intensity: HEARTH.intensity,
      smoke: 0, smokeColour: 0x2a2826, embers: 4, logs, glow: 0.7,
    }, updaters);
    b.updaters.splice(updaterAt + added, 0, ...updaters);
    added += updaters.length;
    delete h.userData.hearthFire;
  }
}

/** A room as built, its walls sealed. */
export function finish(id: RoomId, b: Build, extra: Partial<Room> = {}): Room {
  const prepared = prepareRoom(id, b);
  lightHearths(b);
  const steps = finishPreparedSteps(id, b, prepared, extra);
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}

/** A room finished on the page from what its pure finish left (`prepareRoom`, roomPrepare.ts, run here or in the
 *  worker that built it): its walls and what stands free made ghosts, its flames made live, its motes of dust. */
function* finishPreparedSteps(id: RoomId, b: Build, prepared: Prepared, extra: Partial<Room>): Generator<void, Room, undefined> {
  const { against, wheels } = prepared;
  b.g.userData.stillDone = prepared.stillDone;
  // (what thins, and how: each wall with what stands against it a ghost as the camera passes it, what stands free
  // opened round him where it hides him, both blended, `roomGhosts.ts`. The camera passes a room's walls
  // (`cameraWall` in core/renderer.ts): drawn in by them it came in close behind him at every wall and table, from
  // Victor's review of #1076, "camera should be see through, not zoom/in constantly.. its annoying". Marked before
  // the room's merge, which keeps nothing of a part's own for a kind with no reach; the floor and the rugs lie under
  // the hole's foot anyway)
  const ghosts = roomGhosts(roomBehind(id) ? 1 : 0, b.sides.length);
  const kept = new Set<Material>([b.M.floor, b.M.rug]);
  // (a wall a step: the Homestead's, taken whole, were a piece of 6 to 8 ms as its door was held, #1506)
  for (const [i, s] of b.sides.entries()) {
    pieceIn(`${id}: its wall ${SIDE_NAMES[i] ?? i} a ghost`);
    // The beam and banners over a full-width opening are interior fittings. Never give them a whole-wall fade,
    // even if the same wall slot in the previous house is still fading back in.
    const ghost = s.opening ? ghosts.free : ghosts.sides[i];
    ghost.take(s.group, kept);
    for (const object of against[i] ?? []) ghost.take(object, kept);
    yield;
  }
  pieceIn(`${id}: what stands free a ghost, its flames, motes`);
  ghosts.free.take(b.g, kept);
  // (the candles' flames burnt as fires, each hidden with the wall it's on as that's cut away)
  // The light is already on the room. Cut its wheel and flames with the roof in overhead view.
  flamesLive(prepared.flames, b.updaters);
  const [hx, hz] = HOUSES[id].half;
  // (motes of dust drifting in the firelight, where the room stands in its house's scene)
  let due = 0;
  b.updaters.push((dt) => {
    due += dt * 4;
    for (; due >= 1; due--) {
      particles.glow.spawn({
        x: rand(-hx + 0.5, hx - 0.5), y: rand(0.6, 2.6), z: b.g.position.z + rand(-hz + 0.5, hz - 0.5),
        vx: rand(-0.03, 0.03), vy: rand(-0.01, 0.04), vz: rand(-0.03, 0.03),
        life: rand(4, 7), size: rand(0.008, 0.014), sizeEnd: 0.005,
        color: col(0xffd8a8, 0.45), colorEnd: col(0xffb070, 0.08), gravity: 0, drag: 0.2,
      });
    }
  });
  return {
    id, group: b.g, look: ROOM_LOOK, wall: b.wall, obstacles: b.obstacles, seats: b.seats,
    relief: { half: 1, cell: 1, n: 2, heights: new Float32Array(4), dais: false },
    update(dt, t) {
      for (const u of b.updaters) u(dt, t);
      for (const ghost of [...ghosts.sides, ghosts.free]) ghost.ease(dt);
    },
    cutAway(eye, close = false) {
      for (const wheel of wheels) wheel.visible = close;
      b.sides.forEach((s, i) => {
        const past = !(close && s.opening) && isOutside(s.outside, eye);
        // (from above a dollhouse, the walls before it left out; in the close views never: a ghost of each it's past.
        // A ceiling the camera is over is left out in any view, as a roof over him is: a ghost of the Hall of Records'
        // lower ceiling lay dark over the lower half of the screen with the camera drawn out over it, from Victor's
        // review of #1076, "also here a thinning bug")
        const ceiling = SIDE_NAMES[i] === 'ceiling';
        const ghosted = close && past && !ceiling && !s.gone;
        s.group.visible = !past || ghosted;
        for (const object of against[i] ?? []) object.visible = s.group.visible;
        ghosts.sides[i].toward = ghosted ? 1 : 0;
      });
    },
    showSide(side, shown) {
      const at = SIDE_NAMES.indexOf(side);
      b.sides[at].group.visible = shown;
      for (const object of against[at] ?? []) object.visible = shown;
      if (!shown) ghosts.sides[at].toward = 0;
    },
    showAll() {
      for (const wheel of wheels) wheel.visible = true;
      for (const s of b.sides) s.group.visible = true;
      for (const objects of against) for (const object of objects) object.visible = true;
    },
    // (a side a room adds past the shell's by its group's name: Homestead's eaves, world/homeLoft.ts)
    cutNow: () => b.sides.flatMap((s, i) => (s.group.visible ? [] : [SIDE_NAMES[i] ?? s.group.name])),
    ghostNow: () => b.sides.flatMap((s, i) => (ghosts.sides[i].toward > 0 ? [SIDE_NAMES[i] ?? s.group.name] : [])),
    ...extra,
  };
}
