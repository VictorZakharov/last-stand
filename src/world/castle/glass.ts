import { LitMaterial } from '../../engine/api/index.ts';
import { surface } from './surfaceMaps';

/** The leaded windows' material: its picture is its colour and its glow both, so the leads stand dark against the day. */
export function leadedGlass(): LitMaterial {
  const map = surface('lancets');
  return new LitMaterial({ map, emissiveMap: map, color: 0x85796f, roughness: 0.32 });
}
