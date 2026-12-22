// A crust over lava (the Cinder Brute's, `lavaCrust` in core/pbr.ts): what its two looks share, his own (kit.ts) and his
// crowd copies' (swarm.ts). The map's blue says how near a seam a point lies, the mesh's u how open the seams stand there
// (0 as the crust is, 1 wide open, past it all lava, -1 shut). A seam is drawn no thinner than a pixel, dimmer as it's drawn wider than it
// is: thinner, it was averaged away with the map, and from the run's camera he was a black lump with no lava in him.

/** across the gap between two plates (`f2 - f1` in a cell's widths), how far from a seam its light may reach: past it
 *  the map's blue is 0 */
export const SEAM_REACH = 0.5;
/** the plates along a tile's side */
export const PLATES_A_TILE = 5;

/** WGSL: `crust_heat`, how alight a point is (0 to 1), and `crust_light`, its light's share of the crust's colour by that
 *  (its own in a seam's middle, redder and darker to its edges). `width` is how wide the seams stand (as `SEAM_REACH`),
 *  `tiles` a pixel's size in the map's tiles. */
export const CRUST_WGSL = /* wgsl */ `
fn crust_heat(near_seam: f32, width: f32, open: f32, tiles: f32) -> vec2f {
  let own = mix(width, select(0.002, 0.34, open > 0.0), min(abs(open), 1.0)) + max(open - 1.0, 0.0) * 1.7;
  let seen = max(min(tiles * ${(PLATES_A_TILE * 1.05).toFixed(1)}, 0.24), own);
  let share = seen / ${SEAM_REACH.toFixed(2)};
  return vec2f(clamp((near_seam - 1.0 + share) / share, 0.0, 1.0), pow(own / seen, 0.62));
}
fn crust_light(heat: vec2f) -> vec3f {
  let h = heat.x;
  return vec3f(h * (1.5 - 0.5 * h), h * h, h * h * h) * heat.y;
}
`;
