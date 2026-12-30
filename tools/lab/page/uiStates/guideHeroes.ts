// `lab ui`'s `guideHeroes` state (`../uiKit.ts` `Steps`): every hero's page of the guide, in every way he fights
// (`../uiGuideHeroes.ts`).
import {
  closeGuideHeroes, GUIDE_HEROES_CANARY, guideHeroesPictures, guideHeroesShown, openGuideHeroes,
} from '../uiGuideHeroes';
import { caught, type Steps } from '../uiKit';

const STATE: Steps = {
  order: 45,
  open: openGuideHeroes,
  close: closeGuideHeroes,
  check: guideHeroesShown,
  pictures: guideHeroesPictures,
  canary: caught(GUIDE_HEROES_CANARY),
};
export default STATE;
