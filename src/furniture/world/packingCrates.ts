// Odo's ordinary stock stays at the shop. These stay closed, with rope
// pulls and a maker's stamp instead of the red straps and buckles of paid orders.
import { SHOP_PACKING } from '../../data/decor';
import { bar, cord, disk, group, paint, part, soft } from './joinery/joineryKit';
import * as shapes from '../../engine/api/shapes/index.ts';
import type { LitMaterial, Node } from '../../engine/api/index.ts';
import { box, drum, keepApart } from '../../world/rooms';

/** A piece of a crate, its edges rounded by a few millimetres in one cut: in two, the 120 pieces were 36 of the
 *  crates' 55 thousand triangles (`lab shop`). */
function edged(g: Node, m: LitMaterial, x: number, y: number, z: number, w: number, h: number, d: number, r: number) {
  return soft(g, m, x, y, z, w, h, d, r, 1);
}

/** A nail's round head, 13 to 16 mm across. */
function nail(g: Node, m: LitMaterial, x: number, y: number, z: number, r: number) {
  return part(g, shapes.sphere(r, 8, 6), m, x, y, z);
}

export function packingCrates(parent: Node) {
  const pile = group(parent, SHOP_PACKING.x, .007, SHOP_PACKING.z);
  pile.name = 'Shop packing crates';
  const p = paint();
  const strap = p.leather.clone();
  strap.color.setHex(0x27605d);

  // All dimensions include the frame. Inset staves stop at the posts, and a
  // recessed liner closes the seams so the rug never shows through the sides.
  function chest(x: number, y: number, z: number, w: number, h: number, d: number, yaw: number, base = false) {
    const c = group(pile, x, y, z);
    c.rotation.y = Math.PI / 2 + yaw;
    const rail = .046, gap = .004, span = h - 2 * rail;
    box(c, w - .072, h - .046, d - .072, 0, .018, 0, p.ebony);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      edged(c, p.walnut, sx * (w - rail) / 2, h / 2, sz * (d - rail) / 2, rail, h, rail, .006);
    }
    for (let i = 0; i < 4; i++) {
      const face = group(c, 0, 0, 0);
      face.rotation.y = i * Math.PI / 2;
      const width = i % 2 ? d : w, half = (i % 2 ? w : d) / 2, inner = width - 2 * rail;
      const rows = base ? 5 : 4, pitch = span / rows;
      for (let j = 0; j < rows; j++)
        box(face, inner, pitch - gap, .027, 0, rail + j * pitch + gap / 2, half - .028, p.oak);
      for (const side of [-1, 1]) {
        const at = side * (width / 2 - .066);
        const mid = h / 2 + side * (h - rail) / 2;
        edged(face, p.walnut, 0, mid, half - rail / 2, inner, rail, rail, .005);
        for (const end of [-1, 1]) {
          // The two legs of each corner shoe meet at the edge, clear of the grain.
          const len = i % 2 ? .084 : .096;
          edged(face, p.bronze, end * (width - len) / 2, mid, half + .004, len, .039, .009, .003);
          nail(face, p.gilt, end * (width / 2 - .067), mid, half + .009, .008);
        }
        box(face, .033, span, .015, at, rail, half - .006, strap);
        for (const t of [-1, 1])
          nail(face, p.brass, at, h / 2 + t * (span / 2 - .024), half + .002, .0065);
      }
      if (i % 2) {
        const length = inner - .084, rise = span - .046;
        edged(face, p.walnut, 0, h / 2, half - .006, Math.hypot(length, rise), .04, .022, .004)
          .rotation.z = Math.atan2(rise, length);
      } else {
        const a = inner * .23, b = h * .62, grip = a * .57, reach = half + .033;
        const pull = (x: number) => [x, b - .066, reach];
        bar(face, p.leather, .015, pull(-grip), pull(grip));
        for (const side of [-1, 1]) {
          edged(face, p.slate, a * side, b, half - .009, .048, .066, .017, .007);
          nail(face, p.gilt, a * side, b + .019, half, .007);
          cord(face, p.ivory, .009, [[a * side, b, half - .01], [a * side, b - .012, half + .018],
            [(grip + .017) * side, b - .059, reach], pull((grip - .006) * side)]);
          bar(face, p.gilt, .017, pull((grip - .01) * side), pull((grip + .004) * side));
        }
      }
    }
    const pitch = (d - 2 * rail) / 5;
    for (let i = -2; i <= 2; i++)
      box(c, w - 2 * rail, .03, pitch - gap, 0, h - .034, i * pitch, p.oak);
    if (base) return; // flat bearing surface under the small case
    for (const side of [-1, 1]) {
      const at = side * (w / 2 - .066);
      edged(c, strap, at, h + .001, 0, .033, .012, d - .002, .003);
      for (const edge of [-1, 1]) box(c, .002, .002, d - .01, at + edge * .012, h + .007, 0, p.brass);
      for (const end of [-1, 1]) nail(c, p.brass, at, h + .007, end * (d / 2 - .026), .007);
    }
    drum(c, .081, .086, .01, 0, h - .004, 0, p.bronze, 24);
    drum(c, .078, .079, .003, 0, h + .006, 0, p.gilt, 32);
    disk(c, p.compass, 0, h + .011, 0, .073).rotation.x = -Math.PI / 2;
  }

  // Parallel lower cases leave a finger-width gap even at the metal shoes.
  chest(0, 0, .253, .576, .51, .688, 0, true);
  chest(.045, 0, -.32, .492, .376, .545, 0);
  chest(-.026, .506, .255, .435, .352, .487, -.088);
  pile.traverse(part => { part.userData.noBake = true; });
  keepApart(pile, true);
  return pile;
}
