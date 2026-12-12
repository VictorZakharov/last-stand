// The heroes' emotes (#993; data/emotes.ts): in the village (the square and its houses alike, never in a run or the
// hall of heroes) the hero waves, cheers, claps or dances where he stands, picked from the list X opens (or the touch
// Emotes button: ui/screens/emotes/), or sits down on the ground where he stands (`Sitting.sitHere`, the sit a fire's
// floor gives him). An emote eases his arms in over his own pose and back out of it (`EMOTE.ease`; posed by
// entities/models/emotePose.ts through the hook his model calls over its arms, entities/heroEmote.ts), his weapon and
// shield put away on his model meanwhile (his gear unchanged, as the library's study puts them away: a clap with an
// axe in hand reads as nothing), and ends by itself (the wave, the cheer, the clap) or as he moves, casts, attacks,
// goes to sit or leaves the village. In co-op each game tells the others of its own hero's (`ctl` `emote`, `e` its id,
// '' as it ends), and each poses its copy of him; the sit is the sit's own (its state, net/session.ts's `sw`...).
// What a partner who joins later never hears of: an emote begun before he came.
import { G } from '../state';
import { EMOTE, emoteOf, type EmoteId } from '../data/emotes';
import { heroEmote } from '../entities/heroEmote';
import { heroReading } from '../entities/heroReading';
import { emotePose } from '../entities/models/emotePose';
import { input, isDown, wasPressed } from '../core/input';
import { SKILL_KEYS } from '../loot/loadoutFit';
import { onMessages } from '../net/messages';
import { sendTavern } from '../net/session';
import type { Player } from '../entities/player';

/** A hero's emote under way: which, how long it has played (s), how far his arms are in it (0 to 1), whether it's
 *  going (his arms easing back out), and whether his weapon was put away for it. */
interface Playing { id: EmoteId; t: number; w: number; ending: boolean; putAway: boolean }

/** every hero playing an emote on this game: its own and its partners' copies */
const playing = new Map<Player, Playing>();

/** the keys that walk him (any held ends an emote: the stick and a click's walk too, `endsLocal`) */
const MOVE_KEYS = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'];

/** Whether the local hero may emote here and now: in the village (a house too), not in the hall of heroes, alive. */
export const emotesHere = (): boolean =>
  G.mode === 'menu' && !!G.player && G.player.alive && !G.arena.hallShown && !heroReading.holds(G.player);

/** Whether emote `id` can be played now (`emotesHere`): sat or on his way to a seat, none (the Sit gets him up no
 *  sooner than any key does, and the rest want him standing). */
export const emoteFree = (_id: EmoteId): boolean => emotesHere() && !G.player.sitting.under;

/** Hero `p's emote now (a partner's copy too), if one plays and isn't easing out. */
export function emotePlayingOf(p: Player): EmoteId | null {
  const e = playing.get(p);
  return e && !e.ending ? e.id : null;
}

/** Hero `p's emote ended at once, nobody told (a harness's: a partner's copy let go as if its word never came). */
export const dropEmoteOf = (p: Player): void => endEmote(p, false, true);

/** The local hero's emote now, if one plays (not one easing out). */
export function emotePlaying(): EmoteId | null {
  const e = G.player ? playing.get(G.player) : undefined;
  return e && !e.ending ? e.id : null;
}

/** The local hero plays emote `id` (the list's pick): told to the party. Returns whether it began. */
export function playEmote(id: EmoteId): boolean {
  if (!emoteFree(id)) return false;
  const p = G.player;
  if (id === 'sit') {
    endEmote(p, true, true);
    return p.sitting.sitHere(p);
  }
  begin(p, id);
  sendTavern({ t: 'emote', e: id });
  return true;
}

/** The local hero's emote ended (eased out), and the party told. */
export function stopEmote(): void {
  if (G.player) endEmote(G.player, true);
}

/** Hero `p` begins emote `id` (one he plays already gives way to it at once). */
function begin(p: Player, id: EmoteId): void {
  const was = playing.get(p);
  const putAway = was?.putAway ?? putWeaponAway(p);
  playing.set(p, { id, t: 0, w: was ? was.w : 0, ending: false, putAway });
}

/** Hero `p`'s emote ended: eased out, or at once (`now`: his weapon back with no wait); `tell`: his own, the party told. */
function endEmote(p: Player, tell: boolean, now = false): void {
  const e = playing.get(p);
  if (!e) return;
  if (tell && p.local && !e.ending) sendTavern({ t: 'emote', e: '' });
  e.ending = true;
  if (now) done(p, e);
}

/** His emote done: his weapon back on his model, as his gear has it now. */
function done(p: Player, e: Playing): void {
  playing.delete(p);
  if (e.putAway) p.model.setGear?.({ ...p.gear });
}

/** his weapon, its off hand's and his shield put away on his model alone (his gear unchanged); whether any was out */
function putWeaponAway(p: Player): boolean {
  const g = p.gear;
  if (!g.weapon && !g.offWeapon && !g.shield) return false;
  p.model.setGear?.({ ...g, weapon: null, offWeapon: null, shield: false, twoHanded: false });
  return true;
}

/** Whether the local hero does something that ends an emote: walks (a key, the stick, a click's walk), casts or
 *  attacks (a skill's key, a cast, a channel, a dash), goes to sit or to read, or leaves where emotes are played. */
function endsLocal(p: Player, e: Playing): boolean {
  if (MOVE_KEYS.some((k) => isDown(k)) || input.stick.x || input.stick.y || p.walkTo) return true;
  if (SKILL_KEYS.some((k) => isDown(k) || wasPressed(k)) || p.casting || p.channel || p.dash) return true;
  return e.t > EMOTE.settle && Math.hypot(p.vel.x, p.vel.z) > EMOTE.moving;
}

/** Whether a partner's copy has moved off or sat down (his game's word that it ended may come late, or not at all). */
function endsPartner(p: Player, e: Playing): boolean {
  if (!p.alive) return true;
  return e.t > EMOTE.settle && Math.hypot(p.remote.vx, p.remote.vz) > EMOTE.moving;
}

/** A frame of hero `p`'s emote, `dt` s: on, or ended, and his arms eased in or out. */
function step(p: Player, e: Playing, dt: number): void {
  e.t += dt;
  // (gone from the village or gone to sit, his weapon back at once: a run's hero holds it from its first frame, and the
  // sit's hands take it up as he goes down)
  const sits = p.local ? p.sitting.under : p.remote.sit.w > 0 || p.remote.sit.before > 0;
  if (sits || (p.local && !emotesHere())) { endEmote(p, true, true); return; }
  const lasts = emoteOf(e.id)?.lasts;
  if (!e.ending && ((lasts && e.t >= lasts) || (p.local ? endsLocal(p, e) : endsPartner(p, e)))) endEmote(p, true);
  e.w = Math.max(0, Math.min(1, e.w + (e.ending ? -dt : dt) / EMOTE.ease));
  if (e.ending && e.w <= 0) done(p, e);
}

heroEmote.over = (p, dt, under) => {
  const e = playing.get(p);
  if (!e) return under;
  step(p, e, dt);
  const j = p.model.joints;
  if (under || !j || !playing.has(p)) return under;
  const { id, t, w } = e, hands = p.model.hands, still = p.local && p.eyes;
  return () => emotePose(j, hands, id, t, w, still);
};

/** Heroes no longer in the game let go of (a partner gone, the local hero built again for another class): their
 *  models are gone with them. Each frame, from the list's screen. */
export function dropGoneEmotes(): void {
  for (const p of playing.keys()) if (!G.players.includes(p) && p !== G.player) playing.delete(p);
}

/** A partner's emote heard (`m.e`: its id, '' or none as it ends); checked, as it came over the link. */
onMessages(['emote'], (m, _from, by) => {
  if (!by || by.local) return;
  const def = emoteOf(m.e);
  if (!def || def.id === 'sit') endEmote(by, false);
  else begin(by, def.id);
});
