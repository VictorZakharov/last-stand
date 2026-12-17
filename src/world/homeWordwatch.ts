import { LitMaterial, Node } from '../engine/api/index.ts';
import { TABLES } from '../data/tavern';
import { HOME_WORDWATCH } from '../data/houses/home';
import { box, drum, keepApart, pedestal, stoolSeatOf, type Build, type Mats } from './rooms';
import { placeHomeWatch, registerHomeStool, stoolAngle } from './wordwatchSeats';
import { joinParts } from './stool';
import { woodTint } from './woodTint';
import { roundTop } from './tavernJoinery';

// Low, open backs leave room for the seated hero's shoulders and the reaching arm.
// The cushion itself stays separate for seatTopAt's vertical ray.
function chairAt(g: Node, a: number, wood: Mats, cloth: LitMaterial) {
  const chair = new Node(), x = Math.cos(a) * 1.09, z = Math.sin(a) * 1.09;
  chair.position.set(x, 0, z);
  chair.rotation.y = -Math.PI / 2 - a;
  g.add(chair);
  const { oak, timber, brass } = wood;
  for (const i of [-1, 1]) {
    for (const j of [-1, 1]) {
      const leg = drum(chair, .032, .021, .413, i * .141, 0, j * .136, timber, 8);
      leg.rotation.z = i * .07;
      leg.rotation.x = -j * .07;
      drum(chair, .027, .026, .025, i * .152, .019, j * .148, brass, 8);
    }
    box(chair, .022, .03, .284, i * .146, .131, 0, timber);
    box(chair, .29, .028, .022, 0, .17, i * .145, timber);
    box(chair, .039, .35, .042, i * .153, .425, -.16, oak);
    drum(chair, .018, .03, .032, i * .153, .775, -.16, brass, 8);
  }
  box(chair, .372, .051, .354, 0, .38, 0, timber);
  box(chair, .365, .009, .345, 0, .429, 0, brass);
  const top = box(chair, .35, .043, .297, 0, .437, .013, cloth);
  box(chair, .29, .036, .032, 0, .555, -.16, timber);
  box(chair, .08, .15, .028, 0, .573, -.16, oak);
  box(chair, .31, .065, .047, 0, .699, -.16, timber);
  box(chair, .31, .012, .049, 0, .763, -.16, oak);
  box(chair, .085, .085, .052, 0, .689, -.16, brass).rotation.z = Math.PI / 4;
  box(chair, .06, .06, .056, 0, .689, -.16, cloth).rotation.z = Math.PI / 4;
  joinParts(chair, [top]);
  keepApart(chair);
  return stoolSeatOf({ group: chair, top }, x, z);
}

/** The table and its chairs at their spot on the living room's floor (HOME_WORDWATCH), built round a node of their own. */
export function homeWordwatchAt(b: Build): void {
  const node = new Node(), start = b.obstacles.length, { x, z } = HOME_WORDWATCH;
  node.position.set(x, 0, z);
  b.g.add(node);
  homeWordwatch(b, node);
  for (const o of b.obstacles.slice(start)) {
    o.x += x;
    o.z += z;
  }
  placeHomeWatch(b.seats);
}

function homeWordwatch({ M, obstacles }: Build, g: Node): void {
  const { top, r } = TABLES.partyTable;
  const table = new Node(), idle = new Node();
  g.add(table, idle);
  const wood = { ...M, oak: woodTint(M.oak, 0xe9c390), timber: woodTint(M.timber, 0x784533) };
  const cloth = new LitMaterial({ color: 0x436491, roughness: .86 });
  pedestal(table, wood, 0, 0, 2 * r, obstacles, top - .012);
  // A turned base with a blue apron and paired brass fillets.
  drum(table, .115, .26, .19, 0, .055, 0, wood.timber, 12);
  drum(table, .112, .112, .29, 0, .24, 0, wood.oak, 12);
  drum(table, .42, .112, .165, 0, .525, 0, wood.timber, 12);
  for (const y of [.24, .5]) drum(table, .13, .13, .026, 0, y, 0, M.brass, 12);
  drum(table, .705, .695, .052, 0, .641, 0, cloth, 64);
  for (const y of [.634, .684]) drum(table, .712, .709, .01, 0, y, 0, M.brass, 64);
  roundTop(table, wood, 0, top, 0, r, wood.oak, wood.timber, true);
  keepApart(table, true);
  const base = obstacles[obstacles.length - 1];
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
