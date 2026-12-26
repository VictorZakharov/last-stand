// Film these placed designs at 30 fps.
import { mechanismsState } from '../furniture/uiFurnitureMechanisms';
import type { Steps } from '../uiKit';

const STATE: Steps = mechanismsState({
  order: 197,
  screen: '1152x648@1',
  film: ['wheel', 'apothecary', 'telescope'],
});
export default STATE;
