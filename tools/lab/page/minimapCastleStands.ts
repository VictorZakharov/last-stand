// `lab minimap`'s stands in Highwarden (`minimapPictures.ts`): each of its four places and each floor of them, by day
// and by night in the ward, every spot read from the castle's own data.
import type { Lab } from './lab';
import { G } from '../../../src/state';
import type { RoomId } from '../../../src/data/houses';
import { INSIDE, UPPER } from '../../../src/data/castleKeep';
import { ARRIVE } from '../../../src/data/castle';
import { byFountain } from '../../../src/data/castleGarden';
import { byWall, COURT, KEEP, KEEP_ROOF, WALLS } from '../../../src/data/castlePlan';
import { heldHour, holdHour } from '../../../src/game/clock';
import { standAt as standInRoom } from './decorStand';
import { standAt } from './draws';
import { goInto, outOfRooms } from './roomsEntered';

/** what the maps' painting has done, where the tree has them (an older one has no maps of the castle) */
type PlaceMinimap = typeof import('../../../src/ui/placeMinimap');
const maps = import.meta.glob<PlaceMinimap>('../../../src/ui/placeMinimap.ts', { eager: true });
const shown = Object.values(maps)[0];

/** A stand about the castle: its name, the place, where in it (m), how high its floor is, which of the map's floors
 *  that is, and what the minimap is titled there. */
export interface CastleStand {
  name: string;
  room: RoomId;
  x: number;
  z: number;
  facing: number;
  floor: number;
  hour: number;
  nth: number;
  title: string;
  /** the whole screen pictured there too */
  whole?: true;
}

/** on the garden's south way, between its beds */
const IN_GARDEN = byFountain(0, 8);

const NOON = 12;
const MIDNIGHT = 0;

/** Every stand about the castle, in the order he comes to them. */
export function castleStands(): CastleStand[] {
  const ward = { room: 'castle', hour: NOON } as const;
  const walk = byWall(8, 6);
  const towards = Math.PI;
  return [
    {
      name: 'Highwarden, its ward by the arch', ...ward,
      ...ARRIVE, floor: 0, nth: 0, title: 'Highwarden', whole: true,
    },
    {
      name: 'Highwarden, its ward at midnight', ...ward, hour: MIDNIGHT,
      ...ARRIVE, floor: 0, nth: 0, title: 'Highwarden',
    },
    {
      name: 'Highwarden, the court before the keep', ...ward,
      x: 3, z: -5, facing: towards, floor: COURT, nth: 0, title: 'Highwarden',
    },
    {
      name: 'Highwarden, the garden', ...ward,
      x: IN_GARDEN[0], z: IN_GARDEN[1], facing: towards, floor: 0, nth: 0, title: "The Marshal's Garden",
    },
    {
      name: "Highwarden, the walls' walk", ...ward,
      x: walk.x, z: walk.z, facing: 0, floor: WALLS.walk, nth: 1, title: 'The Castle Walls',
    },
    {
      name: "Highwarden, the keep's roof", ...ward,
      x: KEEP.x + 2, z: KEEP.z + 12, facing: towards, floor: KEEP_ROOF, nth: 2, title: "The Keep's Roof",
    },
    {
      name: "Highwarden, the keep's hall", room: 'castleKeep', hour: NOON,
      x: 0, z: INSIDE.z - 1.5, facing: towards, floor: 0, nth: 0, title: 'The Great Hall', whole: true,
    },
    {
      name: "Highwarden, the keep's galleries", room: 'castleKeep', hour: NOON,
      x: -4.9, z: 0, facing: towards, floor: UPPER.top, nth: 1, title: 'The Galleries',
    },
    {
      name: 'Highwarden, the upper rooms', room: 'castleHigh', hour: NOON,
      x: 0, z: 0, facing: towards, floor: 0, nth: 0, title: "The Marshal's Library",
    },
    {
      name: 'Highwarden, the cellars', room: 'castleCellars', hour: NOON,
      x: 0, z: 6, facing: towards, floor: 0, nth: 0, title: 'The Great Vault',
    },
  ];
}

/** the browser's time a place's floors are given to be painted, and their pictures from above taken and painted in
 *  (ms: a worker reads them back, in the browser's own time, and a busy PC takes seconds over it) */
const PAINTED_MOST = 60_000;
/** Stepped till the place's map is painted whole, the browser let go each frame (the picture from above is read
 *  back in a worker): the frames and the browser's time that took. */
export async function paintedWhole(lab: Lab): Promise<{ frames: number; ms: number }> {
  const { realNow, realFrame } = window.__labClock;
  const from = realNow();
  const map = shown?.placeMapHere();
  let frames = 0;
  while (map && !shown.placeMapWhole(map)) {
    if (realNow() - from > PAINTED_MOST) throw new Error("lab: minimap: the place's map was never painted whole");
    await lab.step(1);
    await realFrame();
    frames++;
  }
  return { frames, ms: realNow() - from };
}

/** the hour the castle was last gone into at, and what held it before */
let hourShown = Number.NaN;
let heldBefore: number | null = null;

/** The hero stood at `stand`, seen over his shoulder. */
export async function goToCastleStand(lab: Lab, stand: CastleStand): Promise<void> {
  if (G.arena.room !== stand.room || hourShown !== stand.hour) {
    if (Number.isNaN(hourShown)) heldBefore = heldHour();
    hourShown = stand.hour;
    await standAt(lab, { biome: G.arena.biome, view: 'third', village: true, hour: stand.hour });
    await goInto(lab, stand.room);
  }
  await standInRoom(lab, stand.x, stand.z, stand.facing, 'third', stand.floor);
}

/** Out of the castle, the hour as it was before he went: left held, it was held for whatever the page checked next. */
export function leaveCastle(): void {
  outOfRooms();
  if (!Number.isNaN(hourShown)) holdHour(heldBefore);
  hourShown = Number.NaN;
}
