// The highest surface under open sky, in centimetres (rg), hollows in the cobbles (b)
// and open water (a). The paving and the drops must agree on where a puddle ends.
import { ClampToEdgeWrapping, DataTexture, LinearFilter, RGBAFormat, type Material } from '../api/index.ts';
import { lookOf, movedByNumbers, rustLook, rustShader } from '../custom';
import { clamp, smooth } from '../../util';

export const RAIN_SPAN = 96, RAIN_SCALE = 8, RAIN_SIDE = RAIN_SPAN * RAIN_SCALE;
const SHORE = 0.812, DEEP = 0.857, RISE = 0.316, FIRST = 0.18;
export class RainField {
  readonly bytes = new Uint8Array(RAIN_SIDE * RAIN_SIDE * 4);
  readonly map = new DataTexture(this.bytes, RAIN_SIDE, RAIN_SIDE, RGBAFormat);
  wet = 0;
  pooled = 0;
  /** The two latest boot waves, in world metres and seconds. */
  readonly waves = new Float32Array(8);

  /** Same texel centres and linear filtering as rain_at. Average across a boot's contact patch
   *  in the caller. Individual stones in the shader add their own fine relief. */
  poolAt(x: number, z: number): number {
    if (!this.pooled) return 0;
    const u = x * RAIN_SCALE + RAIN_SIDE / 2 - 0.5, v = z * RAIN_SCALE + RAIN_SIDE / 2 - 0.5;
    const i = Math.floor(u), j = Math.floor(v);
    if (i < 0 || j < 0 || i >= RAIN_SIDE - 1 || j >= RAIN_SIDE - 1) return 0;
    const a = 4 * (j * RAIN_SIDE + i) + 2, b = a + RAIN_SIDE * 4;
    const dx = u - i, dz = v - j, data = this.bytes;
    const depth = ((data[a] * (1 - dx) + data[a + 4] * dx) * (1 - dz)
      + (data[b] * (1 - dx) + data[b + 4] * dx) * dz) / 255;
    return smooth(clamp((depth + this.pooled * RISE - SHORE) / (DEEP - SHORE), 0, 1))
      * smooth(Math.min(1, this.pooled / FIRST));
  }
  constructor() {
    this.map.wrapS = this.map.wrapT = ClampToEdgeWrapping;
    this.map.magFilter = this.map.minFilter = LinearFilter;
    this.map.generateMipmaps = false;
  }
}

export const rainContact = (map: string) => /* wgsl */ `
fn rain_cell(p: vec2f) -> vec4f {
  let uv = clamp(p / ${RAIN_SPAN}.0 + 0.5, vec2f(0.0), vec2f(0.99999));
  let centre = (floor(uv * ${RAIN_SIDE}.0) + 0.5) / ${RAIN_SIDE}.0;
  return textureSampleLevel(${map}, samp, centre, 0.0);
}
fn rain_height(cell: vec4f) -> f32 {
  return dot(cell.rg, vec2f(2.55, 652.8));
}
fn rain_at(p: vec2f) -> vec3f {
  let cell = rain_cell(p);
  return vec3f(rain_height(cell), textureSampleLevel(${map}, samp, p / ${RAIN_SPAN}.0 + 0.5, 0.0).b, cell.a);
}
fn water_depth(depth: f32, amount: f32) -> f32 {
  return depth + amount * ${RISE} - ${SHORE};
}
fn pooled(depth: f32, amount: f32) -> f32 {
  return smoothstep(0.0, ${DEEP} - ${SHORE}, water_depth(depth, amount)) * smoothstep(0.0, ${FIRST}, amount);
}
`;

const damp = rustShader({
  name: 'rain-on-props',
  hooks: rainContact('t_extra0') + /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {}
fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  if (m.c[0].x > 0.0) {
    let above = rain_at(in.world.xz).x - in.world.y;
    // A little run-off down the sides. The underside of a seat or a table stays dry.
    let up = clamp(0.27 + 0.83 * in.normal.y, 0.0, 1.0);
    let wet = m.c[0].x * up * (1.0 - smoothstep(0.07, 0.34, above));
    (*s).base = vec4f((*s).base.rgb * (1.0 - m.c[0].y * wet), (*s).base.a);
    (*s).roughness = mix((*s).roughness, 0.43, 0.72 * wet);
    (*s).specular *= 1.0 - 0.4 * wet;
  }
  return true;
}
`,
});

/** Opt in the outdoor finishes alone. Keep cutouts, glass, light sources and bespoke looks intact. */
export function rainFinish(field: RainField, absorb: number, ...materials: Material[]): void {
  for (const m of materials) {
    if (lookOf(m) || !m.depthWrite || m.alphaTest > 0) continue;
    rustLook(m, movedByNumbers({
      shader: damp, maps: [field.map], casts: true, numbersUsed: 2,
      numbers(out) { out[0] = field.wet; out[1] = absorb; },
    }));
  }
}
