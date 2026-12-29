// What the minimap is titled in each room of the keep: its rooms as its folk call them.
import type { KeepRoomId } from '../../../data/castleRooms';
import type { HighRoomId } from '../../../data/castleHigh';
import type { CellarRoomId } from '../../../data/castleCellars';

export const KEEP_ROOM_NAMES: Readonly<Record<KeepRoomId, string>> = {
  // sorted
  armoury: 'The Armoury',
  bakery: 'The Bakery',
  beds: "The Riders' Beds",
  castellan: "The Castellan's Room",
  chapel: 'The Chapel',
  council: 'The Council Room',
  guardRoom: 'The Guard Room',
  guests: 'The Guest Room',
  hall: 'The Great Hall',
  kitchen: 'The Kitchen',
  linenPassage: 'The Linen Passage',
  muniments: 'The Records Room',
  pages: "The Pages' Room",
  pantry: 'The Pantry',
  riders: "The Riders' Room",
  treasury: 'The Treasury',
};
/** the hall's upper floor, which goes round it */
export const GALLERIES = 'The Galleries';

export const HIGH_ROOM_NAMES: Readonly<Record<HighRoomId, string>> = {
  // sorted
  bath: 'The Bath',
  chamber: "The Marshal's Chamber",
  herGuard: "The Marshal's Guard",
  library: "The Marshal's Library",
  maids: "The Maids' Room",
  solar: 'The Solar',
  star: 'The Star Room',
  wardrobe: 'The Wardrobe',
  watch: 'The Watch Room',
};

export const CELLAR_ROOM_NAMES: Readonly<Record<CellarRoomId, string>> = {
  // sorted
  ale: 'The Ale Cellar',
  cellMiddle: 'The Middle Cell',
  cellNorth: 'The North Cell',
  cellSouth: 'The South Cell',
  gaol: 'The Cells',
  gaoler: "The Gaoler's Room",
  grain: 'The Grain Store',
  larder: 'The Larder',
  siege: 'The Siege Store',
  vault: 'The Great Vault',
  well: 'The Well Room',
};
