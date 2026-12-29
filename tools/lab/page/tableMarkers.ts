// The War Table's two battleground buttons against the flags they stand for: where each flag's ribbon is drawn (its
// mesh in the room, named by `banner` in src/world/warTableModels.ts) and the button's box on the screen. Read off the
// room and never off `tablePins`, which the buttons themselves are placed by: with both left at the table's middle
// the two agreed and neither was over its flag.
import { Mesh, Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import type { BiomeId } from '../../../src/data/biomes';
import { boxOf } from './lab';

/** each battleground's flag, by its ribbon's mesh */
const RIBBONS: readonly { id: BiomeId; mesh: string }[] = [
  { id: 'crypt', mesh: 'banner CRYPT' },
  { id: 'forest', mesh: 'banner THORNWOOD' },
];

/** What the two buttons read: a line each, and what's wrong. */
export interface MarkersRead { lines: string[]; problems: string[] }

/** The middle of the ribbon `name` in the world, as it's drawn. */
function ribbonMiddle(name: string): Vec3 {
  const found: Mesh[] = [];
  G.scene.traverse((node) => {
    if (node instanceof Mesh && node.name === name) found.push(node);
  });
  if (found.length !== 1) throw new Error(`lab: ${found.length} meshes called "${name}" on the War Table, not one`);
  const [ribbon] = found;
  ribbon.updateWorldMatrix(true, false);
  ribbon.geometry.computeBoundingBox();
  return ribbon.geometry.boundingBox!.getCenter(new Vec3()).applyMatrix4(ribbon.matrixWorld);
}

/** Both buttons read as the frame now shows them, the table's card up: each must have its flag's middle in its box
 *  (the flags read `aside` px off, a canary's). */
export function markersOverFlags(aside = 0): MarkersRead {
  const lines: string[] = [];
  const problems: string[] = [];
  for (const { id, mesh } of RIBBONS) {
    const flag = ribbonMiddle(mesh).project(G.camera);
    const x = (1 + flag.x) * innerWidth / 2 + aside;
    const y = (1 - flag.y) * innerHeight / 2;
    const button = boxOf(document.querySelector(`#opt-biome [data-b="${id}"]`)!);
    const middle = { x: button.left + button.width / 2, y: button.top + button.height / 2 };
    const off = Math.hypot(middle.x - x, middle.y - y);
    lines.push(`${id} flag at ${Math.round(x)},${Math.round(y)}, its button ${off.toFixed(0)} px off it at `
      + `${Math.round(middle.x)},${Math.round(middle.y)}`);
    const onScreen = flag.z <= 1 && x >= 0 && y >= 0 && x <= innerWidth && y <= innerHeight;
    if (!onScreen) problems.push(`${id}'s flag is off the screen`);
    if (!button.width) problems.push(`${id} has no button drawn`);
    else if (x < button.left || x > button.right || y < button.top || y > button.bottom) {
      problems.push(`${id} marker missed its banner`);
    }
  }
  return { lines, problems };
}
