import { LitMaterial, Node, Outline } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { part, turned } from './decorKit';
import { TABLES } from '../data/tavern';
import { movable } from '../furniture/world/furnitureKit';
import { HOME_WORDWATCH } from '../data/houses/home';
import { box, drum, keepApart, stoolSeatOf, type Build, type Mats } from './rooms';
import { placeHomeWatch, registerHomeStool, stoolAngle } from './wordwatchSeats';
import { joinParts } from './stool';
import { woodTint } from './woodTint';
import { standing, walkedPast } from './solids';
import { roundTopRows } from './roundTop';
import { pedestalRows } from '../data/joinery';
import { drawRows } from './propRows';

// The ray that seats the hero reads this cushion alone. Crown the centre at
// the original 48 cm and pull the cloth down around four recessed buttons.
function cushion() {
  const pad = shapes.box(2, 2, 2, 16, 4, 16);
  const p = pad.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const dx = Math.abs(x) - .5, dz = Math.abs(z) - .5;
    const tuft = Math.exp(-65 * (dx * dx + dz * dz));
    const bulge = (1 - x * x) * (1 - z * z);
    // Pinch the corners and roll both edges around the seam.
    const roll = 1 - .06 * y * y;
    p.setXYZ(i, .182 * x * roll * (1 - .07 * z ** 8),
      .021 * y + (y > 0 ? .015 * bulge - .012 * tuft : 0),
      .151 * z * roll * (1 - .07 * x ** 8));
  }
  pad.computeVertexNormals();
  return pad;
}

// A low arched crest, finished on both faces so it reads from across the
// board and from the aisle. The open space beneath clears the hero's coat.
function chairBack(chair: Node, { timber, oak, brass }: Mats, cloth: LitMaterial) {
  // Rake the back away from a worn quiver, pivoting both posts at the seat rail.
  const back = new Node();
  back.position.set(0, .39, -.205);
  back.rotation.x = -.32;
  chair.add(back);
  const panel = (w: number, low: number, high: number, depth: number, mat: LitMaterial) => {
    const line = new Outline();
    line.moveTo(-w, low).lineTo(w, low).lineTo(w, high - .065);
    line.quadraticCurveTo(0, high + .065, -w, high - .065);
    part(back, shapes.extrude(line, { depth, curveSegments: 8, bevelSegments: 1,
      bevelEnabled: true, bevelSize: .003, bevelThickness: .003 }), mat, [0, 0, -depth / 2]);
  };
  panel(.159, .194, .452, .044, timber);
  panel(.133, .212, .431, .048, brass);
  panel(.125, .221, .422, .052, cloth);
  // The four-point star from the board, cut all the way through the back.
  const star = new Outline();
  star.moveTo(0, .075);
  for (let i = 1; i < 8; i++) {
    const a = Math.PI * i / 4, r = i % 2 ? .027 : .075;
    star.lineTo(r * Math.sin(a), r * Math.cos(a));
  }
  part(back, shapes.extrude(star, { depth: .062, bevelEnabled: false }), brass, [0, .314, -.031]);
  for (const s of [-1, 1]) {
    box(back, .021, .021, .061, .097 * s, .304, 0, brass).rotation.z = Math.PI / 4;
    const post = s * .162;
    box(back, .044, .39, .048, post, -.02, 0, oak);
    for (const y of [.162, .357]) drum(back, .033, .033, .014, post, y, 0, brass, 8);
    part(back, turned([[.024, 0], [.017, .016], [.03, .039], [.021, .061], [0, .073]], 8),
      timber, [post, .37, 0]);
  }
}

function chairAt(g: Node, a: number, wood: Mats, cloth: LitMaterial) {
  const chair = new Node(), x = Math.cos(a) * 1.09, z = Math.sin(a) * 1.09;
  chair.position.set(x, 0, z);
  chair.rotation.y = -Math.PI / 2 - a;
  g.add(chair);
  const { oak, timber, brass } = wood;
  const leg = turned([[.022, .02], [.03, .048], [.021, .075], [.022, .21], [.032, .25],
    [.023, .282], [.033, .316], [.033, .386]], 8);
  for (const i of [-1, 1]) {
    for (const j of [-1, 1]) {
      const dx = .158 * i, dz = .15 * j;
      part(chair, leg, timber, [dx, 0, dz]);
      drum(chair, .024, .026, .026, dx, 0, dz, brass, 8);
      drum(chair, .032, .033, .012, dx, .247, dz, brass, 8);
      drum(chair, .009, .01, .004, .0855 * i, .461, .016 + .071 * j, brass, 8);
    }
    box(chair, .024, .032, .30, i * .158, .115, 0, oak);
    box(chair, .316, .032, .024, 0, .16, i * .15, oak);
    box(chair, .033, .056, .30, i * .158, .316, 0, timber);
    box(chair, .316, .056, .033, 0, .316, i * .15, timber);
  }
  part(chair, shapes.roundedBox(.406, .055, .42, 1, .012), timber, [0, .394, -.018]);
  part(chair, shapes.roundedBox(.408, .006, .422, 1, .003), brass, [0, .403, -.018]);
  part(chair, shapes.roundedBox(.394, .012, .406, 1, .005), oak, [0, .42, -.018]);
  const top = part(chair, cushion(), cloth, [0, .444, .016]);
  chairBack(chair, wood, cloth);
  joinParts(chair, [top]);
  keepApart(chair);
  // (walked past as the room's stools are, `stoolSeat`: a circle of its own as its seat, none among the obstacles)
  walkedPast(chair);
  return stoolSeatOf({ group: chair, top }, x, z);
}

/** The table and its chairs at their spot on the living room's floor (HOME_WORDWATCH), built round a node of their own. */
export function homeWordwatchAt(b: Build): void {
  const node = new Node(), start = b.obstacles.length, { x, z } = HOME_WORDWATCH;
  node.position.set(x, 0, z);
  movable(b, 'home', 'wordwatch', root => {
    root.add(node);
    homeWordwatch(b, node);
    for (const o of b.obstacles.slice(start)) {
      o.x += x;
      o.z += z;
    }
  });
  placeHomeWatch(b.seats);
}

function homeWordwatch({ M, obstacles }: Build, g: Node): void {
  const { top, r } = TABLES.partyTable;
  const table = new Node(), idle = new Node();
  g.add(table, idle);
  const wood = { ...M, oak: woodTint(M.oak, 0xe9c390), timber: woodTint(M.timber, 0x784533) };
  const cloth = new LitMaterial({ color: 0x244d82, roughness: .92 });
  // A turned base with a blue apron and paired brass fillets.
  drum(table, .115, .26, .19, 0, .055, 0, wood.timber, 12);
  drum(table, .112, .112, .29, 0, .24, 0, wood.oak, 12);
  drum(table, .42, .112, .165, 0, .525, 0, wood.timber, 12);
  for (const y of [.24, .5]) drum(table, .13, .13, .026, 0, y, 0, M.brass, 12);
  drum(table, .705, .695, .052, 0, .641, 0, cloth, 64);
  for (const y of [.634, .684]) drum(table, .712, .709, .01, 0, y, 0, M.brass, 64);
  drawRows(table, { texel: 0.5, rows: [...pedestalRows(2 * r, top - .012), ...roundTopRows(top, r, true)] },
    { ...wood, top: wood.oak, band: wood.timber });
  const [base] = standing(table, g, obstacles, { one: true });
  keepApart(table, true);
  // A common back on every card. No deal or private textures until play.
  box(idle, 1.14, .012, .68, 0, top, 0, M.brass);
  box(idle, 1.12, .004, .66, 0, top + .012, 0, M.dark);
  for (let i = 0; i < 25; i++) {
    const x = (i % 5 - 2) * .218, z = (Math.floor(i / 5) - 2) * .126;
    box(idle, .207, .004, .115, x, top + .016, z, M.paper);
    box(idle, .194, .002, .102, x, top + .02, z, M.leather);
    box(idle, .04, .002, .04, x, top + .022, z, M.brass).rotation.y = Math.PI / 4;
  }
  keepApart(idle, true);
  for (let i = 0; i < 8; i++) {
    const seat = chairAt(g, stoolAngle(i), wood, cloth);
    seat.circles.push(base);
    registerHomeStool(i, seat, seat.outline[0].root, idle);
  }
}
