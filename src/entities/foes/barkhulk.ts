// The Barkhide Hulk's model, registered for the game (its data: data/foes/barkhulk.ts).
import { foeModelSteps } from '../foeKit';
import { treantSteps } from '../models/treant';

foeModelSteps({ barkhulk: () => treantSteps('barkhulk') });
