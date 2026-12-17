import { Node } from '../engine/api/index.ts';
import { TABLES } from '../data/tavern';
import { box, keepApart, pedestal, stool, stoolSeatOf, type Build } from './rooms';
import { registerHomeStool, stoolAngle } from './wordwatchSeats';
import { roundTop } from './tavernJoinery';

export function homeWordwatch({ M, obstacles }: Build, g: Node): void {
  const { top, r } = TABLES.partyTable;
  const table = new Node(), idle = new Node();
  g.add(table, idle);
  pedestal(table, M, 0, 0, 2 * r, obstacles, top - .012);
  roundTop(table, M, 0, top, 0, r, M.oak, M.timber, true);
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
    const a = stoolAngle(i), x = Math.cos(a) * 1.09, z = Math.sin(a) * 1.09;
    const chair = stool(g, M, x, z), seat = stoolSeatOf(chair, x, z);
    seat.circles.push(base);
    keepApart(chair.group); // seatTopAt raycasts the original stool top.
    registerHomeStool(i, seat, chair.group, idle);
  }
}
