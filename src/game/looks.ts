// A hero's look (data/heroLooks.ts) where the game needs it: as a profile keeps it, as the head his builds take where
// they're given none, and grown ahead where a player is about to pick one. A look is the head grown for him off the page
// (models/person/heroHead.ts) and his hands' skin: any hero of his class is put in another as he stands (`Player.wearLook`).
import { CLASSES, CLASS_IDS } from '../data/classes/index';
import { lookDef, lookOf, looksOf, type HeroLook } from '../data/heroLooks';
import { chooseHead } from '../entities/models/head';
import { heroesAhead } from '../entities/models/person/puttingOn';
import type { HeroWho } from '../entities/models/person/who';
import { peekProfile, saveProfile } from '../loot/profile';
import type { Profile } from '../types';

/** The look `profile` keeps (its class's first and his own hair colour where it keeps none). */
export const profileLook = (profile: Profile): HeroLook => lookOf(CLASSES[profile.classId].model, profile.look);

/** Whose head class `classId`'s hero has in look `look`. */
export const lookHead = (classId: string, look: HeroLook): HeroWho => lookDef(CLASSES[classId].model, look.preset)!.face;

/** The other looks of the hero of class `id`, who's seen in look `shown`, grown before one is picked. */
export function previewLooks(id: string, shown: string, told?: string): void {
  heroesAhead(looksOf(CLASSES[id].model).filter((def) => def.id !== shown).map((def) => def.face), told);
}

/** Each class's look in save slot `slot` made the head its builds take where they're given none (the warm-ups', the
 *  hall's): returned, the class `shown`'s first. */
export function chooseLooks(slot: number, shown: string): HeroWho[] {
  return [shown, ...CLASS_IDS.filter((c) => c !== shown)].map((id) => {
    const { model } = CLASSES[id];
    const who = lookHead(id, lookOf(model, peekProfile(id, slot)?.look));
    chooseHead(model, who);
    return who;
  });
}

/** `look` kept as `profile`'s (in the save slot in play, and so its cloud save), and his class's builds that are given
 *  no look take it from now on (`chooseHead`: the warm-ups'). */
export function pickLook(profile: Profile, look: HeroLook): void {
  profile.look = { preset: look.preset, hair: look.hair };
  saveProfile(profile);
  chooseHead(CLASSES[profile.classId].model, lookHead(profile.classId, look));
}
