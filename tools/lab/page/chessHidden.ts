// Two places where a chess chair stands behind something else, for `lab chessdemo --chairs` (`chessClicks.ts` asks for
// the chairs as the rooms are laid out):
// - The Homestead's set moved beside its card table, whose chairs stop nobody and so are none of the room's solids: a
//   click on one went to the chess chair behind it.
// - The keep's board on its upper floor, cut away while he's under it: what he clicked down there went to the board,
//   met through a floor he can't see. The canary says that floor is drawn.
import { G } from '../../../src/state';
import { furnishing, furnitureIds, type Layout } from '../../../src/furniture/data/furniture';
import { floor, position, problem } from '../../../src/furniture/game/furniture';
import { objectPointedNow } from '../../../src/game/village';
import { writeHome } from '../../../src/game/rooms';
import { chairsAt } from '../../../src/world/chessTable';
import { groundHeight, setAloft, showUpper, upperSeen } from '../../../src/world/ground';
import { stands } from '../../../src/world/walkPath';
import { chessClicks, type Clicks, type LaidOut } from './chessClicks';
import { boardOf, onPage, SETTLES } from './chessStands';
import { turnTopDown, type Lab, type PagePoint, type Pictured } from './lab';
import { goInto, placeAt } from './roomsEntered';
import { Vec3 } from './sceneApi.ts';

/** how far from the card table's middle the chess set's is tried, its end to it (m), and how far aside: straight behind
 *  one of the card chairs, which stand at the table's corners */
const BESIDE = [2.42, 2.5, 2.7];
const ASIDE = [0.85, -0.85];
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const QUARTER_TURN = 2;
/** how far apart the card table's own places are tried (m) */
const TRIED_EVERY = 0.4;

/** where the War Table stands out of the way, in the hall: beside it, a chair in sight over its map is still the
 *  table's at up to 12% of its points (its solids are as tall as the candle on it) */
const WAR_ASIDE = { x: 0, z: 6.5, turn: 0 };

/** The house with all that can be stored put away but its chess set and its card table, the War Table in the hall. */
function cleared(): Layout {
  const away = furnitureIds.filter((id) => furnishing(id).store && id !== 'chess' && id !== 'wordwatch');
  return { ...Object.fromEntries(away.map((id) => [id, { ...position({}, id), stored: true }])), war: WAR_ASIDE };
}

/** The Homestead with its chess set end on to the card table, a chair of each back to back, as near as Arrange lets it
 *  stand: the card table where it is, or the first place on the floor where there's room for both. */
function besideCards(): Layout {
  const house = cleared();
  const { x, z } = position({}, 'wordwatch');
  const places: [number, number][] = [[x, z]];
  for (let px = floor.x0; px < floor.x1; px += TRIED_EVERY) {
    for (let pz = floor.z0; pz < floor.z1; pz += TRIED_EVERY) places.push([px, pz]);
  }
  for (const [cx, cz] of places) {
    const wordwatch = { x: cx, z: cz, turn: 0 };
    if (problem({ ...house, wordwatch, chess: { ...position({}, 'chess'), stored: true } })) continue;
    for (const off of BESIDE) {
      for (const [dx, dz] of SIDES) {
        for (const aside of ASIDE) {
          const at = { x: cx + dx * off + dz * aside, z: cz + dz * off + dx * aside };
          const layout: Layout = { ...house, wordwatch, chess: { ...at, turn: dx ? 0 : QUARTER_TURN } };
          if (!problem(layout)) return layout;
        }
      }
    }
  }
  throw new Error('lab: chessdemo: nowhere beside the card table for the chess set');
}

/** that house: a line just over the table's rim is the table's (one or two points in 6,000), a solid as tall as what
 *  lies on it */
const BY_CARDS: LaidOut = { where: 'home, by the card table', missedMost: 0.01 };

/** The chess chairs' clicks with the set beside the card table. */
export async function clicksByCards(lab: Lab, canary: boolean, moments: Pictured[]): Promise<Clicks> {
  await goInto(lab, 'home');
  writeHome(besideCards());
  try {
    await lab.step(SETTLES);
    return await chessClicks(lab, 'home', canary, moments, BY_CARDS);
  } finally {
    writeHome();
  }
}

/** how far aside of the board he's stood on the floor under it (m), and the ways the view is turned */
const UNDER_OFFS = [0, 1, 2, 3];
const TURNS = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
/** the frames the floor over him is given to go */
const GOES = 40;
/** how high over their floor points are asked for on the board's things (m) */
const HEIGHTS = [0.1, 0.45, 0.8];

/** Open floor under `at`, as near it as there is. */
function floorUnder([x, z]: readonly [number, number]): [number, number] {
  for (const off of UNDER_OFFS) {
    for (let way = 0; way < 8; way++) {
      const round = (way / 8) * Math.PI * 2;
      const spot: [number, number] = [x + Math.sin(round) * off, z + Math.cos(round) * off];
      if (stands(...spot, G.player.radius, false) && Math.abs(groundHeight(...spot)) < 0.1) return spot;
    }
  }
  throw new Error('lab: chessdemo: no open floor under the keep\'s board');
}

/** Where the board's table and its chairs would be on the page, were their floor drawn. */
function pointsOverhead(): PagePoint[] {
  const board = boardOf('castleKeep');
  const places = [board.at, ...chairsAt('castleKeep').map((seat) => [seat.ax, seat.az] as const)];
  return places.flatMap(([x, z]) => HEIGHTS.map((up) => onPage(new Vec3(x, (board.floor ?? 0) + up, z))))
    .filter(({ x, y }) => x > 0 && y > 0 && x < innerWidth && y < innerHeight);
}

/** The keep's board and chairs asked for from the floor under them: how many points were the board's. */
export async function clicksFromUnder(lab: Lab, canary: boolean): Promise<Clicks> {
  await goInto(lab, 'castleKeep');
  await lab.useView('top');
  setAloft(false);
  const board = boardOf('castleKeep');
  placeAt(floorUnder(board.at), 0);
  let asked = 0;
  let boards = 0;
  for (const turn of TURNS) {
    turnTopDown(turn, G.player.pos);
    await lab.step(GOES);
    if (upperSeen()) throw new Error('lab: chessdemo: the keep\'s upper floor is drawn over him');
    if (canary) showUpper(true);
    for (const { x, y } of pointsOverhead()) {
      G.renderer.domElement.dispatchEvent(new MouseEvent('mousemove', { clientX: x, clientY: y, bubbles: true }));
      asked++;
      if (objectPointedNow() === board) boards++;
    }
    if (canary) showUpper(false);
  }
  if (!asked) throw new Error('lab: chessdemo: the keep\'s board is off the page from under it');
  const line = `castleKeep, from the floor under it: ${asked} points at its board and chairs, ${boards} the board's`;
  return { lines: [line], problems: boards ? [line] : [], caught: { missed: boards > 0, taken: false } };
}
