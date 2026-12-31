// Pictures of the keeper by the furniture Kenneth found him in (`lab tavern --looks --moments furniture`, his notes):
// sweeping past the bar stools, the bar wiped where the cask lies on it, and the plates' shelf looked at clear of the
// kegs on their rack, each a strip of frames from high behind him (as Kenneth's pictures were taken) and from his side,
// in the room's light. What they show is read every frame of his day by `keeperFurniture.ts`.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Tile, ViewName } from './lab';
import { G } from '../../../src/state';
import { PLACES } from '../../../src/data/tavern';
import type { TavernKeeper } from '../../../src/world/tavernKeeper';
import type { Keeper } from '../../../src/entities/models/keeper';
import { HOUSES } from '../../../src/data/houses';
import { FurnitureWatch } from './keeperFurniture';

/** how long he's given to come to each moment, a strip's frames (one every `EVERY`, `MOST` of them), and how far its
 *  pictures are taken from his hips (frames, m) */
const COME_IN = 4000, EVERY = 30, MOST = 8, DISTANCE = 3.6;
/** wiping the bar, how near the cask's middle along the bar he must be for its strip (m) */
const BY_CASK = 0.45;

/** A moment pictured: its task, the step that is it, when it's begun, and the views. */
interface Moment {
  label: string;
  note: string;
  task: string;
  step: string;
  ready?: (keeper: Keeper) => boolean;
  views: ViewName[];
}

const CASK_Z = PLACES.tap.z + 0.34;
const MOMENTS: readonly Moment[] = [
  {
    label: '63-sweep-by-stools',
    note: 'sweeping past the bar stools (Kenneth\'s round 8, "the broom and parts of him pass through the bar stools")',
    task: 'sweep',
    step: 'sweep',
    views: ['above', 'right'],
  },
  {
    label: '64-wipe-round-cask',
    note: 'the bar wiped where the cask lies on it ("his hand and cloth go in under the barrel")',
    task: 'wipeBar',
    step: 'wipe bar',
    views: ['above', 'right'],
    ready: keeper => Math.abs(keeper.root.position.z - CASK_Z) < BY_CASK,
  },
  {
    label: '65-plates-clear-of-kegs',
    note: 'the plates\' shelf looked at, clear of the kegs on their rack ("his right leg and hip inside the barrel")',
    task: 'plates',
    step: 'study plates',
    views: ['above', 'right'],
  },
];

/** What it gives `lab tavern`. */
export interface FurnitureSeen { lines: string[]; problems: string[]; moments: Pictured[] }

/** Each moment come to and pictured in a strip. */
export async function furnitureLooks(lab: Lab, tv: TavernKeeper, keeper: Keeper): Promise<FurnitureSeen> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  // (each moment read every frame as it's come to and pictured, the shelf and the cask asked for)
  const watch = new FurnitureWatch(HOUSES.tavern.half, HOUSES.tavern.high);
  watch.asked = true;
  const room = keeper.root.parent!;
  const step = async () => {
    await lab.step(1);
    watch.read(keeper, room, tv.doing().job, tv.doing().step, `${tv.doing().job}: ${tv.doing().step}`);
  };
  for (const moment of MOMENTS) {
    tv.setTask(moment.task);
    let come = false;
    for (let f = 0; f < COME_IN && !come; f++) {
      await step();
      come = tv.doing().step === moment.step && (moment.ready?.(keeper) ?? true);
    }
    if (!come) {
      problems.push(`furniture: ${moment.label} never came (${tv.doing().job}: ${tv.doing().step})`);
      continue;
    }
    const tiles: Tile[] = [];
    for (let f = 0; tiles.length < MOST * moment.views.length && f < EVERY * MOST; f++) {
      await step();
      if (f % EVERY) continue;
      tiles.push(...strip(lab, keeper, moment.views, `${(f / 60).toFixed(1)} s`));
    }
    moments.push({ label: moment.label, tiles, notes: [`${moment.note}, a frame every ${(EVERY / 60).toFixed(1)} s`] });
    lines.push(`furniture: ${moment.label} pictured (${tiles.length} frames)`);
  }
  lines.push(watch.said());
  problems.push(...watch.problems());
  return { lines, problems, moments };
}

/** a frame of him from each view, framed on his hips (the furniture round him in the frame), turned by his facing,
 *  the hero hidden */
function strip(lab: Lab, keeper: Keeper, views: ViewName[], when: string): Tile[] {
  const at = keeper.joints.hips.getWorldPosition(new Vec3());
  const facing = G.player.facing;
  G.player.facing = keeper.root.rotation.y;
  lab.model.root.visible = false;
  const tiles = lab
    .capture(views, { at, distance: DISTANCE })
    .map(tile => ({ ...tile, view: `${when} ${tile.view}` }));
  lab.model.root.visible = true;
  G.player.facing = facing;
  return tiles;
}
