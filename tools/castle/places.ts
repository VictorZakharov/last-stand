// The castle's places as the studio puts them up (`--keep`, `--high`, `--cellars`; the ward unless said): the game's room
// each is, its builder, the views it's pictured from, and what its checks need to know of it.
import { beforeArch } from '../../src/data/castleStairs';
import { HIGH_PLAN } from '../../src/data/castleHigh';
import type { FloorPlan } from '../../src/data/castlePlans';
import { KEEP_PLAN } from '../../src/data/castleRooms';
import type { RoomId } from '../../src/data/houses';
import type { Node } from '../../src/engine/api/index.ts';
import { buildHigh } from '../../src/world/castle/highRooms';
import { buildKeep } from '../../src/world/castle/keepRoom';
import { buildCastle } from '../../src/world/castle/room';
import type { Room } from '../../src/world/rooms';
import { HIGH_VIEWS } from './highViews';
import { KEEP_VIEWS, VIEWS, type View } from './views';

export type PlaceId = 'high' | 'keep' | 'ward';

export interface CastlePlace {
  room: RoomId;
  build(group: Node): Generator<void | PromiseLike<unknown>, Room, undefined>;
  views: Readonly<Record<string, View>>;
  /** its rooms, where it's indoors */
  plan?: FloorPlan;
  /** where its stairs bring him out, where it's come to by them alone */
  ways?: readonly (readonly [number, number])[];
  /** a spot of open floor, where the walk's canary is stood (x, z) */
  bare: readonly [number, number];
  /** the view that shows a room through a doorway, for the culls' canary (the ward's is its own) */
  through?: string;
  /** the view of somebody's face, for the canary of what's drawn from fewer triangles */
  face: string;
}

/** where a stair brings him out, before its arch (m) */
const OUT = 1.1;

export const PLACES: Readonly<Record<PlaceId, CastlePlace>> = {
  // sorted
  high: {
    room: 'castleHigh', build: buildHigh, views: HIGH_VIEWS, plan: HIGH_PLAN,
    ways: (['southwest', 'northwest', 'northeast'] as const).map((corner) => beforeArch(corner, OUT)),
    bare: [10.4, 4.6], through: 'starlibrary', face: 'guard-face',
  },
  keep: {
    room: 'castleKeep', build: buildKeep, views: KEEP_VIEWS, plan: KEEP_PLAN, bare: [0, 7.5], through: 'hall',
    face: 'chronicler-face',
  },
  ward: { room: 'castle', build: buildCastle, views: VIEWS, bare: [2, 9], face: 'smith-face' },
};
