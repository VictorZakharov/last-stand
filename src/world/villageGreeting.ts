// The village lead chooses one visitor for each neighbour. Partners
// share the direction and the speaking turn, never a profile or reply.
import { neighbours, type SocialCue } from '../game/social';
import { placeLife } from '../net/placeLife';
import { idHere, Talks, type HeroHere } from './heroesHere';

type Eye = { x: number; y: number; z: number };
export type Audience = Eye & { owner: string; peer: string; speaking: boolean; since: number };

export function changedAudience(a: Audience | null, b: Audience | null) {
  return a === b ? false : !a || !b || a.owner !== b.owner || a.peer !== b.peer ||
    a.speaking !== b.speaking || Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) > 0.3;
}

export class VillageGreeting {
  private readonly talks: Talks;
  private remote: SocialCue = { active: true, prompted: true, speaking: false, open: 0, round: 0, elapsed: 0 };
  private shared = false;
  constructor(id: string) { this.talks = new Talks(id); }

  said(who: string, what: unknown) { this.talks.said(who, what); }
  clear() { this.talks.clear(); }
  occupied(was: Audience | null) {
    return !!was && placeLife.shared && was.owner !== idHere(placeLife.me);
  }

  /** Keep replies local. Only send a change of speaker or the ordinary
   * once-a-second Talks heartbeat. Recover from a change of leader. */
  decide(heroes: HeroHere[], at: Eye, was: Audience | null, local: SocialCue | null, fleeing: boolean) {
    const shared = placeLife.shared, mine = idHere(placeLife.me);
    if (shared) {
      this.talks.keep(!fleeing && !!local, local ? (local.speaking ? '+' : '-') + (local.peer ?? '') : undefined);
    } else if (this.shared) this.clear();
    this.shared = shared;
    if (fleeing) return null;
    if (!placeLife.leads) return was;
    const owner = shared ? this.talks.now(was?.owner ?? '') : local ? mine : '';
    if (!owner) return null;
    let target = local?.look, peer = local?.peer ?? '', speaking = local?.speaking ?? false;
    if (owner !== mine) {
      const message = this.talks.wordOf<unknown>(owner);
      const visitor = heroes.find(h => h.id === owner)?.player.obj.position;
      if (!visitor) return null;
      if (typeof message !== 'string') return owner === was?.owner ? was : null;
      speaking = message.startsWith('+');
      peer = message.slice(1);
      const other = peer ? neighbours.get(peer) : null;
      if (peer && (!other || other.room !== 'village' || other.busy)) return null;
      const base = other ? other.root.position : visitor;
      if (Math.hypot(visitor.x - at.x, visitor.z - at.z) > (other ? 9.5 : 3.8) ||
          Math.hypot(base.x - at.x, base.z - at.z) > 4.6 || Math.abs(base.y - at.y) > 1.25) return null;
      target = { x: base.x, y: base.y + 1.56, z: base.z };
    }
    if (!target) return null;
    const same = owner === was?.owner && peer === was.peer;
    return { x: target.x, y: target.y, z: target.z, owner, peer, speaking, since: same ? was.since : placeLife.time };
  }

  observe(audience: Audience) {
    const cue = this.remote;
    cue.elapsed = Math.max(0, placeLife.time - audience.since);
    cue.look = audience;
    cue.prompted = !audience.peer;
    cue.speaking = audience.speaking;
    cue.open = cue.speaking ? 0.6 * Math.sin(cue.elapsed * 14.5) ** 2 : 0;
    cue.round = cue.open * 0.35;
    return cue;
  }
}
