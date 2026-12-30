// The village's signposts (world/signposts.ts builds them): a post by the road where the ways part, its arms pointing
// down them, each naming where its way leads. From the owner, of the houses' signs: "We need street signs too, not
// just house labels". Each stands in the grass beside the road, off its paving and its curb (`lab houses` checks it),
// and an arm points at a place: a road's way on, or a house's door.
import { houseDoor, type RoomId } from './houses';
import { ENTRANCES, YARD, yardToWorld, type Spot } from './village';
import { tourRidge } from './tourRidge';
import { grown } from './villageGrown';

/** An arm of a signpost: the name it bears and the place it points at (x, z). */
export interface SignArm { name: string; to: Spot }
/** A signpost: where its post stands (x, z) and its arms, the top one first. */
export interface Signpost { at: Spot; arms: readonly SignArm[] }

/** An arm pointing at house `id`'s door, named `name` (a word for it: the sign over its door has its whole name). */
const toHouse = (id: RoomId, name: string): SignArm => {
  const door = houseDoor(id);
  return { name, to: [door.x, door.z] };
};

/** the ways out and the places a road leads to, as an arm names them */
const CRYPT: SignArm = { name: 'Crypt', to: tourRidge ? ENTRANCES.crypt.gap : grown([24.7, -14.1]) };
const THORNWOOD: SignArm = { name: 'Thornwood', to: tourRidge ? ENTRANCES.forest.gap : grown([-24.4, 13.3]) };
const YARD_GATE: SignArm = { name: 'Yard', to: yardToWorld(YARD.gateAt, -YARD.halfZ) };

// Two posts, one each side of the square where its roads leave it, each arm a word (#752, from play: "Mainly length,
// it just looks ugly this long. You might bang your head on it while walking on the path", "signs just seemed very
// cluttered, too many": four posts stood in a stretch of 25 m, two of them repeating the Crypt, the tavern and the
// square, one by the terrace's stair pointing at the hall it stands under; an arm named "House of Records" reached
// 2.4 m out over the path, the longest now "Thornwood", 1.6 m).
export const SIGNPOSTS: readonly Signpost[] = [
  // (east of the square, between the Crypt's road and the yard's, where both leave it)
  { at: grown([8.0, 2.3]), arms: [CRYPT, YARD_GATE, toHouse('tavern', 'Tavern')] },
  // (west of the square, beside the Thornwood's road as it leaves: the player's house up the path behind, named as its
  // door is, the library south-west; from Victor's review of #1076, its arm read Records once the house
  // was his: "Forgot to update street sign")
  { at: grown([-8.3, 4.5]), arms: [THORNWOOD, toHouse('records', 'Homestead'), toHouse('library', 'Library')] },
];
