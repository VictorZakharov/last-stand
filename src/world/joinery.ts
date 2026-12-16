// Odo's commissions. The portrait and the delivered piece use the same maker, facing +z.
import { LitMaterial, Mesh, Node } from '../engine/api/index.ts';
import { CATALOGUE, designs, type Design } from '../data/joinery';
import { keepApart, mergeRoom, type Build } from './rooms';
import { pavilionSound } from './pavilionSound';
import { cabinet, movable } from './furniture';
import { chairSeat } from './seats';
import { bouquet, notes, orrery, paint, soft } from './joineryKit';
import { atlas, beacon, consoleTable, lodge, trestle } from './joineryOriginals';
import { bench, footstool, sofa, wing } from './joinerySalon';
import { apothecary, bureau, clock, globe, harp, telescope } from './joineryStudy';
import { aviary, citrus, fern, mirror, screen, vanity } from './joineryGarden';
import { birdHouses } from './joineryBirdHouses';
import { cart, cellar, fountain, hutch, mosaic, music } from './joineryHearth';
import { armour, rack, reliquary } from './joineryHall';
import { chart, loom, orrery as celestial, ship, spinet, wheel } from './joineryWorkshop';
import { chaise, kettle, lantern, oven, pantry, rose } from './joineryCourt';
import { guildPieces } from './joineryGuild';
import { loftPieces } from './joineryLoft';

const makers = {
  ...loftPieces, ...guildPieces, ...birdHouses,
  trestle, wing, atlas, lodge, beacon, marble: consoleTable, sofa, footstool, bench, clock, apothecary, bureau,
  tideGlobe: globe, telescope, harp, citrus, fern, aviary, screen, mirror, vanity, cart, cellar, hutch, fountain, music, mosaic,
  rack, weaponCase: reliquary, armour, spinet, loom, wheel, voyager: ship, chart, orrery: celestial, kettle, oven, pantry, rose, lantern, chaise,
};

function make(root: Node, id: Design, live?: { b: Build; owner: Node }) {
  const base = new Node();
  root.add(base);
  base.userData.mergeWithin = true;
  const animate = makers[id](base, paint(), !!live);
  if (live && animate) {
    // The updater belongs to the room, never a disposable shop portrait. Register only on first placement.
    const owner = live.owner;
    const hear = id === 'aviary' || id === 'macaw' || id === 'blueTit' || id === 'barnOwl'
      ? pavilionSound(owner, id) : undefined;
    let age = 0;
    live.b.updaters.push(dt => {
      if (!owner.visible) { hear?.(age, 0); return; }
      age += dt;
      animate(age);
      hear?.(age, dt);
    });
  }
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
  // Keep the front rail horizontal. Only lift flat items towards the viewer.
  root.rotation.x = CATALOGUE[id].rug ? Math.PI / 2 - .12 : CATALOGUE[id].top || id === 'footstool'
    || id === 'fountain' || id.endsWith('Bed') ? .34 : .065;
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
  return root;
}

// Build the static parts once on first placement (also for a guest seeing a saved layout).
// Merge before attaching to the movable root. Each tabletop needs its own visibility switch.
function unpack(root: Node, id: Design, b: Build) {
  const contents = new Node();
  const seat = make(contents, id, { b, owner: root });
  if (seat) keepApart(seat);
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
  return seat;
}

export function* furnishOrders(b: Build): Generator<void> {
  for (const id of designs) {
    const seats: Node[] = [];
    movable(b, 'home', id, root => {
      // Register the seat now. Its ray target arrives with the rest of the chair on first placement.
      if (id === 'wing' || id === 'lancet' || id === 'hart' || id === 'thorn') {
        const circle = { x: 0, z: 0, r: CATALOGUE[id].d / 2, h: 1.55 };
        b.obstacles.push(circle);
        b.seats.push(chairSeat(circle, 0, .033, -.026, seats, [{ root }]));
      } else {
        const first = b.obstacles.length;
        if (!CATALOGUE[id].rug) cabinet(b, id);
        if (id === 'spinet') {
          const seat = chairSeat({ x: 0, z: 0, r: .12, h: .47 }, Math.PI, 0, .155, [], [{ root }]);
          seat.piano = true;
          seat.circles = b.obstacles.slice(first);
          seat.near = .215;
          b.seats.push(seat);
        }
      }
      root.visible = false;
      root.userData.stored = true;
    }, root => {
      const seat = unpack(root, id, b);
      if (seat) seats.push(seat);
    });
    yield;
  }
}
