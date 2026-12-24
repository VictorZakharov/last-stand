// `lab stillrooms`, the stone under the hall's brazier at each quality level. The brazier's bowl hides the fire from
// the slabs it stands on: at High by its shadow's map in the frame's loop, at the plain levels by the shadow baked
// with its light (src/engine/stillRooms.ts). Baked through everything, the slabs were lit there and dark at High. The
// slabs' tops are read at spots round the foot, on the side towards the camera, so the foot hides none of them; each
// level is held to High as `lab light --levels` holds a frame. The moment stands still and the eye's adaptation is
// held from level to level. The canary bakes the light with no shadow, which must read as a level too bright.
import type { Lab, Pictured, Report } from './lab';
import { Vec3, type PointLight } from '../../../src/engine/api';
import { G } from '../../../src/state';
import * as quality from '../../../src/core/quality';
import { frameRect, render } from '../../../src/core/renderer';
import { shownPointLights } from '../../../src/core/webgpu';
import { RUST } from '../../../src/engine';
import { drawnWhole } from './gpuTurns';
import { levelDrawn } from './levelDrawn';
import { webGpuPixels } from './pixels';

/** the levels read, High first: what the others are held to */
const LEVELS = ['high', 'low', 'verylow'] as const;
type Level = typeof LEVELS[number];
/** the slabs' tops under a brazier's light: how far under it each lies (m), and how far out it is read, past the
 *  foot and short of its edge (`buildBrazier`, src/world/crypt.ts) */
const TOPS = [{ under: 2.1, out: [0.45, 0.6, 0.75] }, { under: 2.36, out: [1.0, 1.1] }];
/** the ways round the foot a top is read, off the camera's (degrees) */
const ROUND = [-40, -20, 0, 20, 40];
/** how far across the screen its panel begins, a share of it */
const PANEL_FROM = 0.76;
/** half the side of the square of pixels read at a spot, css px */
const SPOT = 2;
/** how many times High's light a level's may be, or High's its (`LEVEL_BRIGHTER` in light.ts), and the slack for what
 *  is dark, a share of white */
const LEVEL_OFF = 1.12;
const SLACK = 0.004;
/** the picture round the brazier, css px a metre of its height on the screen: how far it reaches each way */
const PICTURED_M = { across: 1.7, up: 1.4, down: 2.6 };

/** Where a point of the world falls on the page, css px. */
function onPage(point: Vec3): { x: number; y: number } {
  const at = point.clone().project(G.camera);
  return { x: (at.x * 0.5 + 0.5) * innerWidth, y: (0.5 - at.y * 0.5) * innerHeight };
}

/** The hall's light that casts whose slabs are all in view, clear of the screen's panel: which of its two braziers
 *  is turns on the hero in focus. */
function brazierInView(): PointLight {
  const seen = ({ x, y }: { x: number; y: number }): boolean =>
    x > SPOT && x < innerWidth * PANEL_FROM && y > SPOT && y < innerHeight - SPOT;
  const casting = shownPointLights().filter((light) => light.castShadow);
  const found = casting.find((light) => spotsUnder(light).every((spot) => seen(onPage(spot))));
  if (!found) throw new Error(`stillrooms: no slabs in view under any of the ${casting.length} lights that cast`);
  return found;
}

/** The spots of the slabs' tops round `light`'s foot, on the camera's side of it. */
function spotsUnder(light: PointLight): Vec3[] {
  const hung = light.getWorldPosition(new Vec3());
  const towards = Math.atan2(G.camera.position.x - hung.x, G.camera.position.z - hung.z);
  return TOPS.flatMap(({ under, out }) => out.flatMap((far) => ROUND.map((off) => {
    const way = towards + (off * Math.PI) / 180;
    return new Vec3(hung.x + Math.sin(way) * far, hung.y - under, hung.z + Math.cos(way) * far);
  })));
}

/** An sRGB channel's light, both 0 to 1. */
const lightOf = (share: number): number => (share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4);

/** The mean light of the frame as last drawn at `spots`, a share of white. */
function lightAt(spots: readonly Vec3[]): number {
  const ratio = frameRect().width / innerWidth;
  let sum = 0;
  let pixels = 0;
  for (const spot of spots) {
    const { x, y } = onPage(spot);
    const side = SPOT * 2 * ratio;
    const { data } = webGpuPixels({ left: (x - SPOT) * ratio, top: (y - SPOT) * ratio, width: side, height: side });
    for (let at = 0; at < data.length; at += 4) {
      const [red, green, blue] = [data[at], data[at + 1], data[at + 2]].map((byte) => lightOf(byte / 255));
      sum += 0.2126 * red + 0.7152 * green + 0.0722 * blue;
      pixels++;
    }
  }
  return sum / pixels;
}

/** The brazier as the player sees it at the level drawn now. */
async function pictured(lab: Lab, light: PointLight, label: string): Promise<Pictured> {
  const hung = light.getWorldPosition(new Vec3());
  const middle = onPage(hung);
  const metre = Math.abs(onPage(hung.clone().add(new Vec3(0, -1, 0))).y - middle.y);
  return lab.screenNow(label, [], {
    x: Math.max(0, middle.x - metre * PICTURED_M.across),
    y: Math.max(0, middle.y - metre * PICTURED_M.up),
    width: metre * PICTURED_M.across * 2,
    height: metre * (PICTURED_M.up + PICTURED_M.down),
  });
}

/** the most frames the lights' shadows are given to be drawn, one light a frame */
const SHADOW_FRAMES = 100;

/** `level` put to use and drawn whole, its lights baked and their shadows drawn. */
async function useLevel(lab: Lab, level: Level): Promise<void> {
  quality.useQuality(level);
  await levelDrawn(lab);
  for (let frame = 0; RUST.bridge?.lampShadowsNow().waiting; frame++) {
    if (frame > SHADOW_FRAMES) throw new Error('stillrooms: the lights\' shadows never came to be drawn');
    render();
  }
  await drawnWhole(render);
  render();
}

/** Whether `light` lies further from High's than a level's may. */
const isOff = (light: number, high: number): boolean =>
  light > high * LEVEL_OFF + SLACK || light < high / LEVEL_OFF - SLACK;

/** The slabs under the brazier read at every level, each held to High and pictured; `canary`, with Very low's bake
 *  given no shadow after, which must read as off. */
export async function stonesByLevel(lab: Lab, canary: boolean): Promise<Report> {
  const light = brazierInView();
  const spots = spotsUnder(light);
  const lines = [`  the slabs under the brazier, ${spots.length} spots of their tops, a share of white:`];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  let high = 0;
  for (const level of LEVELS) {
    await useLevel(lab, level);
    const lit = lightAt(spots);
    if (level === 'high') high = lit;
    const off = isOff(lit, high);
    const against = level === 'high' ? '' : `, x${(lit / high).toFixed(2)} of High's`;
    lines.push(`    ${level}: ${lit.toFixed(4)}${against}`);
    if (off) {
      problems.push(`the slabs under the brazier read ${lit.toFixed(4)} at ${level}, ${high.toFixed(4)} at High`);
    }
    moments.push(await pictured(lab, light, `brazier ${level}`));
  }
  if (!canary) return { text: lines.join('\n'), problems, moments };
  const kept = RUST.tune.cacheShadows;
  RUST.tune.cacheShadows = 0;
  try {
    await useLevel(lab, 'verylow');
    const lit = lightAt(spots);
    const said = isOff(lit, high) ? 'caught' : 'MISSED';
    lines.push(`    canary: verylow's light baked with no shadow: ${lit.toFixed(4)}, ${said}`);
    if (said === 'MISSED') problems.push('canary: a light baked with no shadow was not caught by the slabs under it');
  } finally {
    RUST.tune.cacheShadows = kept;
  }
  return { text: lines.join('\n'), problems, moments };
}
