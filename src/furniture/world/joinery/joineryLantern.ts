// The lantern's upper and lower fittings meet at the rim. Only the lid and its bells travel on the hinge.
import { LitMaterial, Vec2, type Node } from '../../../engine/api/index.ts';
import { cylinder, lathe, sphere } from '../../../engine/api/shapes/index.ts';
import { drum, keepApart } from '../../../world/rooms';
import { bar, bead, cord, flower, group, hoop, part, rim, sides, tau, turned, type Paint } from './joineryKit';

// Low relief, seen in eight repeats on both faces of the copper.
function inlay(g: Node, m: LitMaterial, x: number, y: number, z: number, w: number, h: number, d: number) {
  const stone = part(g, sphere(1, 8, 5), m, x, y, z);
  stone.scale.set(w, h, d);
  return stone;
}

function wingedLight(roof: Node, m: Paint, angle: number) {
  const panel = group(roof, 0, 0, 0);
  panel.rotation.y = angle;
  // Tangent to the sloping roof, with the wings pointing down towards the bells.
  const insect = group(panel, 0, 1.372, .273);
  insect.rotation.x = Math.atan2(.114, .252);
  for (const s of sides) {
    inlay(insect, m.gilt, s * .041, 0, -.004, .03, .009, .071).rotation.y = s * .63;
    inlay(insect, m.jade, s * .041, .006, -.004, .021, .007, .058).rotation.y = s * .63;
  }
  inlay(insect, m.brass, 0, .006, -.041, .015, .012, .032);
  inlay(insect, m.gilt, 0, .006, .032, .021, .014, .039);
  inlay(insect, m.jade, 0, .016, .032, .012, .008, .026);
  // A star on the underside, visible as the swarm leaves.
  inlay(panel, m.gilt, 0, 1.241, .131, .025, .008, .084);
  inlay(panel, m.jade, 0, 1.236, .126, .014, .007, .061);
}

function lid(g: Node, m: Paint, light: LitMaterial, live: boolean) {
  const hinge = group(g, 0, 1.25, -.31);
  hinge.name = 'Lantern hinge';
  const roof = group(hinge, 0, -1.25, .31);
  drum(roof, .312, .318, .071, 0, 1.249, 0, m.bronze, 8);
  drum(roof, .242, .242, .011, 0, 1.24, 0, m.jade, 32);
  rim(roof, 1.242, .241, .008);
  rim(roof, 1.239, .07, .008);
  inlay(roof, m.gilt, 0, 1.24, 0, .057, .019, .057);
  drum(roof, .397, .385, .023, 0, 1.289, 0, m.bronze, 32);
  drum(roof, .145, .397, .114, 0, 1.312, 0, m.bronze, 32);
  drum(roof, .044, .145, .124, 0, 1.426, 0, m.bronze, 32);
  rim(roof, 1.308, .394);
  rim(roof, 1.326, .37, .005);
  turned(roof, m.jade, 0, 1.435, 0, [[.13, 0], [.171, .023], [.091, .065], [.046, .119]]);
  rim(roof, 1.458, .172);
  rim(roof, 1.501, .091, .006);
  bead(roof, m.brass, 0, 1.582, 0, .053);
  rim(roof, 1.614, .045, .006);
  bead(roof, light, 0, 1.673, 0, .042);
  for (let j = 0; j < 8; j++) {
    const eave = group(roof, 0, 0, 0);
    eave.rotation.y = tau * j / 8;
    wingedLight(roof, m, eave.rotation.y + tau / 16);
    bar(eave, m.brass, .008, [0, 1.314, .396], [0, 1.43, .142]);
    bar(eave, m.brass, .006, [0, 1.5, .092], [0, 1.561, .042]);
    cord(eave, m.bronze, .014, [[0, 1.345, .302], [0, 1.312, .389], [0, 1.344, .447], [0, 1.389, .457]]);
    bead(eave, m.gilt, 0, 1.391, .457, .017);
    bar(eave, m.brass, .004, [0, 1.327, .428], [0, 1.247, .428]);
    turned(eave, m.brass, 0, 1.192, .428, [[.03, .006], [.038, 0], [.038, .007], [.024, .02], [.019, .047], [0, .061]]);
    inlay(eave, m.jade, 0, 1.188, .428, .013, .019, .013);
  }
  // The pull lifts with the lid, leaving the mouth clear.
  bar(roof, m.brass, .015, [0, 1.275, .307], [0, 1.275, .351]);
  hoop(roof, 0, 1.234, .351, .04, .007);
  bead(roof, m.jade, 0, 1.194, .351, .015);
  if (live) keepApart(hinge, true);
}

export function lantern(g: Node, m: Paint, live = false) {
  const light = new LitMaterial({ color: 0xffdfa2, emissive: 0xff9629, emissiveIntensity: 2.1 });
  const base = group(g, 0, 0, 0);
  turned(base, m.slate, 0, 0, 0, [[.307, 0], [.316, .069], [.213, .127], [.115, .188], [.074, .519], [.201, .612], [.294, .668]]);
  for (const [y, r] of [[.073, .312], [.193, .115], [.593, .189], [.68, .302]]) rim(base, y, r);
  drum(g, .099, .129, .224, 0, .231, 0, m.enamel, 32);
  for (const [y, r] of [[.229, .129], [.454, .1], [.481, .098]]) rim(g, y, r);
  drum(g, .319, .322, .061, 0, .666, 0, m.bronze, 8);
  // Open at the top even with the lid up. The octagonal rails stay with the glass.
  part(g, cylinder(.271, .271, .526, 8, 1, true), m.pane, 0, .987, 0);
  for (const y of [.732, 1.238]) {
    const rail = [[.26, -.012], [.294, -.012], [.294, .012], [.26, .012], [.26, -.012]];
    part(g, lathe(rail.map(([r, h]) => new Vec2(r, h)), 8), m.brass, 0, y, 0);
  }
  for (let j = 0; j < 8; j++) {
    const side = group(g, 0, 0, 0);
    side.rotation.y = tau * j / 8;
    bar(side, m.brass, .014, [0, .718, .283], [0, 1.24, .283]);
    cord(side, m.gilt, .008, [[0, .749, .283], [.064, .84, .254], [0, .974, .283], [-.064, 1.127, .254], [0, 1.24, .283]]);
    for (const s of sides) {
      cord(side, m.brass, .008, [[0, 1.082, .283], [.075 * s, 1.152, .259], [.074 * s, 1.222, .259], [.039 * s, 1.198, .272]]);
      cord(side, m.brass, .007, [[0, .571, .147], [.071 * s, .507, .104], [.024 * s, .461, .103]]);
    }
    for (const y of [.76, 1.211]) drum(side, .021, .021, .019, 0, y - .01, .283, m.gilt, 8);
    flower(side, 0, .692, .319, .039, 6);
  }
  lid(g, m, light, live);
  const flights = sides.map(() => group(g, 0, 0, 0));
  for (let j = 0; j < 29; j++) {
    const r = .214 * Math.sqrt((j * 13 % 29) / 29);
    const fly = group(flights[j % 2], r * Math.cos(j * 2.4), .762 + j * .016, r * Math.sin(j * 2.4));
    if (live) fly.name = 'Firefly';
    bead(fly, light, 0, 0, 0, .008 + .004 * (j % 3));
    if (live) keepApart(fly, true);
  }
  return (t: number) => {
    flights.forEach((swarm, i) => {
      swarm.rotation.y = t * (i ? .54 : -.46);
      swarm.position.y = .027 * Math.sin((1.7 + i) * t);
    });
  };
}
