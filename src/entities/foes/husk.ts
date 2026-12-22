// The Hollow Husk's model, registered for the game (its data: data/foes/husk.ts).
import { foeModelSteps } from '../foeKit';
import { huskSteps } from '../models/husk';
import { readyForms } from '../models/form/bodyForm';

void readyForms();
foeModelSteps({ husk: huskSteps });
