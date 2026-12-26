// Film the lamp, clock and planets at 30 fps.
import { mechanismsState } from '../furniture/uiFurnitureMechanisms';
import type { Steps } from '../uiKit';

const STATE: Steps = mechanismsState({
  order: 195,
  screen: '1152x648@1',
  film: ['beacon', 'clock', 'orrery'],
});
export default STATE;
