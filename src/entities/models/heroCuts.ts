// A worker cuts the patterns before the builder binds them to a hero. Leave every
// copy free to alter its own arrays (the tunic and sleeves are fitted after cutting).
import { RigCuts } from '../../engine/pkg/runtime/rigParts.ts';
import { Attribute, Geometry } from '../../engine/api/index.ts';

/** Only the matching model, head and detail may replay a build's patterns. */
export const heroCuts = new RigCuts<Geometry>(({ channels, index }) => {
  const geometry = new Geometry();
  for (const [name, { array, itemSize, normalized }] of Object.entries(channels)) {
    geometry.setAttribute(name, new Attribute(array.slice(), itemSize, normalized));
  }
  if (index) geometry.setIndex(new Attribute(index.slice(), 1));
  return geometry;
});
