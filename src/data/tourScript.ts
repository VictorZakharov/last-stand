// The village tour's words: the narrator's script, one clip a stop, in the order the voice file says them. Pure data with
// no imports, so the clip cutter in tools/music reads the same text the captions show.

export type TourStopId = 'open' | 'home' | 'hall' | 'villagers' | 'campfire' | 'yard' | 'thornwood' | 'crypt' | 'close';

export interface TourLine { id: TourStopId; text: string }

export const TOUR_SCRIPT: readonly TourLine[] = [
  { id: 'open', text: 'Welcome to Wardenhollow. See that cottage across the square?' },
  { id: 'home', text: "It's yours. Keep your gear in the stash, and decorate it however you like." },
  { id: 'hall', text: 'Next, the hall of heroes. Three to choose from.' },
  { id: 'villagers', text: 'Explore the village. There are plenty of villagers to talk to, and they might help you along the way.' },
  { id: 'campfire', text: 'At the campfire, form a party with your friends. Then face the horde together.' },
  { id: 'yard', text: 'Need a little practice? Try the training yard.' },
  { id: 'thornwood', text: 'Here is the portal to Thornwood.' },
  { id: 'crypt', text: 'And here is the portal to the Crypt.' },
  { id: 'close', text: 'Your last stand begins here.' },
];
