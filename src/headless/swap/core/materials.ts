// The material kit, for the fight with nothing drawn: every kit's every material the one plain material, its looks
// and shade as the kit gives them (what the fight's code reads of a material), and each kit's own uniforms (`u`, which
// a foe's code writes as it dies, freezes or is struck). Built whole, each foe made ten materials of its own, each with
// its shader's hook and uniforms: some 150 of a Thornling's 300 KB, in every room. The rest is the kit's own.
import { Color, LitMaterial, Material, Vec3, Vec4 } from '../../../engine/api/index.ts';
import type * as Real from '../../../core/materials';

export {
  additive, gearGlow, ITEM_GLOW, itemGlowUniforms, kitCopy, NEAR_GLOW, nearGlow, ownAura,
  sameLooks, setGearGlow, setGearGlowByLevel, SHINE, tickItemGlow, type KitLooks,
} from '../../../core/materials';

type Kit = ReturnType<typeof Real.createKit>;

/** The one material every kit hands out: never drawn, so never compiled, its looks the first kit's. */
let shared: LitMaterial | null = null;

function sharedFor(u: Kit['u']): LitMaterial {
  if (shared) return shared;
  shared = new LitMaterial();
  const shade = { value: new Vec4() };
  shared.userData.shade = shade;
  const looks: Real.KitLooks = {
    u, near: { value: 0 }, rim: { value: new Color(0) }, shade,
    aura: { value: new Color(0) }, hair: { value: new Vec3() }, hairTinted: false,
  };
  Object.defineProperty(shared, 'kitLooks', { value: looks, configurable: true });
  return shared;
}

export const createKit: typeof Real.createKit = (edgeColor = 0x66ffcc) => {
  const u: Kit['u'] = {
    uDissolve: { value: 0 },
    uFrozen: { value: 0 },
    uChar: { value: 0 },
    uHit: { value: 0 },
    uEdge: { value: new Color(edgeColor).multiplyScalar(3) },
    uShine: { value: 0 },
    uWound: { value: new Vec4() },
  };
  const material = sharedFor(u);
  const mats: Material[] = [material];
  return {
    u,
    mats,
    std: () => material,
    phys: () => material as unknown as LitMaterial,
    rim: () => material,
    face: () => material,
    glow: () => material,
    dispose: () => undefined,
  };
};
