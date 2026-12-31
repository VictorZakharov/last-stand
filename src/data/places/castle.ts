// Only a shut gate offers the beta notice. An open gate is ordinary ground,
// including for clicks, the touch stick and players escorting Rowan.
import { betaOn } from '../../core/betaFeatures';
import type { VillageObject } from '../village';
import { atGate } from '../villageGrown';

/** Its object, made as data/village.ts lists every place's. */
export const place = (): VillageObject => ({
  id: 'castleArch', use: 'enter', into: 'wagon', at: atGate(0, 0), reach: 2.65,
  stand: atGate(0, 0.72), label: 2.45, tall: 4.8,
  name: 'Highwarden Road', verb: 'Try', beta: 'castle', away: () => betaOn('castle'),
});
