// The river's bed and its banks, in the village ground's own look (`meadow.ts`): rounded stones of two sizes bedded in
// sand and silt, each its own colour, wet and dark to a hand over the water, giving way to bare earth up the bank.
// Drawn where the ground lies under the village's level, which is the river's cut alone.

/** `shore(s, xz, y)`: the ground's colour, normal and roughness at `xz`, `y` m up (under 0). */
export const SHORE = /* wgsl */ `
fn shore_hash(p: vec2f) -> vec3f {
  let q = fract(p.xyx * vec3f(0.1031, 0.1030, 0.0973));
  let r = q + dot(q, q.yzx + 33.33);
  return fract((r.xxy + r.yzz) * r.zyx);
}
/// The stone at p, cells a unit wide, \`full\` of them holding one: its lean (xy), its height (z; 0: none) and its shade (w).
fn shore_stone(p: vec2f, full: f32) -> vec4f {
  let cell = floor(p);
  var best = vec4f(0.0);
  for (var j = -1; j <= 1; j++) {
    for (var i = -1; i <= 1; i++) {
      let c = cell + vec2f(f32(i), f32(j));
      let h = shore_hash(c);
      if (h.z > full) { continue; }
      let turned = h.x * 6.28;
      let off = p - c - vec2f(0.5) - (h.xy - 0.5) * 0.7;
      let along = vec2f(cos(turned), sin(turned));
      let long = dot(off, along);
      let wide = dot(off, vec2f(-along.y, along.x));
      let size = 0.34 + 0.3 * h.y;
      let d = (long * long + wide * wide * (1.5 + h.x)) / (size * size);
      let high = sqrt(max(0.0, 1.0 - d)) * size;
      if (high > best.z) { best = vec4f(off / size, high, fract(h.x * 7.3 + h.y * 3.1)); }
    }
  }
  return best;
}
fn shore_tone(k: f32) -> vec3f {
  let warm = mix(vec3f(0.125, 0.108, 0.082), vec3f(0.24, 0.205, 0.15), fract(k * 5.7));
  let cold = mix(vec3f(0.075, 0.082, 0.082), vec3f(0.2, 0.205, 0.195), fract(k * 9.1));
  return select(warm, cold, k > 0.45) * select(1.0, 1.55, k > 0.93);
}
fn shore(s: ptr<function, Surface>, xz: vec2f, y: f32) {
  let drift = meadow_noise(xz * 0.9 + 7.0);
  let fine = meadow_noise(xz * 7.0);
  // (how much gravel lies here: all of it in the bed, broken up the bank)
  let gravel = 1.0 - smoothstep(-0.19, -0.06, y + (drift - 0.5) * 0.13);
  let sand = mix(vec3f(0.098, 0.079, 0.052), vec3f(0.165, 0.138, 0.095), drift) * (0.78 + 0.44 * fine);
  let own = (*s).base.rgb;
  var colour = mix(own, sand, smoothstep(0.0, 0.5, gravel));
  var lean = vec2f(0.0);
  let big = shore_stone(xz * 4.4 + drift, 0.34 + 0.36 * drift);
  let small = shore_stone(xz * 12.5 + 31.0, 0.86);
  if (gravel > 0.02) {
    if (small.z > 0.02 && small.w < gravel) {
      colour = shore_tone(small.w) * (0.55 + 1.05 * small.z);
      lean = small.xy * 0.75;
    } else { colour *= 0.72; }
    if (big.z > 0.03 && big.w < gravel * 1.1) {
      let grain = 0.82 + 0.36 * meadow_noise(xz * 22.0 + big.w * 40.0);
      colour = shore_tone(fract(big.w * 3.7 + 0.2)) * grain * (0.5 + 1.0 * big.z);
      // (weed on the stones that never dry)
      let weed = smoothstep(0.5, 0.8, drift + 0.25 * fine) * (1.0 - smoothstep(-0.4, -0.22, y));
      colour = mix(colour, vec3f(0.05, 0.075, 0.024), weed * 0.7);
      lean = big.xy * 0.85;
    }
  }
  let normal = normalize((*s).normal + vec3f(lean.x, 0.0, lean.y));
  (*s).normal = normal;
  // (wet to a hand over the water)
  let wet = 1.0 - smoothstep(-0.17, -0.07, y + (fine - 0.5) * 0.05);
  (*s).base = vec4f(colour * mix(1.0, 0.58, wet), (*s).base.a);
  (*s).roughness = mix((*s).roughness, 0.42, wet * 0.8);
}
`;
