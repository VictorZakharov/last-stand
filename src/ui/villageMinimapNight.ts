// The village's minimap by night (from the owner: "minimap needs to account for time of day and show night version
// of it too... with street lights etc"): the plan dimmed to a moonlit blue, then the light of the street lamps and
// the campfire laid over it warm (not the cottages' windows nor the hall's torches: from the owner, the windows'
// "look like cars" and the torches "are not that bright"), as each lights the village at night. The
// plan is kept by day and by night, each a picture of its own (villageMinimap.ts), the night's laid over the day's by
// how far into the night the hour is, in steps: the map is painted again as a step goes by, never each frame.
import { CAMPFIRE } from '../data/village';
import { G } from '../state';

/** how finely the night's share is followed: the map is painted again once a step goes by (an evening's light
 *  fades over minutes, so a step comes every few seconds at most) */
const NIGHT_STEPS = 16;
/** the moonlit night the plan is dimmed to: each colour multiplied by this (its blue kept most, as the game's night
 *  is a bright moonlit one) */
export const MOONLIT = 'rgb(86,98,146)';
/** the lights laid over the night's plan: each one's warm colour, how far its pool reaches (m) and how bright its
 *  middle is (0 to 1), and the flame's own spot (m) */
export const LIGHTS = {
  lamp: { colour: [255, 184, 112], reach: 4.6, strength: 0.62, flame: 0.28 },
  fire: { colour: [255, 140, 60], reach: 5.2, strength: 0.7, flame: 0 },
} as const;

/** One kind of light the night's plan shows. */
type Light = (typeof LIGHTS)[keyof typeof LIGHTS];

/** How far into the night the village's hour is, in the minimap's steps: 0 by day, 1 by night. */
export function minimapNight(): number {
  const night = G.arena?.village?.night ?? 0;
  return Math.round(night * NIGHT_STEPS) / NIGHT_STEPS;
}

/** The plan drawn on `c` dimmed to the night's, over `cover` m round its middle at `s` px a metre. */
export function dimForNight(c: CanvasRenderingContext2D, s: number, cover: number): void {
  c.save();
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = MOONLIT;
  c.fillRect(-cover * s, -cover * s, cover * 2 * s, cover * 2 * s);
  c.restore();
}

/** A light's pool at (x, z), added onto what's under it, its flame a bright spot in its middle. */
function pool(c: CanvasRenderingContext2D, s: number, x: number, z: number, light: Light): void {
  const [r, g, b] = light.colour;
  const reach = Math.max(2, light.reach * s);
  const glow = c.createRadialGradient(x * s, z * s, 0, x * s, z * s, reach);
  glow.addColorStop(0, `rgba(${r},${g},${b},${light.strength})`);
  glow.addColorStop(0.35, `rgba(${r},${g},${b},${light.strength * 0.45})`);
  glow.addColorStop(1, `rgba(${r},${g},${b},0)`);
  c.fillStyle = glow;
  c.fillRect(x * s - reach, z * s - reach, reach * 2, reach * 2);
  if (light.flame <= 0) return;
  c.fillStyle = 'rgba(255,236,196,.95)';
  c.beginPath();
  c.arc(x * s, z * s, Math.max(0.8, light.flame * s), 0, Math.PI * 2);
  c.fill();
}

/** The night's lights over the plan on `c`, `s` px a metre: the street lamps and the campfire, each added onto
 *  the plan. */
export function lightTheNight(c: CanvasRenderingContext2D, s: number): void {
  c.save();
  c.globalCompositeOperation = 'lighter';
  pool(c, s, CAMPFIRE[0], CAMPFIRE[1], LIGHTS.fire);
  const village = G.arena?.village;
  for (const lamp of village?.lanterns ?? []) pool(c, s, lamp.x, lamp.z, LIGHTS.lamp);
  c.restore();
}
