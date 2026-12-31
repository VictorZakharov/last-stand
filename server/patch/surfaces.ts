// The arena's material decides whether a triangle stops a body or a shot (wall.ts).
// The room has no stage to watch for colour, texture, shader or lighting changes.
import { FrontSide, NormalBlending } from '../../src/engine/api/material/constants.ts';
import type { Material as Drawn } from '../../src/engine/api/material/index.ts';
import { Node } from '../../src/engine/api/scene/node.ts';
import { Vec2 } from '../../src/engine/api/math/vec2.ts';
import { Color } from '../../src/engine/api/math/color.ts';

export * from '../../src/engine/api/material/constants.ts';
export const noteChanged: typeof import('../../src/engine/api/material/index.ts').noteChanged = () => {};

type Surface = Pick<Drawn, 'side' | 'transparent' | 'blending' | 'alphaTest'>;

export class Material implements Surface {
  side: Surface['side'] = FrontSide;
  blending: Surface['blending'] = NormalBlending;
  transparent = false;
  alphaTest = 0;
  userData = {};
  constructor(options?: Partial<Surface>) {
    if (options) {
      this.side = options.side ?? this.side;
      this.blending = options.blending ?? this.blending;
      this.transparent = options.transparent ?? false;
      this.alphaTest = options.alphaTest ?? 0;
    }
  }
  clone() { return new Material(this); }
  dispose() {}
}

// A few effects still advance their own uniforms while stepping a combat callback.
// Keep these objects distinct, including across a checkpoint (freeze.ts).
export class LookMaterial extends Material {
  uniforms;
  constructor(options?: Partial<Surface> & { uniforms?: object }) {
    super(options);
    this.uniforms = options?.uniforms ?? {};
  }
}

export class Texture {
  dispose() {}
}

export { Material as LitMaterial, Material as UnlitMaterial, Material as LineMaterial, Material as PointsMaterial,
  Material as SpriteMaterial, Material as SpotMaterial, Texture as CanvasTexture, Texture as DataTexture };

export class PointLight extends Node {
  color = new Color();
  shadow = { mapSize: new Vec2(), camera: {} };
  dispose() {}
}

// The unseeing camera in headless/fight.ts is only read for its position.
// OrthoCamera stands in for the unused pass camera in the renderer swap.
export { Node as Camera, Node as OrthoCamera, Node as PerspectiveCamera };
export { Node as Light, Node as AmbientLight, Node as HemisphereLight, Node as DirectionalLight,
  Node as LightShadow, Node as DirectionalLightShadow, Node as PointLightShadow };
