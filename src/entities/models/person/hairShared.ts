// A grown hero's hair as he may wear it, made once for every hero in the same head and hair colour. Made for each man of a
// party, ten rangers alike were 90 MB of the finest hair each on the GPU, and the page stood still 40 to 370 ms as each
// came near enough for his (his hair cut again for a hat, laid flat again for a hood).
import { Attribute, Color, Geometry, Node, SRGBColorSpace, type Mat4, type Mesh } from '../../../engine/api/index.ts';
import type { Worn } from '../head';
import type { PartMesh } from './growing';
import { flattened, type Skull } from './underWorn.ts';

export type Rgb = readonly [number, number, number];
/** a hair's geometry by what he wears on his head */
type HairWorn = Record<Worn, Geometry>;
/** one hair of a man's: what draws it and casts its shadow, and whether it's his scalp's (a hat holds it) */
export interface Hair { meshes: Mesh[]; shape: PartMesh; scalp: boolean; colour: string; worn: HairWorn }

/** over this height a hat holds his hair (m, his head's joint's frame): under it, it shows at his temples and nape */
const UNDER_HAT = 0.135;
/** each hair as it was grown, and in the other colours it's worn in now with how many wear it so (let go with the last) */
const grown = new WeakMap<PartMesh, HairWorn>();
const dyed = new WeakMap<PartMesh, Map<string, { worn: HairWorn; users: number }>>();

/** `whole` with `changed` in its place, everything else of it shared. */
function like(whole: Geometry, changed: Record<string, Attribute>): Geometry {
  const geometry = new Geometry();
  Object.assign(geometry.attributes, whole.attributes, changed);
  geometry.setIndex(whole.index);
  geometry.userData.shared = true;
  return geometry;
}

/** Whether `shape` was cut for all he may wear already. */
export const hairCut = (shape: PartMesh): boolean => grown.has(shape);

/** `shape` drawn by `meshes`, in the colour it was grown in; a scalp's by his `skull` and where it's set on him (`place`). */
export function hairOf(real: typeof import('./realHead'), shape: PartMesh, meshes: Mesh[],
  scalp: { place: Mat4; skull: Skull } | null): Hair {
  let worn = grown.get(shape);
  if (!worn) {
    const bare = real.geometryOf(shape);
    worn = { bare, hat: bare, covered: bare };
    if (scalp) {
      worn.hat = real.underHat(shape, ({ y }) => y > UNDER_HAT, Object.assign(new Node(), { matrix: scalp.place }));
      worn.covered = flattened(bare, scalp.skull);
      worn.hat.userData.shared = worn.covered.userData.shared = true;
    }
    grown.set(shape, worn);
  }
  return { meshes, shape, scalp: !!scalp, colour: '', worn };
}

/** `hair` in `rgb`, each hair of it as much lighter or darker than the rest as it was, or as it was grown. */
export function dye(hair: Hair, rgb: Rgb | null): void {
  const { shape } = hair, colour = rgb?.join() ?? '';
  if (colour === hair.colour) return;
  undye(hair);
  if (!rgb) return;
  let colours = dyed.get(shape);
  let kept = colours?.get(colour);
  if (!kept) {
    const tinted = coloursIn(shape.colors, rgb);
    if (!tinted) return;
    const own = grown.get(shape)!, color = new Attribute(tinted, 4), bare = like(own.bare, { color });
    const inIt = (geometry: Geometry): Geometry => (geometry === own.bare ? bare : like(geometry, { color }));
    if (!colours) dyed.set(shape, colours = new Map());
    colours.set(colour, kept = { worn: { bare, hat: inIt(own.hat), covered: inIt(own.covered) }, users: 0 });
  }
  kept.users++;
  Object.assign(hair, { colour, worn: kept.worn });
}

/** `hair` in its own colour again, the one it had let go if nobody else wears it. (Its meshes still draw it till dressed.) */
export function undye(hair: Hair): void {
  const colours = dyed.get(hair.shape), kept = colours?.get(hair.colour);
  hair.worn = grown.get(hair.shape)!;
  if (kept && --kept.users === 0) {
    colours!.delete(hair.colour);
    for (const geometry of new Set(Object.values(kept.worn))) geometry.dispose();
  }
  hair.colour = '';
}

/** Lashes and lid lines have zero half-width. At lower detail they share a mesh with brows and beard (fewerHairs.ts).
 *  Leave them out of both the average and the dye, keeping the original geometry when they're the whole mesh. */
function coloursIn(own: Float32Array, rgb: Rgb): Float32Array | null {
  const lightOf = (at: number): number => 0.2126 * own[at] + 0.7152 * own[at + 1] + 0.0722 * own[at + 2];
  let light = 0, points = 0;
  for (let at = 0; at < own.length; at += 4) {
    if (own[at + 3] === 0) continue;
    light += lightOf(at);
    points++;
  }
  if (!points) return null;
  const to = new Color().setRGB(...rgb, SRGBColorSpace), wanted = [to.r, to.g, to.b], drawn = own.slice();
  const by = points / Math.max(1e-6, light);
  for (let at = 0; at < own.length; at += 4) {
    if (own[at + 3] === 0) continue;
    const each = by * lightOf(at);
    for (let c = 0; c < 3; c++) drawn[at + c] = wanted[c] * each;
  }
  return drawn;
}
