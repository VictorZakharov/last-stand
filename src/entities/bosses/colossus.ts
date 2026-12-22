// The Hollow Colossus's model (the Cinder Brute's, grown), registered for the game (its data: data/foes/colossus.ts).
import { foeModels } from '../foeKit';
import { buildBrute } from '../models/brute';
import { bossList } from '../models/form/lay';

export const ready = bossList('colossus');

foeModels({ colossus: () => buildBrute('colossus') });
