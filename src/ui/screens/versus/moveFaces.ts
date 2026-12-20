// A foe's move as its slot on the bottom bar shows it (ui/screens/versus): a glyph and its colour by what the move
// does, read off its name as the hero's skills have theirs (`SkillDef.icon`). A move no word here names takes the
// plain diamond in the bar's own gold.

/** a move's face: its glyph and the colour it glows in */
export interface MoveFace { glyph: string; color: string }

/** what a move does, by a word of its name, and its face; the first that matches is taken */
const FACES: [RegExp, MoveFace][] = [
  [/strike|swipe|slash|smite/i, { glyph: '⚔', color: '#f0c890' }],
  [/slam|quake|earth/i, { glyph: '✹', color: '#e09a52' }],
  [/bolt|beam|light|shard/i, { glyph: 'ϟ', color: '#8fd8ff' }],
  [/blink/i, { glyph: '✧', color: '#c79bff' }],
  [/duck|burrow/i, { glyph: '⤓', color: '#9fe0c0' }],
  [/throw|hurl|toss|volley/i, { glyph: '➶', color: '#e8b860' }],
  [/summon|raise|choir|hands/i, { glyph: '☠', color: '#b7f08a' }],
  [/charge|gore/i, { glyph: '➹', color: '#ff7a4a' }],
  [/toll|dirge/i, { glyph: '♪', color: '#f0d070' }],
  [/breath/i, { glyph: '☄', color: '#ff9a40' }],
  [/branch|root/i, { glyph: '❦', color: '#7fd06a' }],
  [/mend/i, { glyph: '✚', color: '#ff6f7a' }],
];
const PLAIN: MoveFace = { glyph: '◆', color: '#ffb070' };

/** The face of the move named `name`. */
export function moveFace(name: string): MoveFace {
  for (const [words, face] of FACES) if (words.test(name)) return face;
  return PLAIN;
}

// --- painted icons ------------------------------------------------------------------------------------------------
// Each move's painted icon (`src/ui/skillArt/foes/foe-<art>.webp`, made by `npm run icons -- add <art> <picture>
// --foe`): only their addresses are in the bundle, each fetched as a slot first shows it, and kept out of the
// install's download (`assets/foe-` in scripts/pwa.ts): most players never play a foe.
const ART = new Map<string, string>();
for (const [path, url] of Object.entries(import.meta.glob<string>('../../skillArt/foes/foe-*.webp',
  { eager: true, query: '?url', import: 'default' }))) {
  ART.set(path.slice(path.lastIndexOf('/foe-') + 5, -5), url);
}

/** each move's art by its name; a move two foes make differently, by the foe's model */
const ART_OF: Record<string, string | Record<string, string>> = {
  'Bomb Skull': 'bombSkull', Beam: 'beam', Blink: 'blink', Bolt: { sporecaller: 'sporeShot', '': 'voidBolt' },
  Branches: 'branches', Breath: 'breath', Burrow: 'burrow', Charge: 'charge', Choir: 'choir', Dirge: 'dirge',
  Duck: 'duck', Earth: 'earthCage', Gore: 'gore', 'Grave Slam': 'graveSlam', Hands: 'graveHands', Hurl: 'hurl',
  Lights: 'lights', Mend: 'mend', 'Poison Skull': 'poisonSkull', Quake: 'quake', Raise: 'raise', Roots: 'roots',
  'Shoulder Charge': 'shoulderCharge', Shards: 'shards', 'Skull Volley': 'skullVolley',
  Slam: { brute: 'fistSlam', barkhulk: 'fistSlam', '': 'groundSlam' }, Slash: 'runeSlash', Smite: 'smite',
  Strike: 'strike', Summon: 'summon', Swipe: 'swipe', Throw: { barkhulk: 'vineLash', '': 'lavaChunk' },
  Toll: 'toll', Toss: 'toss', Volley: 'volley',
};

/** The address of the painted icon of the move named `name` as foe model `model` makes it; none: its glyph. */
export function moveArt(name: string, model: string): string | undefined {
  const of = ART_OF[name];
  const art = typeof of === 'string' ? of : of?.[model] ?? of?.[''];
  return art ? ART.get(art) : undefined;
}

/** Every move's art named above that has no icon (the lab's: `lab ui --states versus`). */
export const artMissing = (): string[] => Object.values(ART_OF)
  .flatMap((of) => typeof of === 'string' ? [of] : Object.values(of)).filter((art) => !ART.has(art));
