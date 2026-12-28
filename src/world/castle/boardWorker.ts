// The same complete chess kit a house's worker delivers, isolated from
// the keep's moving fires, actors and stair. Its wood and trim are local.
import { keptOnPage } from '../../core/keptPictures';
import { mapRecipeOf, mapsAsRecipes } from '../../core/textures';
import { LitMaterial, Node } from '../../engine/api/index.ts';
import { gamesTable } from '../chessFurniture';
import { tablesKept } from '../chessTable';
import { pack } from '../roomPack/pack';
import { seatWoods } from '../stool';
import type { Yard } from './kit';

export function boardKit() {
  const M = { oak: new LitMaterial(), timber: new LitMaterial(), pewter: new LitMaterial(), brass: new LitMaterial() };
  const { frame, seat } = seatWoods(M);
  const group = new Node();
  const seats: NonNullable<Yard['seats']> = [], obstacles: Yard['obstacles'] = [];
  gamesTable({ g: group, M, seats, obstacles }, 'castleKeep');
  return { group, seats, obstacles, tables: tablesKept(), frame, seat, trim: M.brass };
}

export async function packBoard(): Promise<void> {
  mapsAsRecipes();
  const kit = boardKit();
  self.postMessage('packing board');
  const { value, transfer } = await pack(kit, canvas => {
    const kept = keptOnPage(canvas);
    return mapRecipeOf(canvas) ?? (kept ? { kept } : null);
  });
  self.postMessage(value, { transfer });
}
