// The Marble Bust's stone parts made off the page (#1506, bustAhead.ts): it's sent the grown head, builds the bust once
// and sends its stone parts, carved and their veins painted: on the page, painted as the Homestead's door was held, they
// were a piece of 113 ms (`lab ui --states roomsHeld --cold --profile`).
import { bustStones } from './decor/bust';
import type { BustFace } from './bustHead';
import { packStones } from './bustStonesPacked';

self.onmessage = ({ data }: MessageEvent<BustFace>) => {
  const { packed, buffers } = packStones(bustStones(data));
  self.postMessage(packed, { transfer: buffers });
  self.close();
};
