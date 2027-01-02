// `lab village --only landClicks`: the mouse from above on land that isn't level (the library's hill, the river's bed
// and banks, the two bridges: `villageLand.ts`), where the ground under the pointer is followed down to instead of met
// as a level plane (`unevenHit` in core/input.ts). From a stand on one side the left button is clicked on the bridge's
// deck, on the far bank, in the water and up and down the hill, and held and dragged over the stone bridge. Each click
// must send him where it points, within `OFF_MOST` m (an aim is the same point), and walk him there. `canary` reads
// the land as level, as it was before: a click on the hill or the deck must then be sent wrong.
import { Vec3 } from '../../../src/engine/api/index.ts';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { COTTAGES } from '../../../src/data/village';
import { GARDEN, GATE } from '../../../src/data/garden';
import { HOUSES } from '../../../src/data/houses';
import { MILL } from '../../../src/data/windmill';
import { insidePalisade } from '../../../src/world/villagePlan';
import { groundHeight, reliefNow } from '../../../src/world/ground';
import { stands, walkLength } from '../../../src/world/walkPath';
import { FOOTBRIDGE, bridgeAt, landHeight, riverLine } from '../../../src/world/villageLand';
import { ARRIVED, clickGround, dragGround, standAt, toTopView } from './villageClickWalk';
import { clearOfObjects } from './villageClickSpots';

type Ground = [number, number];

/** Two spots on the ground: where he stands and where the button is clicked. */
interface Pair { from: Ground; to: Ground }

/** What the check found, as the village's checks report it. */
interface Checked { lines: string[]; problems: string[]; caught: boolean | null }

/** how far from where a click points it may send him (m) */
const OFF_MOST = 0.25;
/** how far from the river's middle its banks are stood on (m) */
const ON_BANK = 3.2;
/** how much higher one end of a click on the hill's slope is than the other (m) */
const CLIMB = 0.6;
/** the most his way may be of the straight line */
const STRAIGHT = 1.35;

/** The spot `along` m from a bridge's middle on its line. */
function onBridge(bridge: { x: number; z: number; way: readonly [number, number] }, along: number): Ground {
  return [bridge.x + bridge.way[0] * along, bridge.z + bridge.way[1] * along];
}

/** Whether he can stand at both ends of `pair` and walk nearly straight between them, no object near the click. */
function open({ from, to }: Pair): boolean {
  const radius = G.player.radius;
  const straight = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const free = stands(...from, radius) && stands(...to, radius) && clearOfObjects(...to);
  return free && walkLength(...from, ...to, radius) <= straight * STRAIGHT;
}

/** From one bank into the water and from the water onto the other bank, at the first place along the river both are
 *  open and no bridge is near. */
function wade(): [Pair, Pair] {
  for (let k = 3; k < riverLine.length - 3; k++) {
    const [x, z] = riverLine[k];
    const nearBridge = [bridgeAt, FOOTBRIDGE].some((bridge) => Math.hypot(bridge.x - x, bridge.z - z) < 6);
    if (nearBridge) continue;
    const dx = riverLine[k + 3][0] - riverLine[k - 3][0];
    const dz = riverLine[k + 3][1] - riverLine[k - 3][1];
    const long = Math.hypot(dx, dz);
    const bank = (side: number): Ground => [x - (dz / long) * side * ON_BANK, z + (dx / long) * side * ON_BANK];
    const pairs: [Pair, Pair] = [{ from: bank(1), to: [x, z] }, { from: [x, z], to: bank(-1) }];
    if (pairs.every(open)) return pairs;
  }
  throw new Error('landClicks: no place along the river with both its banks open');
}

/** Up the library's hill, at the first way round it that is open. */
function upTheHill(): Pair {
  const { x, z, facing } = COTTAGES[HOUSES.library.cottage!];
  for (let turn = 0; turn < 48; turn++) {
    const way = facing + (turn % 2 ? 1 : -1) * Math.ceil(turn / 2) * (Math.PI / 24);
    for (let out = 7; out < 18; out += 0.5) {
      const at = (far: number): Ground => [x + Math.sin(way) * far, z + Math.cos(way) * far];
      const pair = { from: at(out + 4), to: at(out) };
      if (landHeight(...pair.to) - landHeight(...pair.from) >= CLIMB && open(pair)) return pair;
    }
  }
  throw new Error('landClicks: no open way up the hill');
}

/** Up to the windmill's door from the farm. */
function millDoor(): Pair {
  const at = (far: number): Ground => [MILL.x + Math.sin(MILL.facing) * far, MILL.z + Math.cos(MILL.facing) * far];
  return { from: at(MILL.foot + 5), to: at(MILL.foot + 1.6) };
}

/** m from the palisade a spot is held to, between two spots tried, and that one may be pushed off what stands on it */
const FENCE = 2;
const EVERY = 1;
const PUSHED = 6;

/** Spots inside the palisade a body is thrown far off: ground cut off by a limit nobody sees. */
function cutOff(): string[] {
  const shut: string[] = [];
  for (let x = -66; x <= 66; x += EVERY) {
    for (let z = -66; z <= 66; z += EVERY) {
      if (!insidePalisade(x, z, FENCE)) continue;
      const body = { x, z };
      G.arena.wall.keepIn(body, G.player.radius);
      const by = Math.hypot(body.x - x, body.z - z);
      if (by > PUSHED) shut.push(`${x},${z} (${by.toFixed(1)} m)`);
    }
  }
  return shut;
}

/** The spot as the world has it, on what is walked there. */
const ground = ([x, z]: Ground): Vec3 => new Vec3(x, groundHeight(x, z), z);

/** Every click, by name. */
function clicks(): Record<string, Pair> {
  const [into, out] = wade();
  const hill = upTheHill();
  return {
    'onto the stone bridge': { from: onBridge(bridgeAt, -4.6), to: onBridge(bridgeAt, 0) },
    'off the stone bridge': { from: onBridge(bridgeAt, 0), to: onBridge(bridgeAt, 4.6) },
    'onto the footbridge': { from: onBridge(FOOTBRIDGE, -4), to: onBridge(FOOTBRIDGE, 0) },
    'off the footbridge': { from: onBridge(FOOTBRIDGE, 0), to: onBridge(FOOTBRIDGE, 4) },
    'to the garden gate': {
      from: [GARDEN.x + GATE.x, GARDEN.z - GARDEN.halfZ - 4],
      to: [GARDEN.x + GATE.x, GARDEN.z],
    },
    'to the mill': millDoor(),
    'into the river': into,
    'out of the river': out,
    'up the hill': hill,
    'down the hill': { from: hill.to, to: hill.from },
  };
}

/** Clicks on the hill, the bridges, the river and its banks
 * send him where they point; `canary` reads the land level. */
export async function landClicks(lab: Lab, canary: boolean): Promise<Checked> {
  const lines: string[] = [];
  const problems: string[] = [];
  const relief = reliefNow();
  if (!relief?.uneven) throw new Error('landClicks: the village\'s land is level');
  await toTopView(lab);
  const shut = cutOff();
  lines.push(`${shut.length} spots inside the palisade can't be stood near`);
  if (shut.length) problems.push(`the ground is cut off at ${shut.length} spots: ${shut.slice(0, 6).join(', ')}`);
  relief.uneven = !canary;
  try {
    for (const [name, { from, to }] of Object.entries(clicks())) {
      await standAt(lab, from);
      const { left, sent, cast, how } = await clickGround(lab, ground(to));
      const off = sent ? Math.hypot(sent.x - to[0], sent.z - to[1]) : Infinity;
      lines.push(`${name}: sent ${off.toFixed(2)} m from where it points, ended ${left.toFixed(2)} m from it`);
      if (off > OFF_MOST) problems.push(`${name}: sent ${off.toFixed(2)} m from where the click points (${how})`);
      else if (left > ARRIVED) problems.push(`${name}: ended ${left.toFixed(2)} m from the click (${how})`);
      if (cast) problems.push(`${name}: cast the left button's skill`);
    }
    await standAt(lab, onBridge(bridgeAt, -4.6));
    const over: [Vec3, Vec3] = [ground(onBridge(bridgeAt, -2)), ground(onBridge(bridgeAt, 3))];
    const { fromEnd } = await dragGround(lab, over);
    lines.push(`held and dragged over the stone bridge: ended ${fromEnd.toFixed(2)} m from where it was dragged to`);
    if (fromEnd > ARRIVED) problems.push(`dragged over the stone bridge: ended ${fromEnd.toFixed(2)} m away`);
  } finally {
    relief.uneven = true;
    G.player.walkTo = null;
  }
  if (!canary) return { lines, problems, caught: null };
  return { lines, problems: [], caught: problems.length > 0 };
}
