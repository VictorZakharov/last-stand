// The hero's hands up close through a cutscene (round 23, Kenneth: "his right hand was not relaxed, like he was still
// holding the staff which was not even there"): at each moment asked, the cutscene held there, the free camera put
// before his chest and turned on his hands, the frame pictured as the player's screen shows it; and the hands' pose
// read as drawn: how far each one's fingers curl (the mean of their joints' turns, rad), so a grip left on a hand
// whose weapon is put away reads as one.
import type { Lab, Pictured } from './lab';
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { freeCamOn, placeFreeCam, setFreeCam } from '../../../src/dev/freeCam';

/** A moment to picture: when on the cutscene (s), and its name. */
export interface HandMoment { at: number; name: string }

/** how far before his chest the camera stands (m) and how far to his right of his middle (m) */
const CLOSE = { before: 0.95, right: 0.25, up: 0.05 } as const;
/** the most a relaxed hand's fingers curl (rad, their joints' mean): a grip round a staff's shaft reads about 1.2 */
export const RELAXED_CURL = 0.75;

/** How far each hand's fingers curl as drawn (rad, the mean of every finger joint's turn), or null with no hands. */
export function curlOf(): { L: number; R: number } | null {
  const hands = G.player.model.hands;
  if (!hands) return null;
  const mean = (side: 'L' | 'R'): number => {
    const turns = hands[side].f.flatMap((finger) => finger.j.map((joint) => Math.abs(joint.rotation.x)));
    return turns.reduce((sum, turn) => sum + turn, 0) / turns.length;
  };
  return { L: mean('L'), R: mean('R') };
}

/** The camera before his chest, turned on his hands. */
function aimAtHands(): void {
  const p = G.player, f = p.facing, fx = Math.sin(f), fz = Math.cos(f);
  const hand = p.model.joints?.handR?.getWorldPosition(new Vec3()) ?? p.pos.clone().setY(p.pos.y + 1.1);
  const chest = p.model.joints?.chest?.getWorldPosition(new Vec3()) ?? p.pos.clone().setY(p.pos.y + 1.3);
  const at = hand.clone().lerp(chest, 0.35);
  const eye = new Vec3(
    at.x + fx * CLOSE.before - fz * CLOSE.right,
    at.y + CLOSE.up,
    at.z + fz * CLOSE.before + fx * CLOSE.right
  );
  const dx = at.x - eye.x,
    dy = at.y - eye.y,
    dz = at.z - eye.z;
  placeFreeCam(eye, Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz)));
}

/**
 * His hands pictured close at each of `moments`, the cutscene held there by `hold` (the free camera on, the game
 * frozen meanwhile), each with its fingers' curl beside it; a right hand curled past `RELAXED_CURL` while posed by a
 * cutscene is a problem (a grip round nothing).
 */
export async function handsClose(lab: Lab, label: string, moments: readonly HandMoment[], hold: (t: number) => void,
  lines: string[], problems: string[]): Promise<Pictured[]> {
  const shots: Pictured[] = [];
  for (const moment of moments) {
    hold(moment.at);
    await lab.step(60);
    const curl = curlOf();
    const said = curl ? `left ${curl.L.toFixed(2)}, right ${curl.R.toFixed(2)} rad` : 'no hands';
    lines.push(`  hands at ${moment.at} s (${moment.name}): fingers curled ${said}`);
    if (curl && curl.R > RELAXED_CURL)
      problems.push(`${moment.name}: his right hand is curled shut (${curl.R.toFixed(2)})`);
    setFreeCam(true);
    if (!freeCamOn()) throw new Error('lab: the free camera never came on (a dev build has it)');
    try {
      aimAtHands();
      await lab.step(4);
      shots.push(
        await lab.screen(`${label}-hands-${moment.name}`, [`his hands at ${moment.at} s (${moment.name}): ${said}`])
      );
    } finally {
      setFreeCam(false);
    }
    await lab.step(2);
  }
  return shots;
}
