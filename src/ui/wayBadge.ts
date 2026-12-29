// A way out's badge as it's painted (`placeWays.ts` lays it on the minimap): a stair's chevrons the way it goes, a door, a
// portal. It needs nothing of the engine, so the castle's studio paints its maps with them too (`npm run castle -- maps`).
import { canvasOf, readCtx2d } from '../core/textures';
import type { MapWay } from '../world/placeMap';

/** how far a badge's picture reaches past it, for its shadow, and how large it's painted (px of the round's panel) */
export const ROOM = 1.3;
export const PICTURE = 32;
const INK = {
  back: 'rgba(20,16,12,.92)', rim: '#e8c878', glyph: '#ffe9b8',
  portalBack: 'rgba(16,34,72,.94)', portal: '#8fc4ff', doorBack: 'rgba(92,44,12,.95)', door: '#ffa64d', leaf: '#c27a35',
};

/** The badges with no engine to lay them (the castle's studio, `npm run castle -- maps`): at their own spots, `c` in the
 *  place's metres. */
export function drawWays(c: CanvasRenderingContext2D, ways: readonly MapWay[], reach: number): void {
  for (const { at: [x, z], kind } of ways) {
    const picture = canvasOf(PICTURE * 2, PICTURE * 2), on = readCtx2d(picture);
    on.scale(2, 2);
    paintBadge(on, kind);
    c.drawImage(picture, x - reach * ROOM, z - reach * ROOM, reach * ROOM * 2, reach * ROOM * 2);
  }
}

/** the ways a tip is painted, how wide its picture is (px of the round's panel), and how far its point and its base are from
 *  its middle, shares of that */
export const TIP_TURNS = 48;
export const TIP_PICTURE = 16;
export const TIP_POINT = 0.34;
export const TIP_BASE = 0.16;

/** The tip of a badge held at the rim, pointing the `nth` of `TIP_TURNS` ways: its base lies on the badge's ring. */
export function paintTip(c: CanvasRenderingContext2D, nth: number): void {
  c.save();
  c.translate(TIP_PICTURE / 2, TIP_PICTURE / 2);
  c.rotate((nth / TIP_TURNS) * Math.PI * 2);
  c.beginPath();
  c.moveTo(TIP_PICTURE * TIP_POINT, 0);
  c.lineTo(-TIP_PICTURE * TIP_BASE, -TIP_PICTURE * 0.38);
  c.lineTo(-TIP_PICTURE * TIP_BASE * 0.5, 0);
  c.lineTo(-TIP_PICTURE * TIP_BASE, TIP_PICTURE * 0.38);
  c.closePath();
  c.lineJoin = 'round';
  c.lineWidth = 2;
  c.strokeStyle = 'rgba(12,9,6,.9)';
  c.stroke();
  c.fillStyle = INK.glyph;
  c.fill();
  c.restore();
}

/** A badge painted `PICTURE` px across. */
export function paintBadge(c: CanvasRenderingContext2D, kind: MapWay['kind']): void {
  c.save();
  c.translate(PICTURE / 2, PICTURE / 2);
  c.scale(PICTURE / 2 / ROOM, PICTURE / 2 / ROOM);
  // (its shadow in rings: a canvas's own blurred one is in px of the canvas, whatever it's scaled)
  for (const [r, dark] of [[1.2, 0.14], [1.1, 0.22], [1.02, 0.4]]) {
    c.beginPath();
    c.arc(0, 0.05, r, 0, Math.PI * 2);
    c.fillStyle = `rgba(0,0,0,${dark})`;
    c.fill();
  }
  c.beginPath();
  c.arc(0, 0, 0.9, 0, Math.PI * 2);
  c.fillStyle = kind === 'portal' ? INK.portalBack : kind === 'door' ? INK.doorBack : INK.back;
  c.fill();
  c.lineWidth = 0.18;
  c.strokeStyle = kind === 'portal' ? INK.portal : kind === 'door' ? INK.door : INK.rim;
  c.stroke();
  c.lineCap = c.lineJoin = 'round';
  c.strokeStyle = c.fillStyle = INK.glyph;
  if (kind === 'portal') portalGlyph(c);
  else if (kind === 'door') doorGlyph(c);
  else stairGlyph(c, kind === 'up');
  c.restore();
}
/** A stone arch with its glass alight. */
function portalGlyph(c: CanvasRenderingContext2D): void {
  c.beginPath();
  c.moveTo(-0.36, 0.48);
  c.lineTo(-0.36, -0.1);
  c.arc(0, -0.1, 0.36, Math.PI, 0);
  c.lineTo(0.36, 0.48);
  c.closePath();
  c.fillStyle = INK.portal;
  c.fill();
  c.lineWidth = 0.17;
  c.strokeStyle = '#eef6ff';
  c.stroke();
}
/** A door's leaf in its frame, its ring on it. */
function doorGlyph(c: CanvasRenderingContext2D): void {
  c.beginPath();
  c.moveTo(-0.33, 0.5);
  c.lineTo(-0.33, -0.16);
  c.arc(0, -0.16, 0.33, Math.PI, 0);
  c.lineTo(0.33, 0.5);
  c.closePath();
  c.fillStyle = INK.leaf;
  c.fill();
  c.lineWidth = 0.15;
  c.stroke();
  c.beginPath();
  c.arc(0.13, 0.14, 0.08, 0, Math.PI * 2);
  c.fillStyle = INK.glyph;
  c.fill();
}
/** Two chevrons, the way the stair goes. */
function stairGlyph(c: CanvasRenderingContext2D, up: boolean): void {
  const way = up ? -1 : 1;
  c.lineWidth = 0.22;
  c.strokeStyle = '#fff4d8';
  for (const from of [-0.34, 0.1]) {
    c.beginPath();
    c.moveTo(-0.42, way * from);
    c.lineTo(0, way * (from + 0.36));
    c.lineTo(0.42, way * from);
    c.stroke();
  }
}
