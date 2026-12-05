// `lab decor --lineup`: every curio side by side, a row of their cards' pictures (the guide's portraits, as the curios
// menu shows them: src/ui/curioPicture.ts) over a row of the same pieces as a player in the room sees them, a few
// paces off, so two that look alike are seen together (from Victor's review of #1076: the Moonstone Brooch and the Tray
// of Cut Gems, each in an open box with its lid up, "1 and 4 are like same from a distance, both like a laptop").
// Each piece's triangles and draws are said as the room draws it (its meshes merged by material: `buildPiece`), and
// the pool's whole. No checks: it's for looking.
import { Box3, Mesh, Vec3, boundsOf } from './sceneApi.ts';
import type { Lab, Pictured, Tile } from './lab';
import { DECOR, DECOR_IDS, type DecorId, type SpotId } from '../../../src/data/decor';
import { homeDecor, showHomeDecor } from '../../../src/world/homeDecor';
import { portrait, stepPortraits } from '../../../src/ui/guide/portraits';
import { shot } from './decorShots';
import { goInto, SETTLE, type Findings } from './decorStand';

/** pieces a row, and each tile's side in the sheet (px) */
const PER_ROW = 8;
const TILE = 220;
/** the room's view: before the piece and a little to its right at a man's eye, a few paces off (m, degrees) */
const ROOM_FROM = new Vec3(0.35, 0.7, 1);
const ROOM_DISTANCE = 2.4;
const ROOM_FOV = 40;
/** the most frames a card's picture is waited for, the browser let go every few */
const PICTURE_FRAMES = 1500;
const LET_GO_EVERY = 8;

/** `image` (a canvas or a frame's tile) drawn into a tile `TILE` square named `view`. */
function smallTile(source: CanvasImageSource, width: number, height: number, view: string): Tile {
  const canvas = document.createElement('canvas');
  canvas.width = TILE;
  canvas.height = TILE;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#16120f';
  context.fillRect(0, 0, TILE, TILE);
  const scale = Math.min(TILE / width, TILE / height);
  context.drawImage(source, (TILE - width * scale) / 2, (TILE - height * scale) / 2, width * scale, height * scale);
  return { view, png: canvas.toDataURL('image/png'), width: TILE, height: TILE };
}

/** A frame's tile made small. */
async function shrunk(tile: Tile): Promise<Tile> {
  const image = new Image();
  image.src = tile.png;
  await image.decode();
  return smallTile(image, tile.width, tile.height, tile.view);
}

/** Curio `id`'s card picture, made by the portraits stepped frame by frame (null where none came). */
async function cardPicture(lab: Lab, id: DecorId): Promise<HTMLCanvasElement | null> {
  let picture: HTMLCanvasElement | null | undefined;
  void portrait(`curio:${id}`).then((made) => { picture = made; });
  for (let frame = 0; frame < PICTURE_FRAMES && picture === undefined; frame++) {
    stepPortraits(false);
    await lab.step(1);
    if (frame % LET_GO_EVERY === 0) await window.__labClock.realFrame();
  }
  return picture ?? null;
}

/** Curio `id` stood alone on a spot of the house and pictured from the room; its triangles and draws counted. */
function roomShot(lab: Lab, id: DecorId): { tile: Tile; triangles: number; draws: number } {
  const spot: SpotId = DECOR[id].grand ? 'table-centre' : 'mantel-3';
  showHomeDecor(new Map([[spot, id]]));
  const shown = homeDecor().find((piece) => piece.id === id)!;
  shown.piece.updateMatrixWorld(true);
  let triangles = 0;
  let draws = 0;
  shown.piece.traverse((part) => {
    if (!(part instanceof Mesh) || !part.visible) return;
    const index = part.geometry.index;
    triangles += (index ? index.count : part.geometry.attributes.position.count) / 3;
    draws++;
  });
  const box = boundsOf(shown.piece, new Box3(), true);
  const at = box.getCenter(new Vec3());
  const from = ROOM_FROM.clone().applyAxisAngle(new Vec3(0, 1, 0), shown.piece.rotation.y);
  const pictured = shot(lab, id, [], { room: { at, from, distance: ROOM_DISTANCE, fov: ROOM_FOV } });
  return { tile: pictured.tiles[0], triangles, draws };
}

/** Every curio's card over its look from the room, `PER_ROW` a row, and each one's triangles and draws said. */
export async function lineupSheet(lab: Lab, f: Findings, pool: readonly DecorId[] = DECOR_IDS): Promise<void> {
  await goInto(lab, 'home');
  await lab.step(SETTLE);
  const counts: string[] = [];
  let triangles = 0;
  let draws = 0;
  for (let first = 0; first < pool.length; first += PER_ROW) {
    const ids = pool.slice(first, first + PER_ROW);
    const cards: Tile[] = [];
    const room: Tile[] = [];
    for (const id of ids) {
      const picture = await cardPicture(lab, id);
      if (picture) cards.push(smallTile(picture, picture.width, picture.height, DECOR[id].name));
      else f.problems.push(`${DECOR[id].name}: no card picture came`);
      const seen = roomShot(lab, id);
      room.push(await shrunk({ ...seen.tile, view: DECOR[id].name }));
      counts.push(`${id} ${Math.round(seen.triangles)} triangles in ${seen.draws} draws`);
      triangles += seen.triangles;
      draws += seen.draws;
    }
    const rows = `${first + 1} to ${first + ids.length}`;
    const cardRow: Pictured = { label: `lineup-cards-${first / PER_ROW + 1}`, tiles: cards, notes: [`cards ${rows}`] };
    const roomRow: Pictured = { label: `lineup-room-${first / PER_ROW + 1}`, tiles: room,
      notes: [`from the room ${rows}`] };
    f.moments.push(cardRow, roomRow);
  }
  showHomeDecor(new Map());
  f.lines.push(`${pool.length} curios lined up, ${Math.round(triangles)} triangles in ${draws} draws in all`);
  f.lines.push(...counts);
}
