// A display spot picked by a click on the room while the spot dialog shows (ui/screens/curioSpot/spotMarks.ts; from
// Kenneth's review of #1076: "also allow clicking on item/place instead of using arrow buttons"): another spot in
// sight, clear of the panel, is clicked where it stands on the screen, by the mouse's own events, and the dialog must
// show it after. The canary clicks well wide of it, where no spot is within reach: the dialog must stay put, and the
// check read as failed.
import { boxOf, elementUnder, type Lab, type PagePoint } from './lab';
import { G } from '../../../src/state';
import { DISPLAY_SPOTS, type SpotId } from '../../../src/data/decor';
import { curioSpotShown, showSpotAt } from '../../../src/ui/screens/curioSpot/curioSpot';
import { homeToWorld } from '../../../src/world/homeDecor';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { SETTLE, type Findings } from './decorStand';
import { standingSpots } from './standingSpots';

/** how far from the screen's edges and the panel a spot clicked must stand (css px), and how far wide of it the
 *  canary clicks (css px: three times the pick's reach) */
const CLICK_CLEAR = { edge: 40, wide: 132 } as const;

/** Spot `spot` on the screen as the camera stands now (css px), or null behind the camera. */
function onScreen(spot: SpotId): PagePoint | null {
  const ndc = homeToWorld(new Vec3(...DISPLAY_SPOTS[spot].at)).project(G.camera);
  if (ndc.z > 1) return null;
  return { x: ((ndc.x + 1) / 2) * innerWidth, y: ((1 - ndc.y) / 2) * innerHeight };
}

/** A spot other than the one shown, in sight on the room's canvas clear of the panel, and where it is. */
function spotToClick(panelLeft: number): { spot: SpotId; at: PagePoint } | null {
  const shown = curioSpotShown();
  for (const spot of standingSpots()) {
    if (spot === shown) continue;
    const at = onScreen(spot);
    if (!at || at.x < CLICK_CLEAR.edge || at.y < CLICK_CLEAR.edge || at.y > innerHeight - CLICK_CLEAR.edge) continue;
    if (at.x > panelLeft - CLICK_CLEAR.edge) continue;
    // (the room's canvas there, nothing of the UI drawn over it)
    if (!(elementUnder(at.x, at.y) instanceof HTMLCanvasElement)) continue;
    return { spot, at };
  }
  return null;
}

/** A spot clicked in the room with the dialog open: whether the dialog showed it after (`canary`: clicked wide). */
export async function clickRead(lab: Lab, f: Findings, panel: HTMLElement, canary: boolean): Promise<void> {
  const target = spotToClick(boxOf(panel).left);
  if (!target) {
    f.problems.push('click a spot: no other spot in sight clear of the panel to click (nothing read)');
    return;
  }
  const was = curioSpotShown();
  const at = canary ? { x: target.at.x, y: Math.max(4, target.at.y - CLICK_CLEAR.wide) } : target.at;
  await lab.click(at);
  await lab.step(SETTLE);
  const now = curioSpotShown();
  f.lines.push(
    `click a spot: ${target.spot} clicked at ${Math.round(at.x)}, ${Math.round(at.y)} from ${was}; ` +
      `the dialog shows ${now ?? 'nothing'}`
  );
  if (now !== target.spot)
    f.problems.push(`click a spot: clicking ${target.spot} in the room left the dialog on ${now}`);
  // (back on the spot it showed, for the reads after, which frame that one)
  if (was) showSpotAt(was);
  await lab.step(SETTLE);
}
