// tools/lab readme: the README's pictures of what the village is for between runs, each with its own screen up: the War
// Table opened, Bertram talked to over his bar, and a game of chess against Brother Hollis. Each is played as a player
// plays it, up to a moment worth a picture; its only problem is a moment that never came.
import { Node, Vec3 } from './sceneApi.ts';
import { ChessGame, squareAt } from '../../../src/chess/rules';
import { G } from '../../../src/state';
import { KEEPER_SPOT } from '../../../src/data/tavern';
import { seedTableRecords } from '../../../src/dev/tableLink';
import { backToWarTable } from '../../../src/game/rooms';
import { villageObject } from '../../../src/game/village';
import { chooseWarTable, setWarMode } from '../../../src/game/warTable';
import { chessMatch, ghostPlays, moveMatch } from '../../../src/net/chessMatch';
import { selectTraining } from '../../../src/ui/menus';
import { closeTalk, openTalk } from '../../../src/ui/screens/talk/talk';
import { begin } from '../../../src/world/rooms';
import { buildWarTable } from '../../../src/world/warTable';
import { standAt } from './decorStand';
import { toLobby } from './hallMoves';
import type { Lab, Pictured } from './lab';
import { builtRoom } from './roomFrame';
import { goInto, outOfRooms } from './roomsEntered';
import { villagerGame } from './uiVillagerChess';

/** frames the hero is given to come to rest in a room, and a screen to open */
const ARRIVED = 60;
const OPENED = 110;

/** The War Table's two map buttons placed on the page. They stand where its builder says as it builds
 *  (`world/warTablePins.ts`), and the Homestead's builder runs in a worker, whose word never reaches the page: both
 *  buttons lay mid-map. A table built here and thrown away says it. To go once the game carries them over. */
function placeMapButtons(): void {
  const aside = new Node();
  const { M: materials } = begin('records', aside, 1);
  buildWarTable(aside, materials, 0, 0, [], aside);
}

/** The War Table opened on the Gauntlet: its rules, its map, the way to begin. */
export async function wartable(lab: Lab): Promise<Pictured> {
  outOfRooms();
  await lab.step(ARRIVED);
  backToWarTable(G.player.slot);
  await lab.until(() => G.arena.room === 'records', 300, 'the Homestead never opened');
  placeMapButtons();
  seedTableRecords();
  setWarMode('gauntlet');
  await lab.step(5 * ARRIVED);
  await lab.reduceMotion(false);
  await lab.step(1, () => ({ keys: ['e'] }));
  await lab.step(OPENED);
  await lab.mouseTo({ x: innerWidth * 0.49, y: innerHeight * 0.02 });
  await lab.step(ARRIVED);
  const pictured = await lab.screen('wartable', ['the War Table opened on the Gauntlet']);
  await lab.reduceMotion(true);
  // (all it chose given back: the runs after it were its training, their foes shades)
  setWarMode('survival');
  chooseWarTable(false);
  selectTraining(false);
  return pictured;
}

/** the most frames Bertram's round is waited for to bring him to his bar, and how near it he's there (m) */
const ROUND_MOST = 6000;
const AT_BAR = 0.5;
/** frames he's given to say a line whole */
const SAID = 420;

/** Bertram at his bar, asked about the oak his tavern is built round. */
export async function bertram(lab: Lab): Promise<Pictured> {
  await goInto(lab, 'tavern');
  // (met before: a first visit is his welcome, a scene of its own)
  G.profile.talk = { ...G.profile.talk, keeper: { visits: 1, heard: ['start'], next: {} } };
  const [standX, standZ] = villageObject('keeper')!.stand;
  await standAt(lab, standX, standZ, Math.PI / 2);
  const keeper = builtRoom('tavern').keeper!()!;
  const at = new Vec3();
  const atBar = (): boolean => {
    keeper.root.getWorldPosition(at);
    return Math.hypot(at.x - KEEPER_SPOT.x, at.z - KEEPER_SPOT.z) < AT_BAR;
  };
  await lab.until(atBar, ROUND_MOST, 'Bertram never came to his bar');
  openTalk('keeper');
  await lab.step(OPENED);
  const replies = [...document.querySelectorAll<HTMLButtonElement>('#talk .tk-reply')];
  const asked = replies.find((reply) => reply.textContent?.includes('The Ember'));
  if (!asked) throw new Error('lab: readme: Bertram has nothing to say of the Ember & Oak');
  asked.click();
  await lab.step(SAID);
  await lab.mouseTo({ x: innerWidth * 0.44, y: innerHeight * 0.07 });
  await lab.step(2);
  const pictured = await lab.screen('bertram', ['Bertram at his bar, asked about the oak']);
  closeTalk();
  await lab.step(ARRIVED);
  return pictured;
}

/** the game shown: a closed Ruy Lopez, White (the player) to have broken in the middle and Hollis to have answered */
const OPENING = 'e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7 f1e1 b7b5 a4b3 d7d6 c2c3 e8g8 h2h3 c6b8';
const OURS: Move = ['d2', 'd4'];
const HIS: Move = ['b8', 'd7'];
type Move = [from: string, to: string];
/** where the board is seen from, to and with what lens (the library's frame, m; vertical degrees) */
const BOARD = { from: new Vec3(2.75, 1.5, 5), to: new Vec3(3.95, 0.98, 3.3), fov: 54 };

/** The chess window's view `name`, as its button gives it. */
const boardView = (name: string): void => document.querySelector<HTMLElement>(`#chess [data-view="${name}"]`)!.click();

/** A game against Brother Hollis at the library's board, nine moves in, turned to by the free view. */
export async function chess(lab: Lab): Promise<Pictured> {
  await toLobby(lab);
  await villagerGame('hollis', 'talk').open(lab);
  const match = chessMatch()!;
  match.game = new ChessGame();
  for (const move of OPENING.split(' ')) {
    const [from, to] = [squareAt(move.slice(0, 2)), squareAt(move.slice(2))];
    if (match.game.move(from, to) === null) throw new Error(`lab: readme: ${move} is no move there`);
  }
  // (the last two played through the match, which redraws its list of moves and sends his hand to the board)
  if (!moveMatch(squareAt(OURS[0]), squareAt(OURS[1]))) throw new Error('lab: readme: our move was refused');
  await lab.step(2);
  if (!ghostPlays(squareAt(HIS[0]), squareAt(HIS[1]))) throw new Error('lab: readme: his move was refused');
  await lab.step(5 * ARRIVED);
  boardView('seat');
  await lab.step(2 * ARRIVED);
  // (the free view starts from where the camera is)
  const camera = G.camera;
  camera.position.copy(BOARD.from);
  camera.lookAt(BOARD.to);
  camera.fov = BOARD.fov;
  camera.updateMatrixWorld();
  boardView('free');
  await lab.mouseTo({ x: innerWidth * 0.19, y: innerHeight * 0.95 });
  await lab.step(ARRIVED + 30);
  return lab.screen('chess', ['chess with Brother Hollis in the library, Ascendant gear at stake']);
}
