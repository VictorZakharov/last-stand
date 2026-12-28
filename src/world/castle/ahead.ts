// The castle's folk's heads made ahead of them (folk.ts `readyFolk`): each is a worker's, so a few are made side by side
// off the page, the ward's as the hero comes by its arch (world/roomLives/castle.ts) and the keep's as he
// approaches it (life.ts), in the order they're stood.
import { readyMap } from '../../core/textures';
import { CASTLE_FOLK, CASTLE_HANDS, type CastleSpeaker, type Livery } from '../../data/castle';
import { GARDEN_FOLK } from '../../data/castleGarden';
import { KEEP_FOLK, KEEP_HANDS } from '../../data/castleKeep';
import { readyFolk } from './folk';
import { marbleAhead } from './marble';
import { paintAhead } from './surfaceMaps';

/** Leave room for the scenery, paint, ground and clothes workers that run during the walk. */
const atOnce = (): number => Math.min(4, Math.max(2, Math.floor(((navigator.hardwareConcurrency || 4) - 4) / 2)));

async function made(ids: readonly (CastleSpeaker | Livery)[]): Promise<void> {
  const left = [...new Set(ids)];
  const next = async (_: unknown, lane: number): Promise<void> => {
    // Spread the first module loads across the walk. Refill each lane immediately thereafter.
    if (lane) await new Promise<void>((resolve) => setTimeout(resolve, lane * 100));
    for (let id = left.shift(); id; id = left.shift()) await readyFolk(id);
  };
  await Promise.all(Array.from({ length: atOnce() }, next));
}

let ward: Promise<void> | null = null;
let keep: Promise<void> | null = null;
/** The maps both places wear and no other does, each a worker's: the joiners' carvings, the walls' dressed stone, and the
 *  slabs of the towers' tops and the keep's floors. */
export const stoneAhead = (): Promise<unknown> => (
  Promise.all([readyMap('carving'), readyMap('castleStone', 'courses'), readyMap('castleStone', 'slabs')]));

/** The ward's folk's heads begun, once, and its maps. */
export function wardAhead(): Promise<void> {
  void stoneAhead();
  void marbleAhead();
  void paintAhead();
  if (!ward) {
    // The receiving crew also wear two portraits shared with the keep.
    // Avoid waiting for the indoor queue after the driver is seated.
    ward = made([...CASTLE_HANDS.map(({ livery }) => livery), ...[...CASTLE_FOLK, ...GARDEN_FOLK].map(({ id }) => id),
      'quartermaster', 'chronicler']);
    void ward.catch(() => { ward = null; });
  }
  return ward;
}
/** The keep's folk's heads begun, once, and its maps before them: asked for as the keep was built, its floor's waited 4 s
 *  behind the heads. A direct entrance into the keep (e.g. in the studio) needs only its own folk. */
export function keepAhead(): Promise<void> {
  void stoneAhead();
  // (after the ward's where those are begun: the lab's boot, which readies every room at once, made both places' side by
  // side, and with every other room's workers Chrome refused their files, `ERR_INSUFFICIENT_RESOURCES`)
  if (!keep) {
    keep = (ward ?? Promise.resolve())
      .then(() => made([...KEEP_HANDS.map(({ livery }) => livery), ...KEEP_FOLK.map(({ id }) => id)]));
    void keep.catch(() => { keep = null; });
  }
  return keep;
}
