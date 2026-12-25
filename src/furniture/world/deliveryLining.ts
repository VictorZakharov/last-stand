// Odo's travelling cases. Keep the lining on the two wooden halves and lift only the parcel.
import { DoubleSide, LitMaterial, type Node } from '../../engine/api/index.ts';
import { plane } from '../../engine/api/shapes/index.ts';
import { bead, cord, disk, flower, group, hoop, panel, part, sides, soft, tau, type Paint } from './joinery/joineryKit';
import { piping, tuft } from './joinery/joinerySalon';
import { drum } from '../../world/rooms';

// A folded strip with the warp following the bend. Both faces show inside the loop.
function bow(g: Node, m: Paint, ribbon: LitMaterial) {
  const knot = group(g, 0, .087, 0);
  knot.rotation.y = -.24;
  for (const s of sides) for (const loop of [true, false]) {
    const face = plane(1, 2, loop ? 28 : 12, 6);
    const p = face.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + .5, v = p.getY(i);
      if (loop) {
        const a = tau * u, spread = .5 - .5 * Math.cos(a);
        p.setXYZ(i, v * (.017 + .031 * spread) + .008 * Math.sin(a),
          .031 + .033 * Math.sin(a) + .017 * spread + .01 * v * v * spread,
          s * (.012 + .168 * spread));
      } else {
        const end = u * (.164 + .037 * Math.abs(v));
        p.setXYZ(i, end + v * .024, .021 + .013 * Math.cos(8 * u) + .005 * v * v,
          s * (end * .68 - v * .033 + .014 * Math.sin(5 * u)));
      }
    }
    face.computeVertexNormals();
    part(knot, face, ribbon, 0, 0, 0);
  }
  soft(knot, ribbon, 0, .034, 0, .092, .07, .065, .025);
  drum(knot, .034, .04, .013, 0, .066, 0, m.gilt, 12);
  bead(knot, m.jade, 0, .078, 0, .029).scale.y = .56;
}

export function lining(c: Node, lid: Node, m: Paint, w: number, d: number, seam: number, index: number) {
  const cloth = [m.peacock, m.velvet, m.blue][index];
  const face = group(lid, 0, seam + .037, 0);
  face.rotation.x = tau / 4;
  soft(face, cloth, 0, 0, -.006, w - .077, d - .077, .024, .011);
  const lining = group(face, 0, 0, 0);
  lining.scale.z = .68;
  // (the kit with this cloth for its velvet, not a copy of it: spreading the kit read every one of its lazy prints,
  // painting pictures no case shows, 170 ms of the Homestead's building)
  tuft(lining, Object.create(m, { velvet: { value: cloth } }) as Paint, w - .12, d - .12, 6, 8, 6);
  piping(lid, m, 0, seam + .01, w / 2 - .064, d / 2 - .064);
  for (const s of sides) for (const t of sides) {
    const corner = group(face, s * (w / 2 - .104), t * (d / 2 - .104), .04);
    flower(corner, 0, 0, 0, .045);
    cord(corner, m.gilt, .005, [[-.12 * s, 0, 0], [-.067 * s, -.02 * t, 0],
      [-.038 * s, -.038 * t, 0], [-.02 * s, -.067 * t, 0], [0, -.12 * t, 0]]);
  }
  const medallion = group(face, 0, 0, .04);
  medallion.rotation.z = -tau / 4;
  drum(medallion, .143, .147, .027, 0, -.013, -.008, m.bronze, 32).rotation.x = tau / 4;
  disk(medallion, m.compass, 0, 0, .008, .134);
  hoop(medallion, 0, 0, .008, .139, .008);
  bead(medallion, m.gilt, 0, 0, .011, .017);

  // The padded ledge stops below the rim, leaving room for the bow when closed.
  const x = w / 2 - .078, z = d / 2 - .078;
  const tray = group(c, 0, seam - .26, 0);
  soft(tray, cloth, 0, -.028, 0, w - .108, .056, d - .108, .024);
  panel(tray, m.silk, 0, .002, 0, w - .22, d - .22).rotation.x = -tau / 4;
  for (const s of sides) {
    soft(tray, cloth, s * x, .116, 0, .051, .245, d - .112, .025);
    soft(tray, cloth, 0, .116, s * z, w - .186, .245, .052, .025);
  }
  piping(tray, m, 0, .237, x, z);
  const parcel = group(c, 0, seam - .184, 0);
  const pw = w - .267, pd = d - .267;
  const wrap = index === 1 ? m.silk : m.brocade;
  soft(parcel, wrap, 0, 0, 0, pw, .148, pd, .027);
  const ribbon = new LitMaterial({ color: 0xf8ba5b, metalness: .35, roughness: .37, side: DoubleSide });
  soft(parcel, ribbon, 0, 0, 0, pw + .009, .157, .079, .029);
  soft(parcel, ribbon, 0, 0, 0, .079, .165, pd + .01, .029);
  for (const s of sides) {
    cord(parcel, m.linen, .003, [[-pw / 2, .041, s * .026], [-pw / 2 + .025, .078, s * .026],
      [0, .078, s * .026], [pw / 2 - .025, .078, s * .026], [pw / 2, .041, s * .026]]);
  }
  bow(parcel, m, ribbon);
  return parcel;
}
