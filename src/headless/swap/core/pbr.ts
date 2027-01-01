// The procedural maps, for the fight with nothing drawn: every recipe makes one blank pixel. A room's battleground
// asks for its floors' and props' maps as the game builds it, and made whole they were the most a room's build
// allocated (the forest's floor alone some 30 MB); nothing on the server reads a pixel of them.
import type * as Real from '../../../core/pbr';

export type { PBRData, RecipeArgs, RecipeName } from '../../../core/pbr';

/** one pixel of each map, made afresh for each ask (a canvas is painted with it, and may keep it) */
const blank = (): Real.PBRData => ({
  size: 1,
  albedo: new Uint8ClampedArray(4),
  normal: new Uint8ClampedArray(4),
  rough: new Uint8ClampedArray(4),
});

const NAMES = [
  'cobblestone', 'ashlar', 'flagstone', 'marble', 'slate', 'rock', 'granite', 'limestone', 'moss', 'grunge', 'wood',
  'boards', 'hammered', 'burlap', 'forestFloor', 'soil', 'bark', 'leather', 'oiled', 'skin', 'wool', 'felt', 'mail',
  'cloth', 'steel', 'fur', 'bowWood', 'turnery', 'driedHide', 'shale', 'herringbone', 'lavaCrust', 'charcoal',
  'rootWood', 'needles', 'moonWing', 'floorboards', 'limewash', 'carving', 'castleStone',
] as const satisfies readonly Real.RecipeName[];
/** no recipe left out: one missing here is no function to the first room that builds what wears it */
const ALL: Exclude<Real.RecipeName, typeof NAMES[number]> extends never ? true : never = true;

export const RECIPES = Object.fromEntries((ALL ? NAMES : []).map((name) => [name, blank])) as unknown as typeof Real.RECIPES;
export const recipeKey: typeof Real.recipeKey = (name, args) => `${name}(${args.join(',')})`;
export const photosFor: typeof Real.photosFor = async () => undefined;
/** nothing made ahead: the server has no loading workers */
export const PRELOAD: typeof Real.PRELOAD = [];

/** a cell pattern that is the same everywhere (the cracks' texture, drawn alone) */
export const makeVoronoi: typeof Real.makeVoronoi = () => {
  const cell = { f1: 0, f2: 1, id: 0, cx: 0, cy: 0 };
  return () => cell;
};
