// Makes the donkey's geometry off the main thread as the game loads (models/donkeyParts.ts `askDonkey`), once a build of
// the game: kept for the visits after.
import { keepAll, kept } from '../../core/kept';
import { tugFit } from './donkeyHitch';
import { donkeyPartsSteps, packDonkey, type PackedDonkey } from './donkeyParts';
import { built } from './steps';

async function make(x: number): Promise<void> {
  const { key } = tugFit(x);
  const saved = await kept<PackedDonkey>(key).catch(() => undefined);
  if (saved) { self.postMessage(saved); self.close(); return; }
  const packed = packDonkey(built(donkeyPartsSteps(x)));
  const writing = keepAll([[key, packed]]);
  self.postMessage(packed);
  await writing;
  self.close();
}

// (the page makes it where this fails)
self.onmessage = ({ data }: MessageEvent<number>) => {
  void make(data).catch(() => { self.postMessage(null); self.close(); });
};
