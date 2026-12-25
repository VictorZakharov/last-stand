// The page attaches the worker's pieces to the living room and runs their sound and motion.
import { type Mesh, type Node } from '../../../engine/api/index.ts';
import { CATALOGUE, designs, type Design } from '../../data/joinery';
import type { Build } from '../../../world/rooms';
import * as kit from './joineryBuilt';
import type { Animate } from './joineryBuilt';
import { placeLife } from '../../../net/placeLife';
import { fountainWater } from '../furnitureWater';
export type { Animate } from './joineryBuilt';
import { pavilionSound } from '../pavilionSound';
import { takeBuilt } from '../furnitureWorker';
import { cabinet, movable } from '../furnitureKit';
import { chairSeat } from '../../../world/seats';

export function showroomPiece(id: Design): Node {
  const root = kit.showroomPiece(id);
  if (id === 'fountain') fountainWater(root);
  return root;
}

export function builtPiece(id: Design) {
  const made = kit.builtPiece(id);
  if (id === 'fountain') fountainWater(made.contents);
  return made;
}

/** each placed piece's clock put back to its start, by the piece's node */
const restarts = new WeakMap<Node, () => void>();

/** `owner`'s animation started again from its first age: a harness reads a bird's moves over a stretch of its cycle,
 *  and a piece's clock runs on from state to state (tools/lab/page/furniture/uiFurnitureRooms.ts: read from 7.8 s on, after
 *  another state's film, the owl neither stretched nor called). */
export function restartAnimation(owner: Node): void {
  restarts.get(owner)?.();
}

/** each placed piece's animation now, by its node: a piece let go and built again (furniture/world/furniture.ts
 *  `packFurniture`) swaps its animation in, its updater and its birds' songs registered once */
const animations = new WeakMap<Node, { animate: Animate }>();

/** The updater of a placed piece's animation and its birds' songs: the room's, never a shop portrait's, registered
 *  on its first placement alone. */
function animateIn(b: Build, owner: Node, id: Design, animate: Animate): void {
  const now = animations.get(owner);
  if (now) {
    now.animate = animate;
    return;
  }
  const current = { animate };
  animations.set(owner, current);
  const hear = id === 'aviary' || id === 'macaw' || id === 'blueTit' || id === 'barnOwl'
    ? pavilionSound(owner, id) : undefined;
  // (by the Homestead's own time, so a visitor sees the owl stretch and hears the dove as its owner does: net/placeLife.ts;
  // by its own once a harness has started it again)
  let age = 0, own = false;
  restarts.set(owner, () => { age = 0; own = true; });
  b.updaters.push(dt => {
    if (!owner.visible) { hear?.(age, 0); return; }
    const by = own ? dt : placeLife.lived;
    age = own ? age + dt : placeLife.time;
    current.animate(age);
    hear?.(age, by);
  });
}

// Build the static parts once on first placement (also for a guest seeing a saved layout): built by the
// furniture's worker where it has (furniture/world/furnitureWorker.ts), else here.
function unpack(root: Node, id: Design, b: Build): Mesh | undefined {
  const built = takeBuilt(id) ?? builtPiece(id);
  let seat: Mesh | undefined;
  built.contents.traverse((part) => { if (part.userData.joinerySeat) seat = part as Mesh; });
  for (const child of [...built.contents.children]) root.add(child);
  if (built.animate) animateIn(b, root, id, built.animate);
  return seat;
}

// Tops measured at the crown of each cushion. Stop short of the arms,
// pillows and the raised end of the chaise.
const cushions: Partial<Record<Design, { height: number; left: number; right: number }>> = {
  sofa: { height: .543, left: -.37, right: .37 },
  bench: { height: .598, left: -.32, right: .32 },
  chaise: { height: .565, left: -.17, right: .54 },
  coral: { height: .499, left: -.41, right: .41 },
  footstool: { height: .387, left: 0, right: 0 },
};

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
        const cushion = cushions[id];
        if (cushion) {
          const seat = chairSeat(b.obstacles[first], 0, .08, .02, [], [{ root }]);
          seat.cushion = cushion;
          seat.circles = b.obstacles.slice(first);
          seat.feet = id === 'footstool' ? .48 : .43;
          if (id === 'footstool') seat.faces = undefined;
          b.seats.push(seat);
        }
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
      // (a piece built again after it was let go: its seat's mesh the new one alone)
      if (seat) seats.splice(0, seats.length, seat);
    });
    yield;
  }
}
