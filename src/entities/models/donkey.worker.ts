// Makes the donkey's geometry off the main thread as the game loads (models/donkeyParts.ts `askDonkey`), once a build of
// the game: kept for the visits after.
import { keepAll, kept } from '../../core/kept';
import { donkeyPartsSteps, packDonkey, type PackedDonkey } from './donkeyParts';
import { built } from './steps';

async function make(): Promise<void> {
  const saved = await kept<PackedDonkey>('donkey').catch(() => undefined);
  if (saved) { self.postMessage(saved); self.close(); return; }
  const packed = packDonkey(built(donkeyPartsSteps()));
  const writing = keepAll([['donkey', packed]]);
  self.postMessage(packed);
  await writing;
  self.close();
}

// (the page makes it where this fails)
void make().catch(() => { self.postMessage(null); self.close(); });
