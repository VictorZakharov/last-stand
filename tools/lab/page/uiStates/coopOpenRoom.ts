// `lab ui`'s `coopOpenRoom` state (`../uiKit.ts` `Steps`): a room opened from Play together as a player opens it, the
// Create room page, the room opening, the room open and left again, each step read off the whole screen frame by
// frame (`../uiFlicker.ts`; from play: "switching screens seems to flicker with layout shift for previous screen, then
// shows next, can we just show next smoothly? trying from coop open room workflow"). The session is set as the room's
// would be (no relay is asked), and the dialog rendered as the session's events render it. Its canary lets the boxes
// round a held page take the next page's size at once (`HOLD_SIZES` off, `src/ui/kit/sheetHold.ts`), as they did.
import { closeCoopDialog, openCoopDialog } from '../uiCoop';
import { clickOn, FLICKER_CANARY, switchesShown, worstSwitchPictured, type Switches } from '../uiFlicker';
import { caught } from '../uiKit';
import { session } from '../../../../src/net/session';
import { renderCoop } from '../../../../src/ui/coop';
// (as a namespace: an A/B's other tree may not have the hold's sizes, and a named import would stop the module loading)
import * as sheetHold from '../../../../src/ui/kit/sheetHold';
import type { Steps } from '../uiKit';

/** The session as it was before the state, given back as it closes. */
let before: { status: typeof session.status; code: string; opening: boolean } | null = null;

/** The canary's plant: the boxes round a held page sized by it at once, given back by the function it returns. */
function sizesLetGo(): () => void {
  const sizes = (sheetHold as { HOLD_SIZES?: { on: boolean } }).HOLD_SIZES;
  if (sizes) sizes.on = false;
  return () => {
    if (sizes) sizes.on = true;
  };
}

/** The session set to `status` (and opening or not), the dialog rendered as its event renders it. */
function roomBecomes(status: typeof session.status, opening: boolean): () => void {
  return () => {
    session.status = status;
    session.code = status === 'off' ? '' : 'ZCGMS';
    session.opening = opening;
    renderCoop();
  };
}

const SCREEN: Switches = {
  state: 'coopOpenRoom',
  cell: '#coop',
  switches: [
    { name: 'Browse rooms to Create room', go: clickOn('#coop .coop-tab-create') },
    { name: 'Create room to the room opening', go: roomBecomes('hosting', true) },
    { name: 'The room opening to open', go: roomBecomes('hosting', false) },
    { name: 'The room left', go: roomBecomes('off', false) },
  ],
  hide: sizesLetGo,
};

const STATE: Steps = {
  order: 78,
  open: async (lab) => {
    before = { status: session.status, code: session.code, opening: session.opening };
    await openCoopDialog(lab);
    await lab.step(3);
  },
  close: () => {
    if (before) {
      session.status = before.status;
      session.code = before.code;
      session.opening = before.opening;
      before = null;
    }
    closeCoopDialog();
  },
  check: (canary, lab) => switchesShown(lab, SCREEN, canary),
  pictures: worstSwitchPictured,
  canary: caught(FLICKER_CANARY),
};
export default STATE;
