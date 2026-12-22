// What only a bare-handed warrior or Colossus Form does (skills.ts leaves both out), as it answers for every other hero.
import type * as Swat from '../../src/combat/boltSwat';
import type * as Form from '../../src/combat/colossusState';
import type * as Giant from '../../src/combat/skills/colossusActions';

const skip = () => undefined;
const one = () => 1;

export const BOLT_SWAT: typeof Swat.BOLT_SWAT = {
  cone: 10, reach: 1.15, every: 0.5, damage: 140, speed: 20, frenzy: 1, pace: 0.1,
};
export const bareWarrior: typeof Swat.bareWarrior = () => false;
export const tickFistGuard: typeof Swat.tickFistGuard = () => null;

export const endForm: typeof Form.endForm = skip;
export const formed: typeof Form.formed = (_hero, skill) => skill;
export const formPace: typeof Form.formPace = one;
export const formSize: typeof Form.formSize = one;
export const formTaken: typeof Form.formTaken = one;
export const slamAfter: typeof Form.slamAfter = skip;
export const unshaken: typeof Form.unshaken = () => false;
export const giantKey: typeof Giant.giantKey = skip;
export const giantMove: typeof Giant.giantMove = skip;
