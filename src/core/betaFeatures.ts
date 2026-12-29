// Features merged before they're done, for whoever wants to try them (the pause menu's Settings, Beta features): off in
// production till the player switches one on, on in every PR's preview and dev build (from the owner: "we need to keep
// the portal to castle only in PRs", "add a flag in menu like Beta feature to try", "castle will be on by default on
// all PR branches"). The player's own choice wins but in a party (below), and goes with their account (loot/cloud.ts
// `SHARED_ENTRIES`).
//
// A choice takes effect at once, with no reload (from the owner: "why do we need to reload the game to show the castle
// portal?"): `betaOn` says how a feature stands now, and whoever has something to do as one changes asks to be told
// (`onBetaChange`). So nothing is built, listed or left out by a feature as a module loads or the world is built: a
// table kept what it read then for good. What stands in the world for a feature stands whether it's on or not, and
// says which it is (the castle's arch, dark while it's off: world/places/castle.ts).
//
// In co-op the whole party plays by the host's choices (`holdBetas`, from net/session.ts), which nobody can change till
// they leave the room (from the owner: "if in coop, they should not be able to change what they're playing, and guests
// should respect host's selection"). It imports nothing, so data and workers may read it.
declare const __DEV_TOOLS__: boolean;

/** Every feature a player may try before it's done. */
export const BETA_FEATURES = ['castle'] as const;
export type BetaFeature = (typeof BETA_FEATURES)[number];

/** Where the player's choice for `feature` is kept (local storage: 'on' or 'off', nothing where they've made none). */
export const betaEntry = (feature: BetaFeature): string => `last-stand.beta.${feature}.v1`;

/** Where it's kept that the player has been told of `feature` (local storage: '1'). */
export const betaToldEntry = (feature: BetaFeature): string => `last-stand.beta.${feature}.told.v1`;

/** Whether this build has every beta feature on where the player hasn't chosen: a dev build's, or a preview's
 *  (`__DEV_TOOLS__`, set by the preview's Docker build alone: vite.config.ts). */
const onHere = (): boolean => Boolean(import.meta.env?.DEV) || (typeof __DEV_TOOLS__ !== 'undefined' && __DEV_TOOLS__);

/** What's stored under `entry`, or null (also with no storage: turned off, or a worker, which can't know the choice). */
function stored(entry: string): string | null {
  try {
    return localStorage.getItem(entry);
  } catch {
    return null;
  }
}

/** `value` stored under `entry`; false with no storage, where what's chosen holds for this visit alone. */
function store(entry: string, value: string): boolean {
  try {
    localStorage.setItem(entry, value);
    return true;
  } catch {
    return false;
  }
}

/** What the player chose for `feature` as stored, or null where they've made no choice. */
function storedChoice(feature: BetaFeature): boolean | null {
  const kept = stored(betaEntry(feature));
  if (kept === 'on') return true;
  return kept === 'off' ? false : null;
}

/** the player's own choices, kept in memory: `betaOn` is asked every frame, and nothing a frame reads storage */
const chosen = new Map<BetaFeature, boolean | null>(BETA_FEATURES.map((feature) => [feature, storedChoice(feature)]));
/** the choices storage wouldn't take, held for this visit: read again, storage still has the one before */
const unkept = new Set<BetaFeature>();
/** the party's, while in a room (`holdBetas`) */
let held: ReadonlySet<BetaFeature> | null = null;

/** What the player chose for `feature`, or null where they've made no choice. */
export const betaChoice = (feature: BetaFeature): boolean | null => chosen.get(feature) ?? null;

/** Whether `feature` is on for this player out of a party: their choice, else the build's. */
export const betaWanted = (feature: BetaFeature): boolean => betaChoice(feature) ?? onHere();

/** Whether `feature` is on now: the party's in a room, else the player's own. */
export const betaOn = (feature: BetaFeature): boolean => (held ? held.has(feature) : betaWanted(feature));

/** Whether what's marked as `feature`'s (`beta` on a house or an object) is open here now: always where it's no beta
 *  feature's. */
export const offered = (thing: { beta?: BetaFeature }): boolean => !thing.beta || betaOn(thing.beta);

/** The features on now, for the welcome a host gives a guest. */
export const betasOn = (): BetaFeature[] => BETA_FEATURES.filter(betaOn);

const listeners: (() => void)[] = [];

/** `told` called once how the features stand may have changed, however that came: the menu, the account, another tab,
 *  a party joined or left. It asks `betaOn` itself, and does nothing where nothing of its own changed. */
export function onBetaChange(told: () => void): void {
  listeners.push(told);
}

const tellAll = (): void => { for (const told of listeners) told(); };

/** The player's choice for `feature`, kept and in effect at once. Nothing in a party, which plays by its host's.
 *  Whoever chooses knows of the feature, so they aren't told of it after. */
export function chooseBeta(feature: BetaFeature, wanted: boolean): void {
  if (held) return;
  if (store(betaEntry(feature), wanted ? 'on' : 'off')) unkept.delete(feature);
  else unkept.add(feature);
  toldOfBeta(feature);
  chosen.set(feature, wanted);
  tellAll();
}

/** The player's choices read again: written by the account's copy or another tab, not by `chooseBeta`. */
export function readBetasAgain(): void {
  notices.clear();
  for (const feature of BETA_FEATURES) if (!unkept.has(feature)) chosen.set(feature, storedChoice(feature));
  tellAll();
}

/** The features `on` held till they're let go (null), whatever the player chose: a room's, its host's. */
export function holdBetas(on: readonly BetaFeature[] | null): void {
  held = on && new Set(on);
  tellAll();
}

/** Whether a party holds the features, so the player can't switch any. */
export const betasHeld = (): boolean => held !== null;

/** `said`, as a host's welcome names the features on in its room, with only those this game knows. */
export const readBetas = (said: unknown): BetaFeature[] =>
  (Array.isArray(said) ? BETA_FEATURES.filter((feature) => said.includes(feature)) : []);

/** the features the player was told of this visit, where there's no storage to keep it */
const toldHere = new Set<BetaFeature>();

// The idle village checks for notices repeatedly. Refresh the saved flags only on an account or tab change.
const notices = new Map<BetaFeature, boolean>();

/** Whether the player has still to be told of `feature`: once on a device, or on any with their account, and never
 *  where they've switched it off. */
export function betaUntold(feature: BetaFeature): boolean {
  if (betaChoice(feature) === false || toldHere.has(feature)) return false;
  if (!notices.has(feature)) notices.set(feature, stored(betaToldEntry(feature)) !== null);
  return !notices.get(feature);
}

/** The player told of `feature`. */
export function toldOfBeta(feature: BetaFeature): void {
  if (store(betaToldEntry(feature), '1')) notices.set(feature, true);
  else toldHere.add(feature);
}
