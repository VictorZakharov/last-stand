// Film the two seafaring designs at 30 fps.
import { mechanismsState } from '../furniture/uiFurnitureMechanisms';
import type { Steps } from '../uiKit';

const STATE: Steps = mechanismsState({
  order: 194,
  screen: '1152x648@1',
  film: ['voyager', 'tideGlobe'],
});
export default STATE;
