// Odo's commissions. The portrait and the delivered piece use the same maker, facing +z.
import { LitMaterial, Mesh, Node } from '../engine/api/index.ts';
import { CATALOGUE, designs, type Design } from '../data/joinery';
import { keepApart, mergeRoom, type Build } from './rooms';
import { cabinet, movable } from './furniture';
import { chairSeat } from './seats';
import { bouquet, notes, orrery, paint, soft } from './joineryKit';
import { atlas, beacon, consoleTable, lodge, trestle } from './joineryOriginals';
import { bench, footstool, sofa, wing } from './joinerySalon';
import { apothecary, bureau, clock, globe, harp, telescope } from './joineryStudy';
import { aviary, citrus, fern, mirror, screen, vanity } from './joineryGarden';
import { cart, cellar, fountain, hutch, mosaic, music } from './joineryHearth';

const makers = {
  trestle, wing, atlas, lodge, beacon, marble: consoleTable, sofa, footstool, bench, clock, apothecary, bureau,
  globe, telescope, harp, citrus, fern, aviary, screen, mirror, vanity, cart, cellar, hutch, fountain, music, mosaic,
};

function make(root: Node, id: Design) {
  const base = new Node();
  root.add(base);
  base.userData.mergeWithin = true;
  makers[id](base, paint());
  if (id === 'wing') return soft(root, paint().velvet, 0, .473, .046, .626, .137, .684, .065);
}

/** A fresh build, since the portrait discards its geometry. */
export function showroomPiece(id: Design): Node {
  const root = new Node();
  make(root, id);
  mergeRoom(root);
  root.rotation.y = -.12;
  root.rotation.x = CATALOGUE[id].top || id === 'footstool' || id === 'fountain' ? .45 : .19;
  // On the dark card a little bounced light keeps the carved feet and grain readable.
  const copies = new Map<LitMaterial, LitMaterial>();
  root.traverse(part => {
    if (!(part instanceof Mesh) || !(part.material instanceof LitMaterial)) return;
    const m = part.material;
    if (m.metalness > .5 || m === paint().jewel) return;
    let copy = copies.get(m);
    if (!copy) {
      copy = m.clone();
      const bounce = m.normalMap ? .034 : m.map && m.color.getHex() === 0xffffff ? .022 : .14;
      copy.emissive.copy(m.color).multiplyScalar(bounce);
      copies.set(m, copy);
    }
    part.material = copy;
  });
  return root;
}

// Build the static parts once on first placement (also for a guest seeing a saved layout).
// Merge before attaching to the movable root. Each tabletop needs its own visibility switch.
function unpack(root: Node, id: Design) {
  const contents = new Node();
  make(contents, id);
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
  for (const child of [...contents.children]) root.add(child);
}

export function* furnishOrders(b: Build): Generator<void> {
  for (const id of designs) {
    movable(b, 'home', id, root => {
      // The chair's compressible seat has to be registered when the room is built.
      if (id === 'wing') {
        const cushion = make(root, id)!;
        const circle = { x: 0, z: 0, r: .4, h: 1.42 };
        b.obstacles.push(circle);
        b.seats.push(chairSeat(circle, 0, .54, .18, [cushion], [{ root }]));
      } else cabinet(b, id);
      root.visible = false;
      root.userData.stored = true;
    }, id === 'wing' ? undefined : root => unpack(root, id));
    yield;
  }
}
