// `lab librarygallery`'s reading of the library's two floors (page/roomFloors.ts): no unseen wall on either, no floor
// no way leads to, and Brother Hollis below holding off no one on the gallery over him. Its canaries plant each.
import { builtRoom } from './roomFrame';
import { readFloors, type FloorsRead } from './roomFloors';

/** the floor inside the door, the gallery's open boards over his shelves, and the tower's way out onto it (x, z) */
const DOOR = { x: 0, z: 2.9 };
const OVER_HIM = { x: -4.4, z: -1.2 };
/** the closet under the stair's landing, boarded up */
const CLOSET = { x: -5.42, z: 2.48 };
const WAY_OUT = { x: -4.6, z: 1.5 };

/** Lines to print, and what went wrong. */
interface Findings {
  lines: string[];
  problems: string[];
}

const read = (): FloorsRead => readFloors('library', { door: DOOR, over: OVER_HIM, shut: [CLOSET] });

/** The library's floors read; `map`: each printed as text too. */
export function floorsRead(map: boolean): Findings {
  const { lines, faults, maps } = read();
  const problems = faults.map((fault) => `librarygallery: ${fault.what} on the ${fault.up ? 'gallery' : 'floor'} at `
    + `(${fault.at.x.toFixed(2)}, ${fault.at.z.toFixed(2)}), ${fault.area.toFixed(2)} m²`);
  return { lines: map ? [...lines, ...maps] : lines, problems };
}

/** Each fault planted in turn, which the reading must find: a circle in the open of the gallery, the tower's way out
 *  shut, and Hollis's own circle given to both floors. */
export function floorsCanaries(): Findings {
  const { obstacles } = builtRoom('library');
  const before = read().faults.length;
  const caught = (name: string, plant: () => () => void): string | null => {
    const undo = plant();
    const found = read().faults.length > before;
    undo();
    return found ? null : `librarygallery: ${name} went unseen`;
  };
  const circle = (at: { x: number; z: number }, r: number) => () => {
    obstacles.push({ x: at.x, z: at.z, r, h: 9, aloft: true });
    return () => void obstacles.pop();
  };
  const body = obstacles.find((obstacle) => obstacle.moves);
  const missed = [
    caught('an unseen wall planted on the gallery', circle({ x: 0, z: -3.1 }, 0.2)),
    caught("the tower's way out shut", circle(WAY_OUT, 0.8)),
    caught('Hollis holding off the hero over him', () => {
      const was = body?.aloft;
      if (body) body.aloft = undefined;
      return () => { if (body) body.aloft = was; };
    }),
  ].filter((line): line is string => line !== null);
  return { lines: [`the floors' canaries: ${3 - missed.length} of 3 caught`], problems: missed };
}
