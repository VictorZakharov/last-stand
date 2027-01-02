// Wardenhollow's cart gate. The gate leaves swing in beside the lane.
import { betaOn } from '../../core/betaFeatures';
import { VILLAGE_ARCH } from '../../data/villageGrown';
import { Node } from '../../engine/api/index.ts';
import type { PlaceKit } from '../placeKit';
import { BODY, box, drum, keepApart, writing } from '../rooms';
import { standing } from '../solids';

interface GateKit {
  scene: Node;
  M: Pick<PlaceKit['M'], 'iron' | 'freeTimber' | 'freePlanks' | 'logs'>;
  wall?: PlaceKit['wall'];
  obstacles?: PlaceKit['obstacles'];
  updaters: PlaceKit['updaters'];
  movesInShadows?: PlaceKit['movesInShadows'];
}

const jamb = 2.86, hinge = 2.65, sill = 4.22;

/** A plank leaf, braced from the bottom hinge to the upper free corner. */
function leaf(gate: Node, kit: GateKit, side: number, open: boolean) {
  const { M, wall, obstacles, scene } = kit;
  const door = new Node();
  gate.add(door);
  const width = hinge / 11, middle = -side * hinge / 2;
  for (let i = 0; i < 11; i++) {
    const h = 3.44 + 0.039 * Math.sin(i * 9.6 + side);
    box(door, width - (i === 10 ? 0 : 0.006), h, 0.12, -side * (i + 0.5) * width, 0.085, 0, M.freePlanks);
  }
  const brace = box(door, 0.16, 3.36, 0.072, middle, 0.11, 0.103, M.freeTimber);
  brace.rotation.z = side * 0.79;
  for (const y of [0.44, 3.04]) {
    box(door, hinge, 0.19, 0.09, middle, y, 0.104, M.freeTimber);
    box(door, 1.38, 0.085, 0.025, -side * 0.63, y + 0.05, -0.072, M.iron);
    drum(door, 0.067, 0.067, 0.31, 0, y - 0.06, 0, M.iron, 8);
    for (const at of [0.19, 0.68, 1.22]) {
      box(door, 0.048, 0.048, 0.045, -side * at, y + 0.07, -0.089, M.iron);
    }
  }
  // A narrow stop on one leaf covers the join when both leaves are shut.
  if (side === 1) box(door, 0.135, 3.46, 0.042, -hinge, 0.085, -0.078, M.freeTimber);
  // The village is built once. A setting change or a party join must also move
  // the door's collision circles, even after its planks have been merged.
  function place(swung: boolean) {
    door.position.set(side * hinge, 0, swung ? 0.33 : 0.12);
    door.rotation.y = swung ? side * Math.PI / 2 : 0;
    door.updateMatrix();
    door.updateMatrixWorld(true);
  }
  function pose(swung: boolean) {
    place(swung);
    wall?.add(door, false, 'beyond', 'ray', undefined, () => betaOn('castle') !== swung);
    return standing(door, scene, []);
  }
  const other = pose(!open);
  const initial = pose(open);
  keepApart(door, true);
  door.traverse(part => { part.userData.noBake = true; });
  kit.movesInShadows?.(door);
  let active = initial;
  obstacles?.push(...active);
  kit.updaters.push(() => {
    const swung = betaOn('castle');
    const next = swung === open ? initial : other;
    if (next === active) return;
    place(swung);
    if (obstacles) {
      const start = obstacles.indexOf(active[0]);
      if (start !== -1) obstacles.splice(start, active.length, ...next);
    }
    active = next;
  });
}

/** Oak posts and a weather cap at the height of the palisade. */
export function gatehouse(kit: GateKit): Node {
  const { scene, M, wall, obstacles } = kit;
  const gate = new Node();
  gate.name = 'Wardenhollow east gate';
  gate.position.set(VILLAGE_ARCH.x, 0, VILLAGE_ARCH.z);
  gate.rotation.y = VILLAGE_ARCH.facing;
  scene.add(gate);
  const open = betaOn('castle');
  for (const side of [-1, 1]) {
    const x = side * jamb;
    const post = box(gate, 0.53, 4.98, 0.58, x, -0.12, 0, M.freeTimber);
    wall?.add(post, false, 'wall', true);
    if (obstacles) standing(post, scene, obstacles, { one: true });
    for (const y of [0.22, 3.64, 4.09]) box(gate, 0.56, 0.09, 0.61, x, y, 0, M.iron);
    // Close the shoulders with pointed logs that follow the neighbouring fence.
    for (let i = 0; i < 4; i++) {
      const at = side * (3.27 + i * 0.33), h = 4.04 + (i * 7 % 5) * 0.102;
      const log = drum(gate, 0.17, 0.187, h + 0.1, at, -0.1, 0, M.logs, 8);
      drum(gate, 0, 0.17, 0.45, at, h, 0, M.freeTimber, 8);
      wall?.add(log, false, 'wall', true);
    }
    for (const y of [0.87, 3.19]) box(gate, 1.68, 0.16, 0.1, side * 3.72, y, 0.198, M.freeTimber);
    for (const face of [-1, 1]) {
      const brace = box(gate, 0.18, 1.19, 0.19, side * 2.32, 3.36, face * 0.135, M.freeTimber);
      brace.rotation.z = side * Math.PI / 4;
    }
    leaf(gate, kit, side, open);
  }
  box(gate, 6.63, 0.55, 0.54, 0, sill, 0, M.freeTimber);
  for (const face of [-1, 1]) {
    const cap = box(gate, 6.94, 0.092, 0.58, 0, 4.85, face * 0.268, M.freePlanks);
    cap.rotation.x = face * 0.37;
  }
  box(gate, 7, 0.085, 0.14, 0, 5.01, 0, M.freeTimber);
  // Keep the boundary ray at the outer threshold when open. Crossing
  // the centre line hands the walker to the road before they reach it.
  const limit = box(gate, 5.48, 2.6, 0.12, 0, 0, -1.25, M.iron);
  wall?.add(limit, false, 'keep', 'ray');
  gate.remove(limit);
  return gate;
}

function villageName(root: Node, { M }: PlaceKit) {
  const plate = writing(M, 768, 128, 2.69, 0.45);
  plate.write((c, w, h) => {
    c.fillStyle = '#51341e';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      c.fillStyle = i % 3 ? '#c7925518' : '#1f100c22';
      c.fillRect((i * 71) % w - 140, (i * 27) % h, 180 + (i * 39) % 370, 1.8);
    }
    c.fillStyle = '#f4dbaf';
    c.textAlign = 'center';
    c.font = 'bold 79px ' + BODY;
    c.fillText('Warden Hallow', w / 2, 91, w - 100);
  });
  box(root, 2.72, 0.47, 0.07, 0, 4.26, 0.294, M.freePlanks);
  plate.mesh.position.set(0, 4.495, 0.332);
  root.add(plate.mesh);
  for (const side of [-1, 1]) {
    box(root, 0.052, 0.052, 0.035, side * 1.276, 4.469, 0.338, M.iron);
  }
}

function lamps(root: Node, { M }: PlaceKit) {
  for (const side of [-1, 1]) {
    const x = side * jamb;
    box(root, 0.085, 0.09, 0.52, x, 2.92, 0.51, M.iron);
    drum(root, 0.025, 0.025, 0.17, x, 2.76, 0.69, M.iron, 6);
    drum(root, 0.045, 0.201, 0.14, x, 2.64, 0.69, M.iron, 6);
    drum(root, 0.14, 0.12, 0.33, x, 2.31, 0.69, M.lantern, 6);
    drum(root, 0.153, 0.09, 0.085, x, 2.23, 0.69, M.iron, 6);
    for (const d of [-1, 1]) box(root, 0.022, 0.36, 0.025, x + d * 0.122, 2.3, 0.69, M.iron);
  }
}

export function build(kit: PlaceKit): void {
  const gate = gatehouse(kit);
  lamps(gate, kit);
  const back = new Node();
  back.rotation.y = Math.PI;
  gate.add(back);
  lamps(back, kit);
  villageName(back, kit);
}
