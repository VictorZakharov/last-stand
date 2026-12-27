// Only one instance of a workpiece belongs to the room. Either resident can
// work on it. On a revisit the current clock supplies the whole pose.
import type { Home } from '../data/neighbours';
import type { Node } from '../engine/api/index.ts';
import { candleBench, waxTravel } from './candleBench';
import { applePress } from './applePress';
import { dyeBlock } from './dyeBlock';
import { potterWheel, wheelAngle } from './potterWheel';
import type { Errand } from './neighbourDay';

export interface Workshop {
  work: Node;
  update: (errand?: Errand, time?: number, hour?: number) => void;
}

export function workshop(home: Home, group: Node): Workshop | undefined {
  if (home === 'apiary') {
    const { root, candle, roll } = candleBench();
    group.add(root);
    return {
      work: candle,
      update: e => roll(e?.task === 'rollWax' ? waxTravel(e.at, e.duration) : 0),
    };
  }
  if (home === 'pottery') {
    const { root, head } = potterWheel();
    group.add(root);
    return {
      work: head,
      update(e) { head.rotation.y = e?.task === 'turnClay' ? wheelAngle(e.at, e.duration) : 0; },
    };
  }
  if (home === 'dyehouse' || home === 'orchard') {
    const bench = home === 'orchard' ? applePress() : dyeBlock();
    group.add(bench.root);
    return bench;
  }
}
