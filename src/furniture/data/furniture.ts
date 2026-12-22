// Floor pieces in the joined Homestead's coordinates. A turn is an eighth of a revolution about Y.
import { CATALOGUE, type Palette } from './joinery';
import { HOME_CASES, HOME_LOFT, HOME_SHELF, HOME_TABLE } from '../../data/decor';
import { roomAt } from '../../data/houses';
import { TABLES } from '../../chess/villagers';
import { HOME_CHEST, HOME_WORDWATCH } from '../../data/houses/home';
import { WAR_TABLE_AT } from '../../data/houses/records';

export interface Placement { x: number; z: number; turn: number; loft?: boolean; stored?: boolean; top?: number }
interface Furnishing {
  name: string; x: number; z: number; w: number; d: number;
  loft?: boolean; rug?: boolean; store?: boolean; stool?: boolean; ordered?: boolean;
}

const hall = roomAt('records');
function caseAt(index: 0 | 1) {
  const c = HOME_CASES.cases[index];
  return { name: c.name, store: true, x: -4.4, z: -c.along, w: .4, d: c.wide + .04 };
}
const war = { x: WAR_TABLE_AT.x, z: hall + WAR_TABLE_AT.z };
const desk = { x: 3.95, w: 0.7, d: 1.1 };
const stool = { x: 3.25, w: 0.5, d: 0.5, stool: true, store: true };

const { bed, chest, stand } = HOME_LOFT;
const centre = (bed.x0 + bed.x1) / 2;

export const FURNITURE = {
  ...CATALOGUE,
  bed: { name: 'Bed', store: true, x: centre, z: (bed.z0 + bed.z1) / 2, w: bed.x1 - bed.x0, d: bed.z1 - bed.z0, loft: true },
  blanket: { store: true, name: 'Blanket chest', ...chest, loft: true },
  bedside: { store: true, name: 'Bedside stand', x: stand.x, z: stand.z, w: stand.side, d: stand.side, loft: true },
  runner: { name: 'Bedside rug', x: centre - .1, z: bed.z1 + .32, w: 1.7, d: .6, loft: true, rug: true, store: true },
  press: { name: 'Clothes press', x: -1.5, z: -3.27, w: .96, d: .56, loft: true, store: true },
  wash: { name: 'Washstand', x: -.1, z: -3.31, w: .6, d: .46, loft: true, store: true },
  war: { name: 'War Table', ...war, w: 2.2, d: 1.5 },
  chess: { store: true, name: 'Chess set', x: TABLES.home.x, z: TABLES.home.z, w: 1.95, d: .88 },
  wordwatch: { store: true, name: 'Wordwatch table', ...HOME_WORDWATCH, w: 2.84, d: 2.84 },
  round: { store: true, name: 'Round table', x: HOME_TABLE.x, z: HOME_TABLE.z, w: 0.84, d: 0.84 },
  reading: { store: true, name: 'Reading desk', ...desk, z: 2.2 },
  writing: { name: 'Records desk', ...desk, z: hall, store: true },
  chest: { name: 'Stash', x: HOME_CHEST.x, z: HOME_CHEST.z, w: 1.2, d: 0.74 },
  drawers: { name: 'Chest of drawers', x: 4.34, z: -2.3, w: 0.52, d: 1.14, store: true },
  stool: { name: 'Reading stool', ...stool, z: 2.2 },
  clerk: { name: 'Records stool', ...stool, z: hall },
  blue: { name: 'Hearth rug', x: 0.8, z: 0.4, w: 3, d: 2.2, rug: true, store: true },
  red: { name: 'War Table rug', ...war, w: 3.2, d: 2.2, rug: true, store: true },
  doorCase: caseAt(0),
  trophyCase: caseAt(1),
  openShelf: { name: 'Open shelf', store: true, x: -4.4, z: HOME_SHELF.z, w: .4, d: HOME_SHELF.wide + .02 },
  hallCase: { name: 'Hall bookcase', store: true, x: -4.4, z: hall + 1.9, w: .4, d: 1.54 },
  trophies: { name: 'Trophy cabinet', store: true, x: 4.27, z: hall + 2.5, w: .5, d: 1.84 },
} satisfies Record<string, Furnishing>;

export type FurnitureId = keyof typeof FURNITURE;
export type Layout = Partial<Record<FurnitureId, Placement>> & { palette?: Palette };
export const furnitureIds = Object.keys(FURNITURE) as FurnitureId[];
export const furnishing = (id: FurnitureId): Furnishing => FURNITURE[id];
export const STEP_TURN = Math.PI / 4;
