// `lab villagelife --only far`: each watchtower's archer is drawn from wherever his tower is seen. Victor's review of
// #1693: "archers on towers disappear when far". An eye level with him, over the village, backs away from him step by
// step: the frame with him and the frame without must differ where he stands. Said with it: what the four cost from the
// middle of the square. `--canary`: gone past 32 m, as they were.
import { Vec3, type Node } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { fromTower, POST, TOWER, TOWERS } from '../../../src/data/watchtowers';
import { archerPlant, showArchers } from '../../../src/game/watchtowers';
import { G } from '../../../src/state';
import { project } from '../../../src/ui/floaters';
import { tileOf } from './hallGlow';
import { countedFrame } from './villageHallCull';

/** how far off each is looked at from (m), the last further than the village is wide */
const FROM = [10, 20, 31, 36, 48, 64, 80];
/** the least of the pixels round him that must be his: a man of so many metres seen from there fills more */
const PIXELS = 3;
/** how much a pixel's light must change to be his */
const CHANGED = 0.004;

/** The pixels `who` is drawn over, in the box he'd fill `tall` m high at `at`. */
function pixelsOf(lab: Lab, who: Node, at: Vec3, tall: number): number {
  const { canvas: shown } = countedFrame(lab);
  // (his meshes put out of the frame, the game's own hiding of him left as it is)
  const kept = who.position.y;
  who.position.y -= 100;
  who.updateMatrixWorld(true);
  const { canvas: gone } = countedFrame(lab);
  who.position.y = kept;
  who.updateMatrixWorld(true);
  const middle = project(at.x, at.y, at.z), over = project(at.x, at.y + tall / 2, at.z);
  const scale = shown.height / innerHeight, half = Math.ceil(Math.abs(over.y - middle.y) * scale) + 1;
  const cx = Math.round(middle.x * scale), cy = shown.height - Math.round(middle.y * scale);
  let changed = 0;
  for (let y = Math.max(0, cy - half); y <= Math.min(shown.height - 1, cy + half); y++) {
    for (let x = Math.max(0, cx - half); x <= Math.min(shown.width - 1, cx + half); x++) {
      const i = (y * shown.width + x) * 4;
      if ([0, 1, 2].some((c) => Math.abs(shown.pixels[i + c] - gone.pixels[i + c]) > CHANGED)) changed++;
    }
  }
  return changed;
}

/** Check that watchmen remain visible when viewed from across the village. */
export async function archersFar(lab: Lab, canary: boolean, problems: string[], lines: string[]): Promise<Pictured[]> {
  const moments: Pictured[] = [];
  if (canary) archerPlant.gonePast = 32;
  try {
    for (const tower of TOWERS) {
      const who = G.scene.getObjectByName(`archer ${tower.id}`);
      if (!who) {
        problems.push(`villagelife: far: no archer on ${tower.id}`);
        continue;
      }
      const [x, z] = fromTower(tower, POST), at = new Vec3(x, TOWER.top + 1, z), counts: string[] = [];
      for (const far of FROM) {
        const [ex, ez] = fromTower(tower, [POST[0], POST[1] + far]), eye = new Vec3(ex, at.y + 0.4 + far * 0.1, ez);
        // (told where the camera is as the game's own frame tells it, then drawn from there)
        await lab.step(1);
        const look = (): void => {
          G.camera.position.copy(eye);
          G.camera.lookAt(at);
          G.camera.updateMatrixWorld(true);
        };
        look();
        showArchers();
        const pixels = pixelsOf(lab, who, at, 1.9);
        counts.push(`${far} m ${pixels}`);
        if (pixels < PIXELS) problems.push(`villagelife: far: ${tower.id}'s archer isn't drawn from ${far} m`);
        if (far === 36) moments.push({ label: `${tower.id} from ${far} m`, tiles: [tileOf(tower.id,
          countedFrame(lab).canvas)], notes: [] });
      }
      lines.push(`far: ${tower.id}'s archer, pixels: ${counts.join(', ')}`);
    }
  } finally {
    archerPlant.gonePast = Infinity;
  }
  return moments;
}
