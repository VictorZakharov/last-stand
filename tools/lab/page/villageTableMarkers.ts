// `lab village --only tableMarkersOverFlags`: the War Table's Crypt and Thornwood buttons over their flags on the map.
// The Hall of Records is built in a worker since #1506, and the flags' places it kept there (`tablePins`) never
// reached the page: both buttons stood one above the other in the map's middle. The room is walked into and the table
// used as a player does (E), and each button is held to its flag as drawn (tableMarkers.ts). `canary` puts the places
// back at the table's middle, as they were, which must be found.
import type { Lab } from './lab';
import type { LightsChecked } from './villageLights';
import { cameraStaged } from '../../../src/core/renderer';
import { backToWarTable, leaveRoom, roomHere } from '../../../src/game/rooms';
import { chooseWarTable } from '../../../src/game/warTable';
import { G } from '../../../src/state';
import { selectTraining } from '../../../src/ui/menus';
import { showVillageCard, villageCardOf } from '../../../src/ui/villageCard';
import { tablePins } from '../../../src/world/warTablePins';
import { markersOverFlags } from './tableMarkers';
import { untilInRealTime } from './villageWaits';

/** the frames the room is waited for (its worker answers in the browser's own time), and the card after E */
const OPENS = 900;
const CARD = 90;
/** the frames the hero stands before E, and the camera and the card are given to come to rest */
const SETTLE = 90;

/** Both buttons over their flags at the table's first view. */
export async function tableMarkersOverFlags(lab: Lab, canary: boolean): Promise<LightsChecked> {
  const placed = { crypt: tablePins.crypt.clone(), forest: tablePins.forest.clone() };
  try {
    backToWarTable(G.player.slot);
    if (!await untilInRealTime(lab, () => roomHere() === 'records', OPENS)) {
      throw new Error('lab: the Hall of Records did not open');
    }
    await lab.step(SETTLE);
    placed.crypt.copy(tablePins.crypt);
    placed.forest.copy(tablePins.forest);
    if (canary) {
      tablePins.crypt.set(0, 0, 0);
      tablePins.forest.set(0, 0, 0);
    }
    await lab.step(1, () => ({ keys: ['e'] }));
    await lab.until(() => villageCardOf()?.use === 'warTable', CARD, 'E never opened the War Table');
    await lab.step(SETTLE);
    if (!cameraStaged()) throw new Error('lab: the camera never went to the War Table\'s map');
    const read = markersOverFlags();
    const lines = read.lines.map((line) => `War Table: ${line}`);
    const moments = [await lab.screen('the War Table\'s map', lines)];
    if (canary) return { lines, problems: [], caught: read.problems.length > 0, moments };
    return { lines, problems: read.problems.map((problem) => `War Table: ${problem}`), caught: null, moments };
  } finally {
    tablePins.crypt.copy(placed.crypt);
    tablePins.forest.copy(placed.forest);
    showVillageCard(null);
    chooseWarTable(false);
    selectTraining(false);
    leaveRoom();
    await lab.step(SETTLE);
  }
}
