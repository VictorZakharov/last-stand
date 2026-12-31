// The road foes build every joint, grip, quiver seat and arrow in
// highwaymen.ts and highwayBow.ts. These helpers only dress those joints.
import type * as Gear from '../../src/entities/models/highwayGear';
import type * as Heads from '../../src/entities/models/highwayHeads';
import type * as Weapons from '../../src/entities/models/highwayWeapons';

export const highwayHead: typeof Heads.highwayHead = () => {};
export const hipQuiver: typeof Weapons.hipQuiver = () => {};
export const roadCleaver: typeof Weapons.roadCleaver = () => {};
export const roadCoat: typeof Gear.roadCoat = () => {};
export const roadLimbs: typeof Gear.roadLimbs = () => {};
