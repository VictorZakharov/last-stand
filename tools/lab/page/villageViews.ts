// `lab villagelife --only views`: what's seen from each watchtower's platform, by day and by night: out over the
// palisade, to either side, and back over the village; and each tower as it's seen from the square. An eye's rays out
// of the platform's front must get clear of the wood round it, which the view was filled with (Victor: "can't see
// anything").
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { aboard, fromTower, TOWER, TOWERS } from '../../../src/data/watchtowers';
import { G } from '../../../src/state';
import { holdHour } from '../../../src/game/clock';
import { tileOf } from './hallGlow';
import { countedFrame } from './villageHallCull';

/** the hero's eyes over his feet (m), and the hours looked at */
const EYES = 1.62;
const HOURS: [name: string, hour: number][] = [['day', 12], ['night', 23.5]];
/** the ways looked from a platform (rad from straight out, and how far down) */
const WAYS: [name: string, turn: number, down: number][] = [['out', 0, 0.06], ['left', 0.8, 0.08], ['village',
  Math.PI, 0.2]];

/** Inspect the views from the selected watchtowers. */
export async function viewsFrom(lab: Lab, towers: string[]): Promise<Pictured[]> {
  const moments: Pictured[] = [];
  const shot = (label: string, eye: Vec3, at: Vec3): void => {
    G.camera.position.copy(eye);
    G.camera.lookAt(at);
    G.camera.updateMatrixWorld(true);
    moments.push({ label, tiles: [tileOf(label, countedFrame(lab).canvas)], notes: [] });
  };
  for (const [hourName, hour] of HOURS) {
    holdHour(hour);
    await lab.step(30);
    for (const tower of TOWERS) {
      if (towers.length && !towers.includes(tower.id)) continue;
      const [x, z] = fromTower(tower, [0.35, -0.5]);
      aboard.tower = tower.id;
      G.player.place(new Vec3(x, 0, z), tower.turn + Math.PI);
      await lab.step(40);
      G.player.obj.visible = false;
      for (const [name, turn, down] of WAYS) {
        const way = tower.turn + Math.PI + turn;
        const eye = new Vec3(x, TOWER.top + EYES, z);
        const at = new Vec3(x + Math.sin(way) * 10, eye.y - Math.tan(down) * 10, z + Math.cos(way) * 10);
        shot(`${tower.id} ${hourName} ${name}`, eye, at);
      }
      aboard.tower = null;
      const far = Math.hypot(tower.x, tower.z);
      const from = new Vec3(tower.x / far * 6, 1.7, tower.z / far * 6);
      G.player.place(new Vec3(from.x, 0, from.z), 0);
      await lab.step(20);
      G.player.obj.visible = false;
      shot(`${tower.id} ${hourName} from the square`, from, new Vec3(tower.x, 4.6, tower.z));
      G.player.obj.visible = true;
    }
  }
  return moments;
}
