// The village tour's words: the narrator's script, one clip a stop, in the order the voice file says them (and the order
// the camera visits them). Pure data with no imports, so the clip cutter in tools/music reads the same text the captions
// show. Each stop's `at` is the subject the camera looks at (data/tour.ts places it); `needs` is a feature of the build
// the stop needs, left out where the build has none (the ruins: only the Trials' build has them).

export type TourStopId =
  | 'open' | 'gate' | 'fountain' | 'hall' | 'library' | 'tavern' | 'shop' | 'stash' | 'campfire' | 'yard' | 'ruins'
  | 'portals' | 'close';

export interface TourLine { id: TourStopId; text: string; needs?: 'ruins' }

export const TOUR_SCRIPT: readonly TourLine[] = [
  { id: 'open', text: 'Welcome to Wardenhollow, the last town standing. Here is a short look around.' },
  { id: 'gate', text: 'Wardenhollow is ringed by a wooden palisade. Beyond its gates lie the Crypt and the Thornwood, where every battle begins.' },
  { id: 'fountain', text: 'At the heart of the village is the square, with its old stone fountain. Paths lead from here to every corner of the town.' },
  { id: 'hall', text: 'The hall of heroes stands on the terrace above. Here you choose your hero, and can change them at any time.' },
  { id: 'library', text: 'The library is home to Brother Hollis, the village scholar. Study the foes you have met, and gain a small bonus against them.' },
  { id: 'tavern', text: 'The tavern serves a few ales, each with a small lasting boost. The keeper, Bertram, is also a fine source of rumours.' },
  { id: 'shop', text: "Odo's shop buys the gear you bring back, and sells curios to decorate your homestead." },
  { id: 'stash', text: 'Your gear is kept in two stashes: one at your homestead, and another in front of the hall of heroes. Whatever you store in either is safe between runs.' },
  { id: 'campfire', text: 'At the campfire, you can start a game with friends, or join one. Beside it, the chronicle holds your saved heroes.' },
  { id: 'yard', text: 'The training yard has dummies to practise on. The notice board nearby explains how to play.' },
  { id: 'ruins', needs: 'ruins', text: 'Behind the hall lie old ruins, long asleep. Brother Hollis may know more.' },
  { id: 'portals', text: 'Two portals lead out of the village: the Crypt, and the Thornwood. After every wave, bank your loot and leave, or press on for greater rewards.' },
  { id: 'close', text: 'That is Wardenhollow. Your last stand begins here.' },
];
