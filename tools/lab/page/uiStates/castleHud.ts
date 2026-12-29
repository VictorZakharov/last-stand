// `lab ui`'s `castleHud` state (`../uiKit.ts` `Steps`): the HUD in Highwarden (`../uiCastleHud.ts`).
import { castleHudCanary, castleHudShown, closeCastleHud, openCastleHud } from '../uiCastleHud';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 131,
  open: (lab) => openCastleHud(lab, false),
  close: closeCastleHud,
  check: castleHudShown,
  canary: castleHudCanary,
};
export default STATE;
