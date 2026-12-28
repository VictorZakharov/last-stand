// `lab ui`'s `castleHudTouch` state (`../uiKit.ts` `Steps`): Highwarden's HUD on touch (`../uiCastleHud.ts`).
import { castleHudCanary, castleHudShown, closeCastleHud, openCastleHud } from '../uiCastleHud';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 132,
  open: (lab) => openCastleHud(lab, true),
  close: closeCastleHud,
  check: castleHudShown,
  canary: castleHudCanary,
};
export default STATE;
