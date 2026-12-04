// Odo's tray of stones on his counter: a round silver salver, its raised rim engraved with a running scroll, a pad of
// burgundy velvet in its well for the stones to lie on, laid out as a merchant shows them (one in the middle, six
// round it). It took the place of a dark wooden bowl the stones were heaped in, sunk in the counter: from the counter
// they read as a few coloured specks, or nothing over its lip (from Kenneth's play, "they are a little small, maybe
// they should be placed on a silver plate or something, just laying on the counter, don't wanna lose them right").
// Built with its foot at y 0, turned (lathed) round its middle.
import { LitMaterial, Mesh, Node, Vec2, type Geometry, type Texture } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';

/** the tray's outline from its foot on the counter up its side, over its rim and down its well's wall to the velvet
 *  (m: radius, height). Its rim's crest is the outline's middle point, so the rim takes the middle of the engraving's
 *  picture (`ENGRAVED`) whichever way up the picture is laid. It has no underside (it lies on the counter) and no
 *  floor (the velvet covers it): turned whole, 48 times round, tray and pad were 1536 triangles and the shop past its
 *  budget (`lab shop`); as it is, 512. */
const TRAY: readonly [number, number][] = [
  [0.11, 0], [0.117, 0.012], [0.115, 0.02], [0.108, 0.022], [0.101, 0.019], [0.096, 0.011], [0.09, 0.006],
];
/** the velvet pad in its well, from its edge tucked under the well's wall over its rolled edge to its top's middle */
const PAD: readonly [number, number][] = [[0.091, 0.006], [0.084, 0.015], [0, 0.015]];
/** the pad's top over the tray's foot (m): where the stones lie */
export const TRAY_FLOOR = 0.015;
/** the tray's rim's radius (m) */
export const TRAY_R = 0.117;
/** the engraving's picture: its size, the share of its height the rim takes (round its middle), the scroll's repeats
 *  round the rim, and its lines' shade against the bright silver (0 to 1) */
const ENGRAVED = { width: 1024, height: 64, band: [0.36, 0.64], repeats: 24, line: 0.42 };
/** the turns round the tray: enough that its rim reads round from the counter's front */
const SEGMENTS = 32;

/** The tray, its foot at y 0 at its middle: a silver salver and its velvet pad, two meshes (a draw each). */
export function gemTray(): Node {
  const tray = new Node();
  const silver = new LitMaterial({ color: 0xe4e7ec, metalness: 1, roughness: 0.24, map: engraving() });
  const velvet = new LitMaterial({ color: 0x4a0e1c, roughness: 0.96 });
  tray.add(new Mesh(turned(TRAY), silver));
  tray.add(new Mesh(turned(PAD), velvet));
  return tray;
}

/** An outline turned round the vertical (its faces outward as it runs up its outside and inward as it runs back). */
function turned(outline: readonly [number, number][]): Geometry {
  return shapes.lathe(outline.map(([r, y]) => new Vec2(r, y)), SEGMENTS);
}

/** The rim's engraving: bright silver, and in the rim's band a running scroll between two lines (a wave, a curl in
 *  each of its hollows), darker where it's cut. */
function engraving(): Texture {
  const { width, height, band, repeats, line } = ENGRAVED;
  const canvas = canvasOf(width, height);
  const g = ctx2d(canvas);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, width, height);
  const level = Math.round(line * 255);
  g.strokeStyle = `rgb(${level}, ${level}, ${level})`;
  g.lineWidth = 1.5;
  const top = band[0] * height, bottom = band[1] * height, middle = (top + bottom) / 2, half = (bottom - top) / 2;
  for (const y of [top + 1, bottom - 1]) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(width, y);
    g.stroke();
  }
  const step = width / repeats;
  g.beginPath();
  for (let x = 0; x <= width; x++) g.lineTo(x, middle + Math.sin((x / step) * Math.PI * 2) * half * 0.45);
  g.stroke();
  for (let k = 0; k < repeats; k++) {
    for (const [along, side] of [[0.25, -1], [0.75, 1]] as const) {
      g.beginPath();
      g.arc((k + along) * step, middle + side * half * 0.2, half * 0.28, 0, Math.PI * 1.5);
      g.stroke();
    }
  }
  return textureFromCanvas(canvas);
}
