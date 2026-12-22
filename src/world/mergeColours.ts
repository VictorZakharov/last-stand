// Still meshes of one look but their colour merged as one, their colours in their vertices (the Homestead's furniture
// as one, `furnitureAsOne.ts`): each piece paints its materials a copy of its own, a stain or a fabric's, 97 of the
// home's 142 colours apart, and merged by material across the pieces 75 meshes were laid into 28
// (434 draws to 409 with them). Only a lit material with no name is merged so: a named one may be found by its name
// and changed (the Homestead's finishes recolour 'Home fabric' and 'Home plaid' in place), an unlit one faded on its
// own (laid into a room's merge, the Trials' cavern's glints, each set its own copy coming and going, were one).
import { Attribute, type Geometry, type Material, type Mesh } from '../engine/api/index.ts';
import { lookOf } from '../entities/models/stillAsOne';

/** A material's colour as the engine reads it. */
interface Coloured {
  color: { r: number; g: number; b: number; setRGB(r: number, g: number, b: number): unknown };
}

/** Whether `mesh` may have its colour laid into its vertices: its material colours it whole (no colours of its own in
 *  its vertices, not a look's) and keeps its colour as it's built. */
export function coloursInVertices(mesh: Mesh): boolean {
  const material = mesh.material as Material & Partial<Coloured>;
  if (Array.isArray(mesh.material) || !material.color || material.vertexColors) return false;
  if (mesh.geometry.attributes.color || material.name) return false;
  return (material as { isLitMaterial?: boolean }).isLitMaterial === true;
}

/** each material's look as last read: read once a merge (`looksRead` clears it), as a material may change between */
let looks = new Map<Material, string>();

/** The looks read so far forgotten: a merge reads each material afresh. */
export function looksRead(): void {
  looks = new Map();
}

/** What `material` draws as but its colour (and the hooks each copy has of its own). */
export function lookButColour(material: Material): string {
  let look = looks.get(material);
  if (look === undefined) {
    look = lookOf(material).split('|')
      .filter((word) => !word.startsWith('tint=') && !word.startsWith('disposeHooks='))
      .join('|');
    looks.set(material, look);
  }
  return look;
}

/** `mesh`'s colour as the engine reads it, as a key's word. */
export function colourOf(mesh: Mesh): string {
  const { r, g, b } = (mesh.material as unknown as Coloured).color;
  return `${r},${g},${b}`;
}

/** Whether `meshes` (of one look but their colour) are of more than one colour. */
export function coloursDiffer(meshes: readonly Mesh[]): boolean {
  const first = colourOf(meshes[0]);
  return meshes.some((mesh) => colourOf(mesh) !== first);
}

/** `geometry` (a placed copy of `mesh`'s) given `mesh`'s colour at every vertex. */
export function colouredBy(geometry: Geometry, mesh: Mesh): Geometry {
  const { r, g, b } = (mesh.material as unknown as Coloured).color;
  const count = geometry.attributes.position.count;
  const colours = new Float32Array(count * 3);
  for (let at = 0; at < count; at++) {
    colours[at * 3] = r;
    colours[at * 3 + 1] = g;
    colours[at * 3 + 2] = b;
  }
  geometry.setAttribute('color', new Attribute(colours, 3));
  return geometry;
}

/** A copy of `material` that takes its colour from its vertices. */
export function byVertexColour(material: Material): Material {
  const copy = material.clone();
  (copy as unknown as Coloured).color.setRGB(1, 1, 1);
  copy.vertexColors = true;
  return copy;
}
