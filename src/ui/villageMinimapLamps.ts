// The village's street lamps on its minimap, as they stand (from the owner: "can we have streetlights drawn on
// minimap ?"): each one's stepped stone plinth, the cap of its iron column, its bracket out to the lantern and the
// lantern, its glass ringed by its crown's iron, seen from above and lit from the top left as the props are
// (minimapPropKit.ts). From the village's own lists (world/village.ts `lampPosts`, `lanterns`, in one order), so
// they follow the lamps as they're built; by night their lanterns burn over them (villageMinimapNight.ts).
import { G } from '../state';
import { PROP_LOOK, dome, lightFor, tone } from './minimapPropKit';

/** a lamp's parts from above (m): its plinth's two steps (their sides), its column's cap, the bracket's width, the
 *  lantern's crown (its radius, six-sided) and the edge round each. All in metres, never a floor in px: the
 *  close-up is drawn at the whole plan's `s` and its canvas scaled up some 15 times, so a px floor grew with it
 *  (an edge of 0.4 px swallowed the plinth, and the column's cap half of it) */
const LAMP = { plinth: 0.42, step: 0.32, column: 0.08, bracket: 0.05, crown: 0.21, edge: 0.035 };
/** how much larger than they stand the lamps are drawn, a little more than the props (minimapProps.ts `DRAWN_LARGER`,
 *  1.45), so the lantern's glass reads at the minimap's usual zoom */
const DRAWN_LARGER = 1.7;
/** the edge round each part, as the village's built things have (rgba) */
const EDGE = 'rgba(20,12,6,.85)';
/** the lantern's glass by day, a pale warm amber under its crown's rim */
const GLASS = '#e8c27a';

/** The street lamps as they're drawn from: each one's post and its lantern (m), in one order. */
export interface StreetLamps {
  posts: readonly (readonly [number, number])[];
  lanterns: readonly { x: number; z: number }[];
}
/** The village's as they stand, none till it's built. */
export function lampsStanding(): StreetLamps {
  const village = G.arena?.village;
  return { posts: village?.lampPosts ?? [], lanterns: village?.lanterns.map(({ x, z }) => ({ x, z })) ?? [] };
}

/** What the lamps are drawn from, to tell when a kept picture is out of date: how many the village was built with. */
export function lampsKey(): string {
  const village = G.arena?.village;
  return village ? `${village.lanterns.length}` : 'none';
}

/** A square `side` m across round (x, z), `s` px a metre, filled and edged. */
function square(c: CanvasRenderingContext2D, s: number, x: number, z: number, side: number, fill: string): void {
  const half = (side / 2) * s;
  const edge = LAMP.edge * s;
  c.fillStyle = EDGE;
  c.fillRect(x * s - half - edge, z * s - half - edge, half * 2 + edge * 2, half * 2 + edge * 2);
  c.fillStyle = fill;
  c.fillRect(x * s - half, z * s - half, half * 2, half * 2);
}

/** A six-sided crown `r` m round (x, z), turned `turn` rad, filled with `fill`. */
function hexagon(c: CanvasRenderingContext2D, s: number, x: number, z: number, r: number, turn: number,
  fill: string | CanvasGradient): void {
  c.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = turn + (k / 6) * Math.PI * 2;
    const px = (x + Math.cos(a) * r) * s;
    const pz = (z + Math.sin(a) * r) * s;
    if (k === 0) c.moveTo(px, pz);
    else c.lineTo(px, pz);
  }
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  c.lineWidth = LAMP.edge * s;
  c.strokeStyle = EDGE;
  c.stroke();
}

/** One street lamp: its post's foot at `post`, its lantern hung at `lantern` (m), `s` px a metre. */
function drawLamp(c: CanvasRenderingContext2D, s: number, post: readonly [number, number],
  lantern: { x: number; z: number }): void {
  const [x, z] = post;
  const turn = Math.atan2(lantern.z - z, lantern.x - x);
  square(c, s, x, z, LAMP.plinth * DRAWN_LARGER, tone(PROP_LOOK.stone, 1.05));
  square(c, s, x, z, LAMP.step * DRAWN_LARGER, tone(PROP_LOOK.stone, 1.25));
  const column = LAMP.column * DRAWN_LARGER * s;
  c.lineCap = 'round';
  c.lineWidth = (LAMP.bracket * DRAWN_LARGER + LAMP.edge * 2) * s;
  c.strokeStyle = EDGE;
  c.beginPath();
  c.moveTo(x * s, z * s);
  c.lineTo(lantern.x * s, lantern.z * s);
  c.stroke();
  c.lineWidth = LAMP.bracket * DRAWN_LARGER * s;
  c.strokeStyle = tone(PROP_LOOK.iron, 1.5);
  c.stroke();
  c.beginPath();
  c.arc(x * s, z * s, column, 0, Math.PI * 2);
  c.fillStyle = dome(c, PROP_LOOK.iron, column, x * s, z * s, 2.2, 0.8);
  c.fill();
  // (its crown's iron rim round the glass, and its finial: a map's lamp, the glass shown where the crown would hide it)
  const crown = LAMP.crown * DRAWN_LARGER;
  hexagon(c, s, lantern.x, lantern.z, crown, turn, tone(PROP_LOOK.iron, 1.5));
  hexagon(c, s, lantern.x, lantern.z, crown * 0.68, turn,
    dome(c, GLASS, crown * 0.68 * s, lantern.x * s, lantern.z * s, 1.25, 0.8));
  c.beginPath();
  c.arc(lantern.x * s, lantern.z * s, crown * 0.2 * s, 0, Math.PI * 2);
  c.fillStyle = PROP_LOOK.iron;
  c.fill();
}

/** The village's street lamps on `c`, `s` px a metre round the village's middle. */
export function drawStreetLamps(c: CanvasRenderingContext2D, s: number,
  { posts, lanterns }: StreetLamps = lampsStanding()): void {
  c.save();
  // (lit from the map's top left, unturned: a prop drawn before may have turned the light with it)
  lightFor(0);
  posts.forEach((post, index) => {
    const lantern = lanterns[index];
    if (lantern) drawLamp(c, s, post, lantern);
  });
  c.restore();
}
