// The Hollow Colossus's body on the Brute's rig (a boss that moves as he does): its materials, its pieces from
// sculpts/bosses/colossus/pieces.ts.
import { LitMaterial, Vec2 } from '../../engine/api/index.ts';
import type { createKit } from '../../core/materials';
import { grunge, hammered, leather as leatherMaps, pbrMaterialMaps, rock as rockMaps } from '../../core/textures';
import { crystalRamp } from './form/crystals';
import { glowRamp } from './form/eyes';
import { sculptSteps } from './form/lay';
import type { ColossusRig } from './sculpts/bosses/colossus/rig';
import { Sculpt } from './shapes';

/** What `brute.ts` pulses of it: its heart's light, and its crystals'. */
export interface ColossusBody { heat: LitMaterial; crystal: LitMaterial }

export function* colossusBody(kit: ReturnType<typeof createKit>, rig: ColossusRig): Generator<void, ColossusBody, undefined> {
  const stoneMaps = pbrMaterialMaps(rockMaps(3), 1, 1);
  const dents = pbrMaterialMaps(hammered(), 1, 1);
  const hide = pbrMaterialMaps(leatherMaps(), 1, 1);
  const grain = pbrMaterialMaps(grunge(), 1, 1);
  // (each its colours in its vertex colours)
  const own = { color: 0xffffff, vertexColors: true };
  const stone = kit.std({ ...own, roughness: 0.74, normalMap: stoneMaps.normalMap, normalScale: new Vec2(0.9, 0.9) });
  stone.userData.triplanar = 0.5;
  const iron = kit.std({ ...own, metalness: 0.7, roughness: 0.44, normalMap: dents.normalMap, normalScale: new Vec2(0.1, 0.1) });
  iron.userData.triplanar = 0.5;
  const leather = kit.std({ ...own, roughness: 0.66, normalMap: hide.normalMap, normalScale: new Vec2(0.9, 0.9) });
  leather.userData.triplanar = 0.25;
  const horn = kit.std({ ...own, roughness: 0.42, normalMap: grain.normalMap, normalScale: new Vec2(0.4, 0.4) });
  horn.userData.triplanar = 0.3;
  // (their light read off a ramp by each facet's own strength: form/crystals.ts)
  const lit = { ...own, emissive: 0x9a40ff, emissiveMap: glowRamp() };
  const crystal = kit.std({ ...lit, emissiveMap: crystalRamp(), roughness: 0.5, emissiveIntensity: 2 });
  const heat = kit.std({ ...lit, emissiveMap: crystalRamp(), roughness: 0.2, emissiveIntensity: 4 });
  const eye = kit.std({ ...lit, roughness: 0.25, emissiveIntensity: 1.2 });
  const S = new Sculpt('colossus').glow(crystal).glow(heat).glow(eye);
  yield* sculptSteps(S, 'colossus', rig, { stone, iron, leather, horn, crystal, heat, eye });
  return { heat, crystal };
}
