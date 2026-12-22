// The Hollow Husk's model, registered for the game (its data: data/foes/husk.ts).
import { foeModels } from '../foeKit';
import { buildHusk } from '../models/husk';
import { readyForms } from '../models/form/bodyForm';

void readyForms();
foeModels({ husk: buildHusk });
