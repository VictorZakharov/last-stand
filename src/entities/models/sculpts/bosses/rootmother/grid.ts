// A sheet of quads laid by a rule: the walls and the doors of the Rootmother's stump, her heart's hollow, her broad
// leaves.
import { Attribute, Geometry, type Vec3 } from '../../../../../engine/api/index.ts';
import type { Tone } from '../../../form/bodyForm';

/** What stands at a corner of a sheet: where, its colour, and how brightly it glows (its v on the glow's ramp). */
export interface Corner { at: Vec3; tone: Tone; lit?: number }

/** A sheet of `cols` by `rows` quads, each corner by `lay`: seen from the side where its columns run rightward as its
 *  rows
 *  run up. */
export function grid(cols: number, rows: number, lay: (col: number, row: number) => Corner): Geometry {
  const count = (cols + 1) * (rows + 1);
  const [positions, colours, uvs] =
    [new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count * 2)];
  const index: number[] = [];
  for (let col = 0; col <= cols; col++) {
    for (let row = 0; row <= rows; row++) {
      const i = col * (rows + 1) + row;
      const { at, tone, lit = 0 } = lay(col, row);
      positions.set([at.x, at.y, at.z], i * 3);
      colours.set(tone, i * 3);
      uvs.set([0.5, lit], i * 2);
      if (col === cols || row === rows) continue;
      const next = i + rows + 1;
      index.push(i, next, i + 1, next, next + 1, i + 1);
    }
  }
  const sheet = new Geometry();
  sheet.setAttribute('position', new Attribute(positions, 3));
  sheet.setAttribute('color', new Attribute(colours, 3));
  sheet.setAttribute('uv', new Attribute(uvs, 2));
  sheet.setIndex(index);
  sheet.computeVertexNormals();
  return sheet;
}
