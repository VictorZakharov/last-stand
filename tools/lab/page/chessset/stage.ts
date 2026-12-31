// A chess set stood alone for `lab chessset`: the board, its pieces, the table and candle by it, lit by its own room's
// lights and drawn by the game's renderer, its grade and its bloom, with no game booted and no room drawn.
//
// The room's own builder (src/world/houses) makes the lights and the table, so a light moved in the tavern moves here
// too. Everything it built away from the table is dropped before the first frame, so the page makes no texture, no
// buffer and no pipeline of it. What the walls and the people would shade or hide is therefore missing here: a set is
// judged by its shapes, its materials and how it glows, not as the room's own picture.
import { G } from '../../../../src/state';
import { boundsOf, LitMaterial, Mesh, Node, PointLight, Vec3, World } from '../sceneApi';
import { initRenderer, render, type Shot } from '../../../../src/core/renderer';
import { useQuality } from '../../../../src/core/quality';
import { rigMorePointLights } from '../../../../src/core/webgpu';
import { initLights } from '../../../../src/fx/lights';
import { arenaLights, setLookColours } from '../../../../src/world/arenaRig';
import { envMap } from '../../../../src/world/props';
import { ROOM_LOOK } from '../../../../src/world/rooms';
import { chessTable, selectTable, showPosition, squareWorld, stepGlides } from '../../../../src/world/chessTable';
import { showFour } from '../../../../src/world/fourBoard';
import { FourGame } from '../../../../src/chess/four';
import { fromFen } from '../../../../src/chess/rules';
import { chessShot } from '../../../../src/ui/screens/chess/chessShot';
import { TUNE } from '../../../../src/engine/globals';
import { PIPELINES } from '../../../../src/engine/pipelinesAside';
import { drawFrom, drawnNow, drawsFewer, lineShot, partOf, turnedAside, type Part } from './fewer';

/** the sets, by the room whose table each is on */
export const SETS = { tavern: 'tavern', odo: 'merchant', hollis: 'library', home: 'home', four: 'tavern' } as const;
/** Chess set available for an isolated render. */
export type SetName = keyof typeof SETS;
/** the views: the chess screen's own (chessShot.ts), and close ones of the pieces */
export const VIEWS = ['seat', 'top', 'side', 'white', 'black', 'knights', 'corner'] as const;
/** Camera angle available for a staged chess set. */
export type ViewName = (typeof VIEWS)[number];

/** how far from the board's middle, along the floor, what the builder stood is kept (m): the table and its candle,
 *  not the stools at it */
const KEPT = 0.52;
/** a frame's step (s), and the most frames waited for the pipelines */
const FRAME_S = 1 / 60, MOST_FRAMES = 600;
/** the moment a set is drawn at to be compared with itself (s, of the game's clock) */
const FEWER_AT = 90;

type Builder = (group: Node) => Generator<unknown, { extra?: { look?: typeof ROOM_LOOK } }, undefined>;
const ROOMS = import.meta.glob<{ build: Builder }>('../../../../src/world/houses/*.ts');

/** Board, pieces and scene prepared for a chess set view. */
export interface Staged {
  set: SetName;
  /** the frame drawn from a view till it's whole: how many frames that took */
  draw(view: ViewName | Shot): Promise<number>;
  /** the bloom's passes drawn or left out (`TUNE.bloom`: the renderer's own `holdBloom` reaches nothing now) */
  bloom(on: boolean): void;
  /** the table, the candle and the floor drawn or left out, their light on the board either way */
  round(on: boolean): void;
  /** whether the tree draws a set from fewer triangles seen from afar (`fewer.ts`) */
  drawsFewer(): boolean;
  /** the set drawn from every triangle or from fewer, from where the game first draws it so (or, `near`, from the
   *  seat), the view turned `aside` of a pixel: how many triangles, how wide a pixel is there, and where in the
   *  picture the board stands */
  fewer(few: boolean, near: boolean, aside: number): Promise<{ triangles: number; pixelMm: number; part: Part }>;
  /** the board's fittings given off light of their own, as they once were (the canary) */
  glow(): void;
}

/** The renderer started on `container` and `set` stood in it, ready to draw. `position`: a FEN, else the start's. */
export async function stage(container: HTMLElement, set: SetName, position?: string): Promise<Staged> {
  const scene = G.scene = new World();
  await initRenderer(container, false, scene);
  initLights(scene);
  const lights = arenaLights(scene);
  const id = SETS[set];
  const load = Object.entries(ROOMS).find(([path]) => path.endsWith(`/${id}.ts`))![1];
  const { build } = await load();
  const room = new Node();
  const building = build(room);
  let step = building.next();
  while (!step.done) step = building.next();
  const look = step.value.extra?.look ?? ROOM_LOOK;
  scene.add(room);
  room.updateMatrixWorld(true);
  selectTable(id);
  const table = chessTable()!;
  dropAllBut(room, table);
  room.updateMatrixWorld(true);
  rigMorePointLights(room);
  // (what the quality level sets and the frame reads of the arena)
  G.arena = { room: id, place: 'village', hallShown: false, villageDaylight: 0, moon: lights.moon,
    rooms: {}, sunShadowChanged: () => undefined, obstacles: [], seats: [], props: [], propsRev: 0 } as never;
  G.players = [];
  G.enemies = [];
  G.time = 60;
  useQuality('high');
  setLookColours(lights, look);
  scene.environment = envMap(null as never, look.env);
  showPosition(fromFen(position ?? START).board);
  const boards = new Set<Node>([table.board]);
  if (set === 'four') {
    const beside = new Set(table.board.parent!.children), game = new FourGame();
    showFour(table, game);
    // (it opens over a third of a second)
    G.time += 1;
    showFour(table, game);
    for (const one of table.board.parent!.children) if (!beside.has(one)) boards.add(one);
  }
  scene.updateMatrixWorld(true);
  // (a frame of the board's own: what it does as its room is first shown)
  stepGlides(0);
  const onBoard = (one: Node | null): boolean => !!one && (boards.has(one) || onBoard(one.parent));
  return {
    set,
    draw: (view) => draw(typeof view === 'string' ? shotOf(view) : view),
    bloom: (on) => { TUNE.bloom = on ? 1 : 0; },
    round: (on) => room.traverse((one) => { if (one instanceof Mesh && !onBoard(one)) one.visible = on; }),
    // (the four-player tray's pieces are its own: none of the two-player set's are shown)
    drawsFewer: () => drawsFewer() && set !== 'four',
    async fewer(few, near, aside) {
      const shot = turnedAside(near ? shotOf('seat') : lineShot(table.board, shotOf('seat')), aside);
      await draw(shot);
      await drawFrom(!few ? 'never' : near ? 'always' : 'game');
      // (the same frames of the same moment for each: the grade's grain and the candle's flame go by the clock)
      G.time = FEWER_AT;
      await draw(shot);
      return { ...drawnNow(table.board), part: partOf(table.board) };
    },
    glow: () => room.traverse((one) => {
      const material = one instanceof Mesh && onBoard(one) ? one.material : null;
      if (!(material instanceof LitMaterial) || material.map || !material.flatShading) return;
      material.emissive.setHex(0xffdfaa);
      material.emissiveIntensity = 0.9;
      material.needsUpdate = true;
    }),
  };
}
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

/** Everything in `room` taken out but its lights and what stands on and under the chess table. */
function dropAllBut(room: Node, at: { x: number; z: number; board: Node }): void {
  const gone: Mesh[] = [];
  const middle = new Vec3();
  room.traverse((one) => {
    if (!(one instanceof Mesh)) return;
    for (let up: Node | null = one; up; up = up.parent) if (up === at.board) return;
    boundsOf(one).getCenter(middle);
    if (Math.hypot(middle.x - at.x, middle.z - at.z) > KEPT || middle.y > 1.4) gone.push(one);
  });
  for (const one of gone) {
    // (a light hung under a mesh stays, where it is)
    for (const child of [...one.children]) if (child instanceof PointLight) room.attach(child);
    one.removeFromParent();
  }
}

/** The camera of `view`: the chess screen's, white's seat, with nothing of the screen covered. */
export function shotOf(view: ViewName): Shot {
  const aspect = innerWidth / innerHeight, open = { side: 0, foot: 0 };
  if (view === 'seat' || view === 'top' || view === 'side') return chessShot(view, 'w', aspect, open);
  const close = (sq: number, from: [number, number, number], up: number, fov: number): Shot => {
    const look = squareWorld(sq).add(new Vec3(0, up, 0));
    const table = chessTable()!, turn = table.board.rotation.y;
    const pos = new Vec3(...from).applyAxisAngle(new Vec3(0, 1, 0), turn).add(look);
    return { pos, look, fov };
  };
  // (squares counted a1 = 0; the board's own +z toward white, +x toward the h-file)
  if (view === 'white') return close(3, [0.16, 0.13, 0.3], 0.02, 34);
  if (view === 'black') return close(59, [0.14, 0.12, 0.3], 0.02, 34);
  if (view === 'knights') return close(6, [-0.13, 0.06, 0.15], 0.018, 30);
  return close(0, [-0.12, 0.16, 0.2], 0.0, 36);
}

/** The frame drawn from `shot` till none of its pipelines is missing: how many frames that took. */
async function draw(shot: Shot): Promise<number> {
  const cam = G.camera;
  cam.position.copy(shot.pos);
  cam.near = 0.03;
  cam.fov = shot.fov;
  cam.aspect = innerWidth / innerHeight;
  cam.lookAt(shot.look);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  for (let frame = 1; frame <= MOST_FRAMES; frame++) {
    G.time += FRAME_S;
    PIPELINES.unready = 0;
    render();
    await new Promise(requestAnimationFrame);
    if (!PIPELINES.unready && frame > 3) return frame;
  }
  throw new Error('the set was never drawn whole: its pipelines never came');
}
