import { LitMaterial } from '../../engine/api/index.ts';
import { surface } from './surfaceMaps';

/** The leaded windows' material: its picture is its colour and its glow both, so the leads stand dark against the day. */
export const leadedGlass = (): LitMaterial => leaded('lancets');
/** The hall's rose, in the same glass (roseGlass.ts). */
export const roseWindow = (): LitMaterial => leaded('rose');

function leaded(kind: 'lancets' | 'rose'): LitMaterial {
  const map = surface(kind);
  return new LitMaterial({ map, emissiveMap: map, color: 0x85796f, roughness: 0.32 });
}
