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
import { smooth } from '../util';
import { Mat4, type Quat, type Vec3 } from '../engine/api/index.ts';
import { EMOTE, emoteOf, type EmoteId } from '../data/emotes';
import { heroEmote } from '../entities/heroEmote';
import { heroReading } from '../entities/heroReading';
import { CLAP_CONTACT, danceSteps, EMOTE_POSE, emotePose } from '../entities/models/emotePose';
import { emoteSpeech } from '../entities/models/emoteSpeech';
import { CHEERS, CLAPS, GREETINGS, HUMS, NODS, SHAKES, emoteSounds } from '../core/sounds/emotes';
import { audioContext, type ClipPlaying } from '../core/audio';
import { input, isDown, wasPressed } from '../core/input';
import { SKILL_KEYS } from '../loot/loadoutFit';
import { onMessages } from '../net/messages';
import { sendTavern } from '../net/session';
import type { Player } from '../entities/player';

/** The hands start down first. The equipment unfolds from the grips as the fingers close around them. */
const LOWER = 0.46, DRAW = 0.32, STOW = 0.17;
const PICKUP = 0.48;
interface Playing {
  id: EmoteId; t: number; w: number; ending: boolean; next?: EmoteId;
  take: number;
  vocal?: ClipPlaying | null;
  speak?: (seconds: number) => void;
  /** Fraction of the draw remaining, independent of the arms so a repeat keeps both hands empty. */
  hidden: number;
  offHand: number;
  /** Reach from the current gesture to the floor, even if interrupted halfway into it. */
  reach: number;
  gear: { scale: Vec3; position: Vec3; turn: Quat; world: Mat4 }[];
  pinned: boolean;
}

/** every hero playing an emote on this game: its own and its partners' copies */
const playing = new Map<Player, Playing>();
// Only the local player advances each sequence. Partners receive the chosen take.
const vocals = {
  cheer: { clips: CHEERS, next: 0, at: .3 },
  // emotePose starts moving the head at .45 s. Each answer has a 25 ms lead-in.
  nod: { clips: NODS, next: 0, at: .425 },
  shake: { clips: SHAKES, next: 0, at: .425 },
  think: { clips: HUMS, next: 0, at: .52 },
  wave: { clips: GREETINGS, next: 0, at: .24 },
};
const voiced = (id: EmoteId): id is keyof typeof vocals => Object.hasOwn(vocals, id);

heroEmote.gathering = p => {
  if (!playing.has(p) || !emotesHere()) return false;
  endEmote(p, true);
  return true;
};

heroEmote.gearLight = (p, hand) => {
  const e = playing.get(p);
  if (!e) return 1;
  if (hand) return 1 - smooth(e.hidden);
  if (e.pinned) return 1;
  return 1 - smooth(p.model.carried?.[0]?.userData.bow ? e.offHand : e.hidden);
};

/** the keys that walk him (any held ends an emote: the stick and a click's walk too, `endsLocal`) */
const MOVE_KEYS = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'];

/** Whether the local hero may emote here and now: in the village (a house too), not in the hall of heroes, alive. */
export const emotesHere = (): boolean =>
  G.mode === 'menu' && !!G.player && G.player.alive && !G.arena.hallShown && !heroReading.holds(G.player);

/** Let the seat finish placing him and his hands before a gesture takes over. */
export const emoteFree = (id: EmoteId): boolean =>
  emotesHere() && (id === 'sit' ? !G.player.sitting.under : !G.player.sitting.staged);

/** Hero `p's emote now (a partner's copy too), if one plays and isn't easing out. */
export function emotePlayingOf(p: Player): EmoteId | null {
  const e = playing.get(p);
  return e && !e.ending ? e.next ?? e.id : null;
}

/** Hero `p's emote ended at once, nobody told (a harness's: a partner's copy let go as if its word never came). */
export const dropEmoteOf = (p: Player): void => endEmote(p, false, true);

/** The local hero's emote now, if one plays (not one easing out). */
export function emotePlaying(): EmoteId | null {
  return G.player ? emotePlayingOf(G.player) : null;
}

/** The local hero plays emote `id` (the list's pick): told to the party. Returns whether it began. */
export function playEmote(id: EmoteId): boolean {
  if (!emoteFree(id)) return false;
  const p = G.player;
  if (id === 'sit') {
    endEmote(p, true, true);
    return p.sitting.sitHere(p);
  }
  const take = voiced(id) ? vocals[id].next : undefined;
  begin(p, id, take);
  sendTavern({ t: 'emote', e: id, take });
  return true;
}

/** The local hero's emote ended (eased out), and the party told. */
export function stopEmote(): void {
  if (G.player) endEmote(G.player, true);
}

function hush(e: Playing): void {
  e.vocal?.end(.065);
  e.vocal = undefined;
  e.speak?.(-1);
  e.speak = undefined;
}

/** Lower the arms before the next gesture, even for a repeat. Resetting the clock at full weight
 *  left Cheer looking unchanged and snapped between different gestures. Keep the gear stowed. */
function begin(p: Player, id: EmoteId, take = 0): void {
  if (voiced(id)) void vocals[id].clips[take].want();
  if (id === 'clap') for (const clip of CLAPS) void clip.want();
  const was = playing.get(p);
  if (was) {
    hush(was);
    was.take = take;
    was.next = id;
    was.ending = false;
    return;
  }
  const gear = p.model.carried?.map(n => ({
    scale: n.scale.clone(), position: n.position.clone(), turn: n.quaternion.clone(), world: new Mat4(),
  })) ?? [];
  playing.set(p, { id, take, t: 0, w: 0, ending: false, hidden: 0, offHand: 0, reach: 0, gear, pinned: false });
}

/** Hero `p`'s emote ended: eased out, or at once (`now`: his weapon back with no wait); `tell`: his own, the party told. */
function endEmote(p: Player, tell: boolean, now = false): void {
  const e = playing.get(p);
  if (!e) return;
  if (tell && p.local && !e.ending) sendTavern({ t: 'emote', e: '' });
  hush(e);
  e.ending = true;
  e.next = undefined;
  if (now) { restore(p, e); playing.delete(p); }
}

/** Start each solve with the original signed scales (the other fist is mirrored). Equipment and the
 *  pose underneath stay live, including changes made while dancing. */
function restore(p: Player, e: Playing): void {
  p.model.carried?.forEach((n, i) => {
    const g = e.gear[i];
    n.scale.copy(g.scale);
    if (e.pinned) {
      n.position.copy(g.position);
      n.quaternion.copy(g.turn);
    }
  });
  e.pinned = false;
}

/** Whether the local hero does something that ends an emote: walks (a key, the stick, a click's walk), casts or
 *  attacks (a skill's key, a cast, a channel, a dash), goes to sit or to read, or leaves where emotes are played. */
function endsLocal(p: Player, e: Playing): boolean {
  if (MOVE_KEYS.some((k) => isDown(k)) || input.stick.x || input.stick.y || p.walkTo) return true;
  if (SKILL_KEYS.some((k) => isDown(k) || wasPressed(k)) || p.casting || p.channel || p.dash) return true;
  return e.t > EMOTE.settle && Math.hypot(p.vel.x, p.vel.z) > EMOTE.moving;
}

/** Whether a partner's copy has moved off (his game's word that it ended may come late, or not at all). */
function endsPartner(p: Player, e: Playing): boolean {
  if (!p.alive) return true;
  return e.t > EMOTE.settle && Math.hypot(p.remote.vx, p.remote.vz) > EMOTE.moving;
}

/** A frame of hero `p`'s emote, `dt` s: on, or ended, and his arms eased in or out. */
function step(p: Player, e: Playing, dt: number): void {
  e.t += dt;
  // (gone from the village or gone to sit, his weapon back at once: a run's hero holds it from its first frame, and the
  // sit's hands take it up as he goes down)
  if (p.local && ((p.sitting.staged && p.sitting.pose?.after !== 1) || !emotesHere())) { endEmote(p, true, true); return; }
  const lasts = emoteOf(e.id)?.lasts;
  if (!e.ending && ((!e.next && lasts && e.t >= lasts) || (p.local ? endsLocal(p, e) : endsPartner(p, e)))) endEmote(p, true);
  e.w = Math.max(0, Math.min(1, e.w + (e.ending ? -dt / LOWER : (e.next ? -dt : dt) / EMOTE.ease)));
  // A seated warrior first reaches the items at rest. Lifting them during
  // the arm blend would bring them up to meet two hands still clapping.
  const pickup = p.model.restGear && (p.local ? p.sitting.placed : p.remote.sit.w > 0);
  if (!e.ending) {
    e.reach = Math.max(0, e.reach - dt / EMOTE.ease);
    e.hidden = Math.min(1, e.hidden + dt / STOW);
  } else if (pickup) {
    e.reach = Math.min(1, e.reach + dt / LOWER);
    if (e.reach === 1) e.hidden = Math.max(0, e.hidden - dt / PICKUP);
  } else if (e.w < 0.55) e.hidden = Math.max(0, e.hidden - dt / DRAW);
  if (e.next && e.w === 0) {
    e.id = e.next;
    e.next = undefined;
    e.t = 0;
  }
  // A wave leaves the shield or bow in the other hand. Ease it independently when switching gestures.
  if (e.id === 'wave') e.offHand = Math.max(0, e.offHand - dt / DRAW);
  else e.offHand = Math.min(e.hidden, e.offHand + dt / STOW);
  if (e.ending && !e.w && !e.hidden && !e.offHand) playing.delete(p);
}

// Run on the gesture clock of each visible hero, including copies on the other clients.
// Do not queue strikes in advance. A switch lowers both hands before the next pose.
function sound(p: Player, e: Playing, before: number): void {
  if (e.ending || e.next || e.t <= before || !p.obj.visible || G.mode !== 'menu') return;
  const near = p.local ? 1 : .7 * Math.max(0, 1 - p.pos.distanceTo(G.player.pos) / 9) ** 2;
  if (!near) return;
  const { id, t } = e;
  if (id === 'clap') {
    const rate = EMOTE_POSE.clapRate;
    // The first contact at 0.14 s is still inside the arm blend.
    const beat = Math.floor(t * rate - CLAP_CONTACT);
    if (beat > 0 && e.w === 1 && Math.floor(before * rate - CLAP_CONTACT) < beat)
      emoteSounds.clap(near, beat - 1);
    return;
  }
  const head = id === 'nod' || id === 'shake', lift = head ? .48 : .12;
  if (before < lift && t >= lift) emoteSounds.cloth(near * (head ? .32 : id === 'wave' ? .45 : .8));
  if (!voiced(id) || e.vocal !== undefined) return;
  const cue = vocals[id];
  const buffer = cue.clips[e.take].buffer;
  if (t < cue.at || t > cue.at + .5 || !buffer) return;
  e.vocal = emoteSounds[id](near, e.take) ?? null;
  if (p.model.joints) e.speak = emoteSpeech(p.model.joints.head, buffer, id, e.take);
  if (p.local) cue.next = (e.take + 1) % cue.clips.length;
}

const local = new Mat4();
heroEmote.over = (p, dt, under) => {
  const e = playing.get(p);
  if (!e) return under;
  restore(p, e);
  const before = e.t;
  step(p, e, dt);
  const j = p.model.joints;
  if (under || !j || !playing.has(p)) return under;
  sound(p, e, before);
  if (e.speak && voiced(e.id)) {
    const clock = audioContext();
    // Follow actual playback even when decoding took a few frames. Muted gestures keep their own time.
    e.speak(e.vocal && clock ? clock.currentTime - e.vocal.at : e.t - vocals[e.id].at);
  }
  // Keep the seat's hips and feet even for Dance. Remote sit weights arrive separately from gestures.
  const { id, t, w } = e, hands = p.model.hands;
  const seated = p.local ? p.sitting.under : p.remote.sit.w > 0 || p.remote.sit.before > 0;
  const still = seated || (p.local && p.eyes);
  const over = () => {
    // Even on the ground, the gear is parented to the hands. Preserve the seat's placement across the gesture.
    if (seated) p.model.carried?.forEach((n, i) => {
      const g = e.gear[i];
      g.position.copy(n.position);
      g.turn.copy(n.quaternion);
      g.world.copy(n.matrixWorld);
    });
    emotePose(j, hands, id, t, w, still);
    // Keep transforms invertible even when the whole item fits inside the fist.
    p.model.carried?.forEach((n, i) => {
      const g = e.gear[i];
      g.scale.copy(n.scale);
      const keep = n.userData.strapped || (!seated && n.userData.bow);
      const away = smooth(keep ? e.offHand : e.hidden);
      if (!seated) n.scale.multiplyScalar(Math.max(0.001, 1 - away));
      else if (n.parent && away > 0) {
        local.copy(n.parent.matrixWorld).invert().multiply(g.world).decompose(n.position, n.quaternion, n.scale);
        p.model.restGear?.(n, away, smooth(e.reach));
      }
    });
    e.pinned = seated;
  };
  if (id === 'dance' && !still) over.legs = (stride = 1) => danceSteps(j, t, w, stride);
  return over;
};

/** Heroes no longer in the game let go of (a partner gone, the local hero built again for another class): their
 *  models are gone with them. Each frame, from the list's screen. */
export function dropGoneEmotes(): void {
  for (const [p, e] of playing) if (!G.players.includes(p) && p !== G.player) {
    hush(e);
    playing.delete(p);
  }
}

/** A partner's emote heard (`m.e`: its id, '' or none as it ends); checked, as it came over the link. */
onMessages(['emote'], (m, _from, by) => {
  if (!by || by.local) return;
  const def = emoteOf(m.e);
  if (!def || def.id === 'sit') endEmote(by, false);
  else if (!voiced(def.id)) begin(by, def.id);
  else if (typeof m.take === 'number' && Number.isInteger(m.take) && m.take >= 0 && m.take < vocals[def.id].clips.length)
    begin(by, def.id, m.take);
});
