// The Elder Thornheart's model (the Barkhide Hulk's, grown), registered for the game (its data: data/foes/thornheart.ts).
import { foeModels } from '../foeKit';
import { bossList } from '../models/form/lay';
import { buildTreant } from '../models/treant';

export const ready = bossList('thornheart');

foeModels({ thornheart: () => buildTreant('thornheart') });
