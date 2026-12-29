// The minimap's still pictures (`minimapGpu.ts` lays them): the place's map, turned with the camera and zoomed round
// the point it's painted at (`minimapZoom.ts`), and over it the rim's shade and the compass, which stay put as the
// map pans. Painted apart so the map can be painted a margin larger than the round and slid under it as the hero
// walks, painted again only once it has slid that far: painted where he stood every frame, walking zoomed in would
// paint and send it 30 times a second.
import type { RoomId } from '../data/houses';
import type { PlaceMap } from '../world/placeMap';
import { drawArenaOnMinimap } from './minimapArena';
import { drawPlaceOnMinimap } from './placeMinimap';
import { drawRoomOnMinimap } from './roomMinimap';
import { drawVillageOnMinimap } from './villageMinimap';

/** the minimap's own width, its pictures' units (as `<canvas id="minimap">` has it) */
export const REF_W = 200;

/** the compass's gold: its marks (the sculpted bezel is its ring, `minimapBezel.ts`) */
const COMPASS = 'rgba(222,182,104,.9)';

/** The compass round the rim, in px of the minimap's 200, turned with the map: a gold arrowhead at north (the
 *  world's -z) and a tick at each other quarter. */
function compass(c: CanvasRenderingContext2D, yaw: number): void {
  const r = REF_W * 0.5;
  c.strokeStyle = COMPASS;
  c.rotate(yaw);
  c.lineWidth = 1.6;
  c.beginPath();
  for (let q = 1; q < 4; q++) {
    const a = (q / 4) * Math.PI * 2 - Math.PI / 2;
    c.moveTo(Math.cos(a) * (r - 1.5), Math.sin(a) * (r - 1.5));
    c.lineTo(Math.cos(a) * (r - 7), Math.sin(a) * (r - 7));
  }
  c.stroke();
  c.fillStyle = COMPASS;
  c.strokeStyle = 'rgba(0,0,0,.85)';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(0, -r + 13);
  c.lineTo(5, -r + 1);
  c.lineTo(-5, -r + 1);
  c.closePath();
  c.stroke();
  c.fill();
}

/** Where the map is painted round: how much closer than the whole place, and its middle's way from the place's own
 *  middle (m). */
export interface MapView {
  zoom: number;
  dx: number;
  dz: number;
}

/** Paints the place's map: the fight's arena, the village, a house's rooms (`room`) or a place that has a map of its own
 *  (`place`), turned by `yaw`, `s` px of
 *  the minimap's 200 a metre at the whole place, round `view`, on a picture `size` px across whose middle `side` px
 *  across is the round. */
export function paintMap(inRun: boolean, room: RoomId | null, place: PlaceMap | null, yaw: number, side: number, size: number, s: number,
  view: MapView) {
  return (c: CanvasRenderingContext2D): void => {
    const k = side / REF_W;
    c.save();
    c.translate(size * 0.5, size * 0.5);
    c.scale(k, k);
    c.rotate(yaw);
    c.scale(view.zoom, view.zoom);
    c.translate(-view.dx * s, -view.dz * s);
    if (inRun) drawArenaOnMinimap(c, REF_W, s, view.zoom);
    else if (room) drawRoomOnMinimap(c, room, REF_W);
    else if (place) drawPlaceOnMinimap(c, place, REF_W);
    // The GPU map owns the plinth dots separately, like its players and pings.
    else drawVillageOnMinimap(c, REF_W, view.zoom, { x: view.dx, z: view.dz }, undefined, false);
    c.restore();
  };
}

/** Paints the rim's shade (`rim` px deep) and the compass turned by `yaw` over a round `side` px across. */
export function paintRim(yaw: number, side: number, rim: number) {
  return (c: CanvasRenderingContext2D): void => {
    const r = side * 0.5;
    const shade = c.createRadialGradient(r, r, Math.max(0, r - rim), r, r, r);
    shade.addColorStop(0, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(0,0,0,.6)');
    c.fillStyle = shade;
    c.fillRect(0, 0, side, side);
    const k = side / REF_W;
    c.save();
    c.scale(k, k);
    c.translate(REF_W * 0.5, REF_W * 0.5);
    compass(c, yaw);
    c.restore();
  };
}
