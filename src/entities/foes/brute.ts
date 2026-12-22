// The Cinder Brute's model, registered for the game (its data: data/foes/brute.ts).
import { foeModelSteps } from '../foeKit';
import { bruteSteps } from '../models/brute';

foeModelSteps({ brute: () => bruteSteps('brute') });
