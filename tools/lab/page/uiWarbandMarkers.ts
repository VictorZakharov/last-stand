// Where a Versus ghost's edge markers stand (`uiWarband.ts`): one for each foe out of sight, or shared by a few of its
// kind, each in the window and clear of the minimap, its objectives, the cards at the foot and the line over them.
import { inSight, pointersShown } from '../../../src/ui/screens/warband/pointers';
import type { Enemy } from '../../../src/entities/enemy';
import { minimapDrawn } from '../../../src/ui/minimapColumn';
import { waveBadgeShown } from '../../../src/ui/waveBadge';
import type { Found } from './uiKit';
import { boxOf } from './lab';

/** how far a marker reaches from its middle at the least (css px) */
export const MARKER_REACH = 20;
/** what a foe with no marker is said to have */
export const NO_MARKER = 'has no marker';

/** Whether a marker with its middle at `x`, `y` lies on `box`. */
const overlaps = (box: DOMRect, x: number, y: number): boolean => x > box.left - MARKER_REACH
  && x < box.right + MARKER_REACH && y > box.top - MARKER_REACH && y < box.bottom + MARKER_REACH;

/** Each of `foes` out of sight marked, and every marker where nothing else is. */
export function markersPlaced(foes: readonly Enemy[], found: Found): void {
  const wrong = (what: string): void => { found.problems.push(`warband: ${what}`); };
  const markers = pointersShown();
  const away = foes.filter((foe) => foe.alive && !inSight(foe));
  const stood = markers.reduce((sum, marker) => sum + marker.count, 0);
  found.lines.push(`warband: ${away.length} foes off the screen, ${markers.length} markers for ${stood}`);
  if (!away.length) wrong('no foe stood off the screen to be pointed at');
  if (stood > away.length) wrong('a foe in plain sight has a marker');
  if (stood < away.length) wrong(`a foe off the screen ${NO_MARKER}`);
  const kept = [...document.querySelectorAll('#warband .wb-card, #versus-bar .vs-what')].map((one) => boxOf(one));
  const drawn = minimapDrawn();
  if (!drawn?.box) wrong('no minimap drawn to keep the markers off');
  const map = drawn?.box;
  const badge = waveBadgeShown()?.box;
  if (badge) kept.push(new DOMRect(badge.x, badge.y, badge.w, badge.h));
  for (const { x, y } of markers) {
    const under = map && x > map.x && x < map.x + map.w && y > map.y && y < drawn.foot;
    if (under) wrong('a marker lay on the minimap or its objectives');
    if (kept.some((box) => overlaps(box, x, y))) wrong('a marker lay on the cards, their line or the wave\'s badge');
    if (x < 0 || x > innerWidth || y < 0 || y > innerHeight) wrong('a marker lay off the screen');
  }
}
