// What the ranger's outfit (people/ranger.outfit.bin, cut on his grown body) is told by the gear he wears and the colour he's
// dyed in: with no coat piece on, the coat alone, no fern sewn on it; its pauldron and gilding by its rank; bare hands with none.
import type { Dye } from './dye';

const COAT = '#303f2d', INSET = '#14282c', GILT = '#9a7539', BRIGHT = '#c79a45';
/** `chest`, `hands`: the rank of what's worn there (0 common), -1 with nothing on. As text, one for one with how he looks. */
export function rangerOutfit(chest: number, hands: number, dye: Dye): string | undefined {
  const without = [...(chest < 0 ? ['mantle', 'armband', 'badge'] : []), ...(hands < 0 ? ['bracers', 'gloves'] : [])];
  const coat = dye.cut(COAT), inset = dye.cut(INSET), told: Record<string, Record<string, unknown>> = {};
  const say = (cut: string, settings: Record<string, unknown>): void => { told[cut] = { ...told[cut], ...settings }; };
  if (coat !== COAT) say('coat', { colour: coat, inset_colour: inset });
  if (chest < 1) say('mantle', { layers: 1 });
  if (chest >= 3) say('mantle', { layers: 3 });
  if (chest >= 4) { say('coat', { piping: BRIGHT }); say('armband', { colour: BRIGHT }); say('mantle', { trim: GILT }); }
  if (hands >= 4) say('bracers', { trim: BRIGHT });
  for (const name of without) delete told[name];
  return without.length || Object.keys(told).length ? JSON.stringify({ without, with: told }) : undefined;
}
