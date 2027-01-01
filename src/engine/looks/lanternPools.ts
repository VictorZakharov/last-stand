// One world-space projection for the street lamps. The road and earth meet
// without a seam, and the ground still takes shadows from the actual lamps.
import { ClampToEdgeWrapping, DataTexture, LinearFilter, RGBAFormat, type Vec3 } from '../api/index.ts';

const SPAN = 112, SIDE = 256, SCALE = SIDE / SPAN, REACH = 2.9;

export class LanternPools {
  private readonly bytes = new Uint8Array(SIDE * SIDE * 4);
  readonly map = new DataTexture(this.bytes, SIDE, SIDE, RGBAFormat);
  night = 0;
  height = 0;

  /** Once at village build, after the street posts have found clear ground. */
  place(lanterns: readonly Vec3[]): void {
    for (const lamp of lanterns) {
      this.height = lamp.y; // All the street lanterns hang at the same height.
      const u = SIDE / 2 + lamp.x * SCALE - 0.5, v = SIDE / 2 + lamp.z * SCALE - 0.5;
      const r = REACH * SCALE;
      for (let y = Math.max(0, Math.ceil(v - r)); y <= Math.min(SIDE - 1, v + r); y++) {
        for (let x = Math.max(0, Math.ceil(u - r)); x <= Math.min(SIDE - 1, u + r); x++) {
          const f = Math.max(0, 1 - ((x - u) ** 2 + (y - v) ** 2) / (r * r));
          const at = (y * SIDE + x) * 4;
          this.bytes[at] = Math.max(this.bytes[at], Math.round(255 * f * f));
          // A separate footprint at lantern height. The reflection samples this with a
          // reflected ray, never at the stone's own position as the ground light does.
          const d2 = ((x - u) ** 2 + (y - v) ** 2) / (SCALE * SCALE);
          this.bytes[at + 1] = Math.max(this.bytes[at + 1], Math.round(255 * Math.exp(-d2 * 4.5)));
          this.bytes[at + 2] = Math.max(this.bytes[at + 2], Math.round(255 * Math.exp(-d2 * 0.78)));
        }
      }
    }
    this.map.minFilter = this.map.magFilter = LinearFilter;
    this.map.wrapS = this.map.wrapT = ClampToEdgeWrapping;
    this.map.generateMipmaps = false;
    this.map.needsUpdate = true;
  }
}

export const LANTERN_POOLS = /* wgsl */ `
fn reflected_lamp(p: vec2f) -> f32 {
  let light = textureSampleLevel(t_extra2, samp, p / ${SPAN.toFixed(1)} + 0.5, 0.0).gb;
  return dot(light, vec2f(0.84, 0.16));
}
fn lantern_wash(p: vec2f, night: f32) -> vec3f {
  if (night <= 0.0) { return vec3f(1.0); }
  let pool = textureSampleLevel(t_extra2, samp, p / ${SPAN.toFixed(1)} + 0.5, 0.0).r;
  // Lift the warm pool at dusk. When the lamp reaches full power its red
  // channel is already bright, so warm it without losing the post's shadow.
  let amber = mix(vec3f(0.64, 0.35, 0.1), vec3f(-0.1, -0.17, -0.32), night);
  return vec3f(1.0) + amber * (night * pool);
}
`;
