// A worn item's glow in its rarity's colour, as a look works it out: the kit's (kit.ts), and the clothes' that are cut for
// a hero's grown body (models/person/wornGlow.ts).
export const AURA_WGSL = /* wgsl */ `fn kit_hash(start: vec3f) -> f32 {
  var p = fract(start * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

// a worn item's glow (three's auraTendrils once, line for line): tendrils of light on its surface, drifting
// up on a loop
fn aura_wrap(x: f32, per: f32) -> f32 { return x - per * floor(x / per); }
fn aura_hash(start: vec3f, per: f32) -> f32 { return kit_hash(vec3f(start.x, aura_wrap(start.y, per), start.z)); }
fn aura_noise3(x: vec3f, per: f32) -> f32 {
  let i = floor(x);
  var f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(aura_hash(i, per), aura_hash(i + vec3f(1.0, 0.0, 0.0), per), f.x),
      mix(aura_hash(i + vec3f(0.0, 1.0, 0.0), per), aura_hash(i + vec3f(1.0, 1.0, 0.0), per), f.x), f.y),
    mix(mix(aura_hash(i + vec3f(0.0, 0.0, 1.0), per), aura_hash(i + vec3f(1.0, 0.0, 1.0), per), f.x),
      mix(aura_hash(i + vec3f(0.0, 1.0, 1.0), per), aura_hash(i + vec3f(1.0, 1.0, 1.0), per), f.x), f.y), f.z);
}
fn aura_noise(p: vec3f, w: f32, per: vec2f) -> f32 {
  let s = floor(w);
  var f = fract(w);
  f = f * f * (3.0 - 2.0 * f);
  let s0 = aura_wrap(s, per.y);
  let s1 = aura_wrap(s + 1.0, per.y);
  let slice = vec3f(17.31, 7.0, 11.13);
  return mix(aura_noise3(p + slice * s0, per.x), aura_noise3(p + slice * s1, per.x), f);
}
fn aura_fbm(p: vec3f, w: f32, per: vec2f) -> f32 {
  return aura_noise(p, w, per) * 0.5 + aura_noise(p * 2.0 + 3.7, w * 2.0, per * 2.0) * 0.3
    + aura_noise(p * 4.0 + 9.1, w * 4.0, per * 4.0) * 0.2;
}
fn aura_warp(p: vec3f, w: f32, per: vec2f) -> f32 {
  return aura_noise(p, w, per) * 0.62 + aura_noise(p * 2.0 + 3.7, w * 2.0, per * 2.0) * 0.38;
}
fn aura_tendrils(at: vec3f, c: f32, shape: vec4f, looping: vec4f) -> f32 {
  let p = at * shape.xyx - vec3f(0.0, c * looping.x, 0.0);
  let w = c * looping.y;
  let per = looping.xy;
  let warped = vec2f(aura_warp(p * 0.5, w * 0.5, per * 0.5),
    aura_warp(p * 0.5 + vec3f(5.0, 1.0, 3.0), w * 0.5 + 1.0, per * 0.5));
  let tex = aura_fbm(p + vec3f(warped.x, warped.y, warped.x) * 2.2, w, per);
  let strand = smoothstep(0.0, 1.0, 1.0 - abs(tex - shape.z) / shape.w);
  return looping.z + strand * mix(0.4, 1.0, smoothstep(0.3, 0.5, warped.x));
}
`;
