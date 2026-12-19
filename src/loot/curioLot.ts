// The shop and the saves service deal the same four curios each day.
import { DECOR, SHOP_SPOT_DEFS, SHOP_SPOTS, WARES, type DecorId } from '../data/decor.ts';
import { mulberry } from '../util.ts';

const DAY_SEED = 0x6f646f;

/** Space large models evenly through one shuffled circuit. Reserving both wide displays for them
 *  every day used to give a handful of models half the shop. Any piece fits a wide display. */
function rotation(): DecorId[] {
  const draw = mulberry(DAY_SEED);
  const large = WARES.filter(id => DECOR[id].grand);
  const small = WARES.filter(id => !DECOR[id].grand);
  const count = large.length;
  const through = (i: number) => Math.floor(i * count / WARES.length);
  return WARES.map((_, i) => {
    const pool = through(i + 1) > through(i) ? large : small;
    return pool.splice(Math.floor(draw() * pool.length), 1)[0];
  });
}

const catalogue = rotation();

/** Deal consecutive entries, including across the wrap. Swap a large piece off a narrow stand
 *  onto whichever wide display is free. Sold spots keep the same index all day. */
export function stockOf(day: number): DecorId[] {
  const start = (day * SHOP_SPOTS % catalogue.length + catalogue.length) % catalogue.length;
  const lot = SHOP_SPOT_DEFS.map((_, i) => catalogue[(start + i) % catalogue.length]);
  for (const [i, spot] of SHOP_SPOT_DEFS.entries()) {
    if (spot.grand || !DECOR[lot[i]].grand) continue;
    const wide = SHOP_SPOT_DEFS.findIndex((s, j) => s.grand && !DECOR[lot[j]].grand);
    if (wide >= 0) [lot[i], lot[wide]] = [lot[wide], lot[i]];
  }
  return lot;
}
