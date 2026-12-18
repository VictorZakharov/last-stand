// The house of records drawn for the curios menu (curios.ts; from play, Kenneth's round 16: "I would make this a more
// graphical interface, this is boring"): its two walls of display spots as a person standing in the room sees them,
// turned to each in turn, each wall in two halves that wrap side by side or one under the other as the menu's width
// allows (so a phone held upright takes the widest half whole). The bookcase wall (the west: facing it, the door
// bookcase on the left, then the round table under the board of bests and the ledgers by the bests; then the trophy
// bookcase and the open shelf), and the hearth wall (the east: the ledgers by the trophies and the mantel over the
// fire; then the reading desk by the door), and the loft over the back wall (its blanket chest; then the stand at the bed's
// head: in Homestead alone, whose room is the records' with a loft, world/homeLoft.ts). Each spot is a marker on the furniture it belongs to, laid out from the
// spots' own places (data/decor.ts `DISPLAY_SPOTS`), so a spot moved there moves here.
// Not to scale: spots on a bookcase's top stand 0.36 m apart, and to scale a marker a finger can take would lie over
// its neighbour. Each piece of furniture is drawn at the scale its closest two spots need to keep a marker's width
// and a gap between them, the floor between pieces taken out, and the walls' heights bent: the half metre over the
// floor, where no spot stands over another, short; from there up to the bookcases' top shelves at the scale a marker
// on a shelf needs under the next; the bookcases' bare tops over that squeezed to a marker's height. So however big a
// marker is (a finger's size on touch), no two lie on each other, and `lab decor` holds them so at every screen.
import {
  CASE_GAP, DISPLAY_SPOTS, HOME_CASES, HOME_LOFT, HOME_SHELF, HOME_STACKS, HOME_TABLE, LEDGER, caseShelfTop, tableSpots,
  type SpotId,
} from '../../../data/decor';
import { mulberry } from '../../../util';
import { spotAvailable } from '../../../furniture/world/furniture';
import { drawHearth } from './curiosHearth';

/** a marker on its wall: its spot and its box's left and top (px of the wall, at the UI's scale) */
export interface Marker { spot: SpotId; left: number; top: number }

/** a piece of furniture as drawn: its name, its spots and its box on its wall (px; its top its highest spot's),
 *  for the lab to hold markers to */
export interface Drawn {
  name: string;
  spots: readonly SpotId[];
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** One half of a wall as drawn: the wall (`id`), its half (`key`, 'west-1'...), its name (the wall's, on its first half
 *  alone), size (px), its picture (SVG's inner markup), its markers and its furniture. A wall is drawn in two halves
 *  that stand side by side where they fit and one under the other where they don't (an upright phone's screen is
 *  narrower than a whole wall with a finger's markers). */
export interface Wall {
  id: 'west' | 'east' | 'loft';
  key: string;
  name: string;
  width: number;
  height: number;
  svg: string;
  markers: Marker[];
  pieces: Drawn[];
}

/** the gap kept between two markers side by side or one over another (px) */
const MARKER_GAP = 4;
/** the wall's margins: at its sides, under the floor line, over the highest marker (px) */
const PAD = 10;
const FOOT = 10;
const HEAD = 16;
/** the floor kept between two pieces of furniture (px), whatever lies between them in the room */
const BETWEEN = 18;
/** the heights a wall's scale bends at (m): under `LOW` no spot stands over another (the ledgers' tops, the shelf's
 *  lowest board), drawn `LOW_PX` tall; from there to `KNEE`, the bookcases' top shelves, at the full scale; above it
 *  only the bookcases' bare tops, squeezed to a marker's height */
const LOW = 0.5;
const LOW_PX = 26;
const KNEE = caseShelfTop(HOME_CASES.shelves - 1);
/** the closest two spots one over another (m): the open shelf's boards, 0.45 apart (a bookcase's shelves are 0.48) */
const CLOSEST_UP = 0.45;
/** a piece of furniture's scale when no two of its spots are side by side (px per m, over the marker's size) */
const PLAIN_SCALE = 2;
/** how close two spots' heights are to count as side by side (m) */
const ONE_LEVEL = 0.3;

/** A piece of furniture against a wall: its name, where it spans along the wall (m, left to right as the wall is
 *  faced), its spots, and how it's drawn (`at` its own x along the wall, `up` a height's y). */
interface Piece {
  name: string;
  from: number;
  to: number;
  spots: readonly SpotId[];
  draw: (at: (along: number) => number, up: (y: number) => number, left: number, right: number) => string;
}

/** A spot's place along the wall it's against, as the wall is faced (m): the west faced, +z is on the left; the loft
 *  faced from the room (north), -x. */
const alongOf = (spot: SpotId, wall: Wall['id']): number => {
  const at = DISPLAY_SPOTS[spot].at;
  return wall === 'loft' ? at[0] : (wall === 'west' ? -1 : 1) * at[2];
};
/** A spot's height over the floor it stands on (m): the loft's over the loft's floor. */
const heightOf = (spot: SpotId): number =>
  DISPLAY_SPOTS[spot].at[1] - (DISPLAY_SPOTS[spot].on === 'loft' ? HOME_LOFT.top : 0);

/** A rectangle's markup (px, rounded), in class `cls`. */
const rect = (cls: string, x0: number, y0: number, x1: number, y1: number, round = 0): string =>
  `<rect class="${cls}" x="${x0.toFixed(1)}" y="${y0.toFixed(1)}" width="${(x1 - x0).toFixed(1)}" `
  + `height="${(y1 - y0).toFixed(1)}"${round ? ` rx="${round}"` : ''}/>`;

/** A row of book spines between `x0` and `x1` standing on `y` up to `top`, leaving a spot's room free at each of
 *  `gaps` (px, along), seeded by `seed`. */
function books(x0: number, x1: number, y: number, top: number, gaps: readonly [number, number][], seed: number): string {
  const rng = mulberry(seed);
  const tall = y - top;
  let out = '';
  for (let x = x0; x < x1 - 2;) {
    const wide = 3 + rng() * 4;
    const end = Math.min(x + wide, x1);
    if (!gaps.some(([a, b]) => end > a && x < b)) {
      const high = tall * (0.62 + rng() * 0.33);
      out += rect(`cu-book b${Math.floor(rng() * 4)}`, x, y - high, end - 0.6, y);
    }
    x = end;
  }
  return out;
}

/** A bookcase of `HOME_CASES`: its carcass, its shelves and books (a spot's room left bare on its shelf). */
function bookcase(c: number, wall: Wall['id']): Piece {
  const kase = HOME_CASES.cases[c];
  const own = (Object.keys(DISPLAY_SPOTS) as SpotId[]).filter((id) => {
    const on = DISPLAY_SPOTS[id].on;
    return (on === 'bookcase' || on === 'caseShelf') && Math.abs(alongOf(id, wall) - kase.along) < kase.wide / 2;
  });
  return {
    name: kase.name, from: kase.along - kase.wide / 2, to: kase.along + kase.wide / 2, spots: own,
    draw(at, up, left, right) {
      const floor = up(0);
      let out = rect('cu-wood', left, up(HOME_CASES.high), right, floor);
      out += rect('cu-back', left + 4, up(HOME_CASES.high) + 6, right - 4, floor - 5);
      out += rect('cu-wood-lit', left - 2, up(HOME_CASES.high) - 1, right + 2, up(HOME_CASES.high) + 5);
      for (let k = 0; k < HOME_CASES.shelves; k++) {
        const top = up(caseShelfTop(k));
        out += rect('cu-board', left + 4, top, right - 4, top + 3);
        const next = k + 1 < HOME_CASES.shelves ? up(caseShelfTop(k + 1)) + 3 : up(HOME_CASES.high) + 6;
        const gaps = own.filter((id) => DISPLAY_SPOTS[id].on === 'caseShelf'
          && Math.abs(DISPLAY_SPOTS[id].at[1] - caseShelfTop(k)) < 1e-6).map((id): [number, number] => {
          const x = at(alongOf(id, wall));
          const half = Math.max((at(CASE_GAP[0]) - at(0)) / 2, 1);
          return [x - half, x + half];
        });
        out += books(left + 6, right - 6, top, next + 2, gaps, 31 + c * 7 + k);
      }
      return out;
    },
  };
}

/** The round table under the board of bests (the board on the wall over it). */
const table: Piece = {
  name: 'Round table', from: -HOME_TABLE.z - HOME_TABLE.radius, to: -HOME_TABLE.z + HOME_TABLE.radius,
  spots: ['table-centre'],
  draw(at, up, left, right) {
    const mid = (left + right) / 2;
    const top = up(HOME_TABLE.top);
    return rect('cu-board-of-bests', mid - (right - left) * 0.45, up(2.25), mid + (right - left) * 0.45, up(1.7), 2)
      + rect('cu-wood-lit', left, top, right, top + 5, 2)
      + rect('cu-wood', mid - 4, top + 5, mid + 4, up(0.06))
      + rect('cu-wood', mid - (right - left) * 0.28, up(0.06), mid + (right - left) * 0.28, up(0), 2);
  },
};

/** Ledger stack `i` (`HOME_STACKS`) on the floor: its books one on another. */
function stack(i: number, wall: Wall['id']): Piece {
  const s = HOME_STACKS[i];
  const along = (wall === 'west' ? -1 : 1) * s.at[1];
  return {
    name: i === 0 ? 'Ledgers by the bests' : 'Ledgers by the trophies', from: along - LEDGER.wide / 2,
    to: along + LEDGER.wide / 2, spots: [i === 0 ? 'stack-1' : 'stack-2'],
    draw(at, up, left, right) {
      let out = '';
      for (let b = 0; b < s.books; b++) {
        const nudge = (b % 3 - 1) * 2;
        out += rect(`cu-ledger b${b % 3}`, left + 2 + nudge, up((b + 1) * LEDGER.high), right - 2 + nudge,
          up(b * LEDGER.high) - 0.5, 1);
      }
      return out;
    },
  };
}

/** The open shelf by the back corner: its sides and three boards. */
const shelf: Piece = {
  name: 'Open shelf', from: -HOME_SHELF.z - HOME_SHELF.wide / 2, to: -HOME_SHELF.z + HOME_SHELF.wide / 2,
  spots: ['shelf-1', 'shelf-2', 'shelf-3', 'shelf-4', 'shelf-5', 'shelf-6'],
  draw(at, up, left, right) {
    let out = rect('cu-back', left + 4, up(HOME_SHELF.high), right - 4, up(0.1));
    out += rect('cu-wood', left, up(HOME_SHELF.high), left + 5, up(0));
    out += rect('cu-wood', right - 5, up(HOME_SHELF.high), right, up(0));
    out += rect('cu-wood-lit', left - 2, up(HOME_SHELF.high) - 4, right + 2, up(HOME_SHELF.high));
    for (const board of HOME_SHELF.boards) out += rect('cu-board', left + 5, up(board), right - 5, up(board) + 3);
    return out;
  },
};

/** The hearth: the chimney breast in stone, the mantel's shelf with its six spots and the fire under it
 *  (curiosHearth.ts). */
const hearth: Piece = {
  name: 'Mantel', from: -0.88, to: 1.38, spots: ['mantel-1', 'mantel-2', 'mantel-3', 'mantel-4', 'mantel-5', 'mantel-6'],
  draw(at, up, left, right) {
    return drawHearth(up, left, right, up(DISPLAY_SPOTS['mantel-1'].at[1]), up(2.6) - 30);
  },
};

/** The reading desk by the door: its top, its legs and the slope a ledger lies open on. */
const desk: Piece = {
  name: 'Reading desk', from: 1.65, to: 2.75, spots: ['desk'],
  draw(at, up, left, right) {
    const top = up(DISPLAY_SPOTS.desk.at[1]);
    const slope = at(2.2);
    return rect('cu-wood-lit', left, top, right, top + 5, 1)
      + rect('cu-wood', left + 4, top + 5, left + 9, up(0))
      + rect('cu-wood', right - 9, top + 5, right - 4, up(0))
      + `<polygon class="cu-wood" points="${slope.toFixed(1)},${top} ${(right - 3).toFixed(1)},${top} `
      + `${(right - 3).toFixed(1)},${(top - 12).toFixed(1)}"/>`;
  },
};

/** The loft's blanket chest at the bed's foot: its boards, its lid and two iron straps. */
const loftChest: Piece = {
  name: 'Blanket chest', from: HOME_LOFT.chest.x - HOME_LOFT.chest.d / 2, to: HOME_LOFT.chest.x + HOME_LOFT.chest.d / 2,
  spots: ['loft-chest'],
  draw(at, up, left, right) {
    const top = up(HOME_LOFT.chest.high);
    return rect('cu-wood', left + 2, top + 4, right - 2, up(0))
      + rect('cu-wood-lit', left, top, right, top + 5, 1)
      + rect('cu-back', left + (right - left) * 0.28, top + 5, left + (right - left) * 0.28 + 4, up(0.02))
      + rect('cu-back', right - (right - left) * 0.28 - 4, top + 5, right - (right - left) * 0.28, up(0.02));
  },
};

/** The stand at the loft bed's head: its top, a shelf and its legs. */
const loftStand: Piece = {
  name: 'Bedside stand', from: HOME_LOFT.stand.x - HOME_LOFT.stand.side / 2, to: HOME_LOFT.stand.x + HOME_LOFT.stand.side / 2,
  spots: ['loft-stand'],
  draw(at, up, left, right) {
    const top = up(HOME_LOFT.stand.high);
    return rect('cu-wood-lit', left, top, right, top + 5, 1)
      + rect('cu-wood', left + 3, top + 5, left + 8, up(0))
      + rect('cu-wood', right - 8, top + 5, right - 3, up(0))
      + rect('cu-board', left + 8, up(0.2), right - 8, up(0.2) + 3);
  },
};

/** The walls' halves, left to right: the bookcase wall's by the door and at the back, the hearth wall's hearth and its
 *  desk by the door. */
function halves(): { id: Wall['id']; key: string; name: string; pieces: Piece[]; high?: number }[] {
  return [
    { id: 'west', key: 'west-1', name: 'Bookcase wall', pieces: [bookcase(0, 'west'), table, stack(0, 'west')] },
    { id: 'west', key: 'west-2', name: '', pieces: [bookcase(1, 'west'), shelf] },
    { id: 'east', key: 'east-1', name: 'Hearth wall', pieces: [stack(1, 'east'), hearth] },
    { id: 'east', key: 'east-2', name: '', pieces: [desk] },
    // (its two halves as low as the stand's top and a marker: no bookcase up there)
    { id: 'loft', key: 'loft-1', name: 'Loft', pieces: [loftChest], high: LOFT_HIGH },
    { id: 'loft', key: 'loft-2', name: '', pieces: [loftStand], high: LOFT_HIGH },
  ];
}

/** how high the loft's halves are drawn (m over its floor): its stand's top and a little */
const LOFT_HIGH = HOME_LOFT.stand.high + 0.1;

/** The scale piece `p` is drawn at (px per m along the wall) for markers `size` px wide: its two closest spots side by
 *  side a marker and a gap apart, and the piece at least a marker and its margins wide. */
function scaleOf(p: Piece, wall: Wall['id'], size: number): number {
  let closest = Infinity;
  for (const a of p.spots) {
    for (const b of p.spots) {
      if (a >= b || Math.abs(heightOf(a) - heightOf(b)) > ONE_LEVEL) continue;
      closest = Math.min(closest, Math.abs(alongOf(a, wall) - alongOf(b, wall)));
    }
  }
  const spaced = closest < Infinity ? (size + MARKER_GAP) / closest : 0;
  return Math.max(spaced, size * PLAIN_SCALE, (size + 2 * MARKER_GAP) / (p.to - p.from));
}

/** Half `half` of a wall drawn for markers `size` px wide (css px of the menu's box, at the UI's scale). */
function wallOf(half: ReturnType<typeof halves>[number], size: number): Wall {
  const { id, pieces } = half;
  // (heights: the full scale up to the knee, a marker one over another a gap apart; above it the bookcases' tops)
  const scaleUp = (size + MARKER_GAP) / CLOSEST_UP;
  const overKnee = (size + MARKER_GAP + 4) / (HOME_CASES.high - KNEE);
  const lifted = (y: number): number => Math.min(y, LOW) * (LOW_PX / LOW)
    + Math.max(0, Math.min(y, KNEE) - LOW) * scaleUp + Math.max(0, y - KNEE) * overKnee;
  const height = Math.ceil(HEAD + size + 2 + lifted(half.high ?? HOME_CASES.high) + FOOT);
  const floor = height - FOOT;
  const up = (y: number): number => floor - lifted(y);
  let svg = '';
  const markers: Marker[] = [];
  const drawn: Drawn[] = [];
  let x = PAD;
  for (const p of pieces) {
    const scale = scaleOf(p, id, size);
    const left = x;
    const at = (along: number): number => left + (along - p.from) * scale;
    const right = at(p.to);
    svg += p.draw(at, up, left, right);
    for (const spot of p.spots) {
      markers.push({ spot, left: at(alongOf(spot, id)) - size / 2, top: up(heightOf(spot)) - size });
    }
    const top = Math.min(...p.spots.map((spot) => up(heightOf(spot))));
    drawn.push({ name: p.name, spots: p.spots, left, right, top, bottom: floor });
    x = right + BETWEEN;
  }
  const width = Math.ceil(x - BETWEEN + PAD);
  const ground = rect('cu-floor', 0, floor, width, height) + rect('cu-skirting', 0, floor - 6, width, floor);
  return { id, key: half.key, name: half.name, width, height, svg: ground + svg, markers, pieces: drawn };
}

/** The room's walls (the two and the loft) drawn for markers `size` px wide, each in its two halves. */
export function roomWalls(size: number): Wall[] {
  const walls: Wall[] = [];
  for (const half of halves()) {
    half.pieces = half.pieces.filter(piece => spotAvailable(piece.spots[0]));
    if (half.pieces.length) walls.push(wallOf(half, size));
  }
  for (const spot of tableSpots.filter(spotAvailable)) {
    const { name, at } = DISPLAY_SPOTS[spot];
    const span = Math.max(.6, 72 / size);
    const piece: Piece = {
      name, from: -span, to: span, spots: [spot],
      draw(_, up, left, right) {
        const mid = (left + right) / 2, top = up(at[1]);
        return rect('cu-wood-lit', left + 6, top, right - 6, top + 5, 2)
          + rect('cu-wood', mid - 4, top + 5, mid + 4, up(0))
          + rect('cu-wood', mid - 18, up(.07), mid + 18, up(0), 2);
      },
    };
    walls.push(wallOf({ id: 'east', key: spot, name, pieces: [piece], high: at[1] + .18 }, size));
  }
  return walls;
}
