// Where a click on the village's large map sends him (villageMapArt.ts): into the house under it, as its name there does, or to the
// spot itself; nowhere past the palisade.
import { HOUSE_OBJECTS, HOUSES } from '../data/houses';
import { COTTAGES } from '../data/village';
import type { SheetGoes } from '../world/placeMap';
import { COTTAGE, inBox, withinVillage } from '../world/villagePlan';

/** each house gone into, and the cottage it is */
const HOUSES_THERE = HOUSE_OBJECTS.flatMap((door) => {
  const cottage = !door.room && door.into ? COTTAGES[HOUSES[door.into].cottage ?? -1] : undefined;
  return cottage ? [{ door, cottage }] : [];
});

export function villageSpot(x: number, z: number): SheetGoes | null {
  const house = HOUSES_THERE.find(({ cottage: { x: midX, z: midZ, size, facing } }) =>
    inBox(x, z, midX, midZ, (COTTAGE.w / 2) * size, (COTTAGE.d / 2) * size, facing, COTTAGE.eave * size));
  if (house) return { use: house.door.id };
  return withinVillage(x, z) ? { walk: { room: null, x, z, floor: 0 } } : null;
}
