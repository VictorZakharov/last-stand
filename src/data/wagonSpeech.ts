// Seconds from the start of Odo's introduction. The lab film uses the same
// edits and clip starts as the live scene, even when it renders below real time.
export const SET_OUT = 20.2;
export const THANKS_END = 5.78;
export const WAGON_LINES = [
  { at: 0.7, end: 3.32, voice: 'Odo', take: 'enter2', text: 'Ah, a familiar sort of trouble.' },
  { at: 3.48, end: 6.34, voice: 'Rowan', take: 'friend', text: 'So this is the friend you told me about, Odo?' },
  { at: 6.46, end: 10.1, voice: 'Rowan', take: 'cargo', text: 'I’m Rowan. Those crates are bound for Highwarden.' },
  { at: 10.27, end: 13.49, voice: 'Rowan', take: 'warning', text: 'Bandits took the last wagon just beyond the old mill.' },
  { at: 13.61, end: 15.86, voice: 'Rowan', take: 'ask', text: 'Will you see us safely to the castle?' },
  { at: 17.47, end: 19.64, voice: 'Odo', take: 'leave2', text: 'Do come back in one piece.' },
  { at: 19.78, end: 21.99, voice: 'Rowan', take: 'easy', text: 'Come on, girl. Easy now.' },
] as const;

export const wagonLine = (s: number) => WAGON_LINES.find(line => s >= line.at && s < line.end);
export const CRIES = {
  bandits: { text: 'Bandits!', end: 1.32 },
  archers: { text: 'Archers!', end: 1.32 },
  please: { text: 'Please, get them off us!', end: 1.86 },
  hold: { text: 'It won’t hold much longer!', end: 1.85 },
  lost: { text: 'No! We’ve lost everything.', end: 3.75 },
} as const;
export type WagonCry = keyof typeof CRIES;
export type WagonTake = typeof WAGON_LINES[number]['take'] | WagonCry | 'home';
