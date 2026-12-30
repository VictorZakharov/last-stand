// His hands before the map he holds, as the screen shows them (entities/heldMap.ts poses them). Brought closer, the flat map is
// drawn over the frame and so over his hands (ui/villageMapSheet.ts), and his thumbs sank into the paper: so it's left out where
// they show, by the very pixels of his arms nearer than the paper (engine/outlined.ts `beforePictures`). Left out first round a
// line down each thumb, soft at its edge, his skin was blurred into the map there, and where he was wider than the line's reach
// the sheet's edge was drawn across him (from the owner: "still some hand related bugs on zoom").
import type { Node } from '../engine/api/index.ts';
import { beforePictures } from '../engine/outlined';
import type { Model } from '../types';
import { armsOf } from './viewModel';

/** how much nearer than the paper is before it (m): the sheet's own pixels aren't */
const BEFORE_PAPER = 0.001;
/** the flat map told that something is before it (`uiCutPicture`), and the shade that lays: none to speak of, off the screen. The
 *  paper in his hands has next to none by his thumbs, and one drawn round them came up dark as the map was brought closer */
const NO_SHADE: readonly number[] = [-9, -9, -9, -9, -9, -9, -9, -9, 0.001, 0.001, 0.001, 0.001, 1];
/** none of his hands */
const NONE: readonly Node[] = [];

/** whether he holds a map brought closer */
let held = false;
/** a harness's: the flat map drawn over them, as it was; the fingers behind the paper taken for being before it */
export const THUMBS_SHOWN = { over: true, behindToo: false };

/** What of `model`'s arms is nearer than the sheet he holds `ahead` m before his eyes is before the flat map. */
export function handsBefore(model: Model, ahead: number): void {
  beforePictures(armsOf(model), THUMBS_SHOWN.behindToo ? 2 * ahead : ahead - BEFORE_PAPER);
  held = true;
}

/** He holds none any more, or holds it whole. */
export function noHandsBefore(): void {
  if (held) beforePictures(NONE, 0);
  held = false;
}

/** What the flat map is told of his hands before it (`PanelLook.picture`'s `cut`), or none are. */
export const handsOnMap = (): readonly number[] | null => (held && THUMBS_SHOWN.over ? NO_SHADE : null);
