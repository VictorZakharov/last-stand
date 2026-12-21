// `lab ui`'s `coopCreate` state (`../uiKit.ts` `Steps`): Play together opened on its Create room page, each of its
// parts inside the dialog and clear of the others, its words whole (`../uiCoopCreate.ts`).
import { closeCoopDialog, openCoopDialog } from '../uiCoop';
import { clickOn } from '../uiFlicker';
import { createShown, CREATE_CANARY } from '../uiCoopCreate';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 171,
  open: async (lab) => {
    await openCoopDialog(lab);
    await clickOn('#coop .coop-tab-create')();
    await lab.step(3);
  },
  close: closeCoopDialog,
  check: (canary, lab) => createShown('coopCreate', canary, lab),
  canary: caught(CREATE_CANARY),
};
export default STATE;
