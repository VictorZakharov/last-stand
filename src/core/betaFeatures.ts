// Features merged before they're done, for whoever wants to try them (the pause menu's Settings, Beta features): off in
// production till the player switches one on, on in every PR's preview and dev build (from the owner: "we need to keep
// the portal to castle only in PRs", "add a flag in menu like Beta feature to try", "castle will be on by default on
// all PR branches"). The player's own choice wins everywhere, and goes with their account (loot/cloud.ts `SHARED_ENTRIES`).
//
// Read once, as the page starts: what's built at boot is built by it, so a choice made in the menu holds from the next
// load (`betaPending`). It's read here, as the module loads, and never set by one of main.ts's first imports (as
// core/pageCanvas.ts sets the kept cookies): the village's tables are made as they load, and a build's chunks load them
// before anything of main.ts's own. The arch then stood in dev and in no build (`lab pwa --part castle`). A worker has no
// storage: whoever starts one that builds by a feature sends it `betasOn()`, and it says so before it builds
// (`setBetas`). It imports nothing, so data and workers may read it.
declare const __DEV_TOOLS__: boolean;

/** Every feature a player may try before it's done. */
export const BETA_FEATURES = ['castle'] as const;
export type BetaFeature = (typeof BETA_FEATURES)[number];

/** Where the player's choice for `feature` is kept (local storage: 'on' or 'off', nothing where they've made none). */
export const betaEntry = (feature: BetaFeature): string => `last-stand.beta.${feature}.v1`;

/** Whether this build has every beta feature on where the player hasn't chosen: a dev build's, or a preview's
 *  (`__DEV_TOOLS__`, set by the preview's Docker build alone: vite.config.ts). */
const onHere = (): boolean => Boolean(import.meta.env?.DEV) || (typeof __DEV_TOOLS__ !== 'undefined' && __DEV_TOOLS__);

/** What the player chose for `feature`, or null where they've made no choice (or there's no storage: off, a worker). */
function chosen(feature: BetaFeature): boolean | null {
  try {
    const kept = localStorage.getItem(betaEntry(feature));
    return kept === 'on' ? true : kept === 'off' ? false : null;
  } catch {
    return null;
  }
}

/** Whether `feature` will be on at the next load: the player's choice, else the build's. */
export const betaWanted = (feature: BetaFeature): boolean => chosen(feature) ?? onHere();

/** the features on in this page (or worker), as it started */
let on: ReadonlySet<BetaFeature> = new Set(BETA_FEATURES.filter(betaWanted));

/** Whether `feature` is on in this page. */
export const betaOn = (feature: BetaFeature): boolean => on.has(feature);

/** Whether what's marked as `feature`'s (`beta` on a house, a place or an object) is offered here: always where it's no
 *  beta feature's. */
export const offered = (thing: { beta?: BetaFeature }): boolean => !thing.beta || betaOn(thing.beta);

/** The features on in this page, for a worker of its own (`setBetas`). */
export const betasOn = (): BetaFeature[] => [...on];

/** The features on in the page that started this worker, before it builds by any. */
export function setBetas(features: readonly BetaFeature[]): void {
  on = new Set(features);
}

/** Whether the player's choice for `feature` waits for a reload. */
export const betaPending = (feature: BetaFeature): boolean => betaWanted(feature) !== betaOn(feature);

/** Keeps the player's choice for `feature`, from the next load on. */
export function chooseBeta(feature: BetaFeature, wanted: boolean): void {
  try {
    localStorage.setItem(betaEntry(feature), wanted ? 'on' : 'off');
  } catch {
    // (storage off: the build's own choice next time)
  }
}
