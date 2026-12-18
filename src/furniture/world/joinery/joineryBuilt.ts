// Odo's commissions. The portrait and the delivered piece use the same maker, facing +z.
import { LitMaterial, Mesh, Node } from '../../../engine/api/index.ts';
import { CATALOGUE, type Design } from '../../data/joinery';
import { keepApart, mergeRoom } from '../../../world/rooms';
import { bouquet, notes, orrery, paint, soft } from './joineryKit';
import { atlas, beacon, consoleTable, lodge, trestle } from './joineryOriginals';
import { bench, footstool, sofa, wing } from './joinerySalon';
import { apothecary, bureau, clock, globe, harp, telescope } from './joineryStudy';
import { aviary, citrus, fern, mirror, screen, vanity } from './joineryGarden';
import { birdHouses } from './joineryBirdHouses';
import { cart, cellar, fountain, hutch, mosaic, music } from './joineryHearth';
import { armour, rack, reliquary } from './joineryHall';
import { chart, loom, orrery as celestial, ship, spinet, wheel } from './joineryWorkshop';
import { chaise, kettle, oven, pantry, rose } from './joineryCourt';
import { lantern } from './joineryLantern';
import { guildPieces } from './joineryGuild';
import { loftPieces } from './joineryLoft';

const makers = {
  ...loftPieces, ...guildPieces, ...birdHouses,
  trestle, wing, atlas, lodge, beacon, marble: consoleTable, sofa, footstool, bench, clock, apothecary, bureau,
  tideGlobe: globe, telescope, harp, citrus, fern, aviary, screen, mirror, vanity, cart, cellar, hutch, fountain, music, mosaic,
  rack, weaponCase: reliquary, armour, spinet, loom, wheel, voyager: ship, chart, orrery: celestial, kettle, oven, pantry, rose, lantern, chaise,
};

/** a placed piece's animation: its moving parts posed for its age (s) */
export type Animate = (age: number) => unknown;

/** `id`'s maker under `root`: its animation, if it moves, and a chair's seat */
function make(root: Node, id: Design, live = false): { animate?: Animate; seat?: Mesh } {
  const base = new Node();
  root.add(base);
  base.userData.mergeWithin = true;
  const animate = makers[id](base, paint(), live) as Animate | undefined;
  return { animate: animate || undefined, seat: seatOf(root, id) };
}

function seatOf(root: Node, id: Design): Mesh | undefined {
  if (id === 'lancet') return soft(root, paint().oak, 0, .471, .021, .624, .067, .664, .017);
  if (id === 'hart') return soft(root, paint().oak, 0, .477, .028, .612, .066, .641, .019);
  if (id === 'thorn') return soft(root, paint().peacock, 0, .477, .037, .611, .136, .656, .058);
  if (id === 'wing') return soft(root, paint().velvet, 0, .473, .046, .626, .137, .684, .065);
}

/** A fresh build, since the portrait discards its geometry. */
export function showroomPiece(id: Design): Node {
  const root = new Node();
  make(root, id);
  mergeRoom(root);
  // On the dark card a little bounced light keeps the carved feet and grain readable.
  const copies = new Map<LitMaterial, LitMaterial>();
  root.traverse(part => {
    if (!(part instanceof Mesh) || !(part.material instanceof LitMaterial)) return;
    const m = part.material;
    if (m.transparent || m.metalness > .5 || m === paint().jewel) return;
    let copy = copies.get(m);
    if (!copy) {
      copy = m.clone();
      const bounce = m.normalMap ? .034 : m.map && m.color.getHex() === 0xffffff ? .022 : .14;
      copy.emissive.copy(m.color).multiplyScalar(bounce);
      copies.set(m, copy);
    }
    part.material = copy;
  });
  // (made for this picture alone: `disposeFurnitureModel` lets them go with its geometry)
  root.userData.ownMaterials = [...copies.values()];
  return root;
}

/** A placed piece of `id` built and merged under a node of its own (here, or in the furniture's worker:
 *  furniture/world/furnitureBuild.worker.ts), its seat marked (`userData.joinerySeat`). Merged before it's attached to the
 *  movable root; each tabletop keeps its own switch. */
export function builtPiece(id: Design): { contents: Node; animate?: Animate } {
  const contents = new Node();
  const { animate, seat } = make(contents, id, true);
  if (seat) {
    keepApart(seat);
    seat.userData.joinerySeat = true;
  }
  const y = CATALOGUE[id].top;
  if (y) for (const [index, build] of [notes, bouquet, (g: Node) => orrery(g, 1, 0)].entries()) {
    const top = new Node();
    contents.add(top);
    top.userData.tabletop = index + 1;
    top.position.y = y;
    build(top, paint());
    keepApart(top, true);
  }
  mergeRoom(contents);
  return { contents, animate };
}
