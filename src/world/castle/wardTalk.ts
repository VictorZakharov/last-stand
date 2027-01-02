// Share the speaker's existing head and the body's damped gaze. The arms,
// grip solver and foot contacts stay with the job that owns them.
import type { CastleSpeaker } from '../../data/castle';
import { type Node, Vec3 } from '../../engine/api/index.ts';
import { FACES, faceY, mouthY } from './folkFace';
import { beginFaceSpeech } from './folkSpeech';
import { wholeGeometryOf } from '../../entities/models/wholeGeometry';
import { socialActor, type SocialCue } from '../../game/social';
import { listenerBlink } from '../../game/neighbourSpeech';
import { G } from '../../state';
import { clamp } from '../../util';
import type { Body, Doing } from './folk';
import { LOOKS, type Role } from './looks';
import { smooth } from './tailoring';
import { castleTalk } from './talking';

type Room = 'castle' | 'castleKeep' | 'castleHigh' | 'castleCellars';
interface Post {
  room: Room;
  role: Role | 'archer' | 'porter' | 'inspector';
  post: string | number;
  name?: string;
  caption?: string;
}

function inView(node: Node) {
  for (let part: Node | null = node; part; part = part.parent) if (!part.visible) return false;
  return true;
}

/** Porters and inspectors share a rig but have no named conversation.
 * The model identifies the painted lip seam independently of their job. */
export function wardTalk(body: Body, model: Role, { room, role, post, name, caption }: Post) {
  const { root } = body, look = LOOKS[model];
  const actor = socialActor({ id: `${room}:${role}:${post}`, role, room, root, head: body.j.head,
    named: !!name, name: name ?? caption, female: !!look.woman });
  const eye = new Vec3();
  let cue: SocialCue | null = null;
  let face: ReturnType<typeof beginFaceSpeech> | undefined;
  let listening = 0, talking = 0;
  let addressed = false;
  let since = 0, quiet = 1, emphasis = 1, blinkAge = 1;
  const phase = ([...role].reduce((s, ch) => s + ch.charCodeAt(0), 0) % 11) / 10;
  const cadence = ([...String(post)].reduce((s, ch) => (s * 31 + ch.charCodeAt(0)) % 101, phase * 10) % 23) / 23;
  let blinkAt = 1.2 + 1.17 * phase;

  function step(dt: number, ready: boolean, busy = false): boolean {
    const available = ready && !castleTalk.with && G.arena?.room === room && inView(root);
    const next = actor.step(dt, available, busy);
    cue = next?.active ? next : null;
    const called = !!name && castleTalk.with === role && G.arena?.room === room && inView(root);
    if (called && !addressed) {
      since = 0;
      quiet = emphasis = blinkAge = 1;
      blinkAt = 1.2 + 1.17 * phase;
    }
    addressed = called;
    if (!cue && !addressed) {
      // Restore the shared geometry even when the walker is put to bed,
      // culled or called to an authored conversation before the next pose.
      if (face) { face.stop(); face = undefined; }
      listening = talking = 0;
      return false;
    }
    if (!cue) return false;
    listening = cue.speaking ? 0 : listening + dt;
    talking = cue.speaking ? talking + dt : 0;
    return true;
  }

  function pose(dt: number, t: number, doing: Doing, walks = true): void {
    if (!cue && !addressed) return body.pose(dt, t, doing, walks);
    if (!cue) {
      const voice = castleTalk.voice?.(role as CastleSpeaker, dt);
      const speaking = (voice?.open ?? 0) > 0.11 || (voice?.round ?? 0) > 0.2;
      since += dt;
      emphasis += dt;
      blinkAge += dt;
      // The chin moves once on picking up a thought. Wait through individual
      // consonants, and favour the next speech pause for a blink.
      if (speaking && quiet > 0.31 && emphasis > 0.91) emphasis = 0;
      quiet = speaking ? 0 : quiet + dt;
      if (since >= blinkAt && (quiet > 0.08 || since > blinkAt + 0.62)) {
        blinkAge = 0;
        blinkAt = since + 3.17 + Math.sin(1.3 * since + phase) * 0.82 + phase;
      }
      const blink = smooth(0, 0.064, blinkAge) * (1 - smooth(0.076, 0.192, blinkAge));
      const lift = smooth(0, 0.15, emphasis) * (1 - smooth(0.16, 0.58, emphasis));
      const settle = smooth(0.21, 0.45, emphasis) * (1 - smooth(0.45, 0.8, emphasis));
      const glance = smooth(0, 0.23, blinkAge) * (1 - smooth(0.26, 0.68, blinkAge));
      const oldNod = doing.nod, oldGlance = doing.glance;
      // The neck already counter-rotates 45% of the forward bend in
      // folk.look. Lift the brim for the rest without moving the shears.
      const brim = role === 'gardener' ? clamp(doing.lean * 0.55, 0, 0.52) : 0;
      if (brim) doing.nod = (oldNod ?? 0) - brim;
      if (!doing.strike && !doing.gripped) {
        doing.nod = (doing.nod ?? 0) - 0.046 * lift + 0.052 * settle + 0.034 * glance;
        doing.glance = (oldGlance ?? 0) + 0.082 * glance * (phase < 0.5 ? 1 : -1);
      }
      body.pose(dt, t, doing, walks);
      doing.nod = oldNod;
      doing.glance = oldGlance;
      if (voice && (face || voice.open || voice.round || blink)) {
        animateFace(voice.open, voice.round, blink, voice.brow + 0.1 * lift, 0.32 * voice.smile);
      }
      return;
    }
    const at = cue.look;
    const hero = G.player.obj?.position;
    if (at) eye.set(at.x, at.y, at.z);
    else if (hero) eye.set(hero.x, hero.y + 1.56, hero.z);
    else return body.pose(dt, t, doing, walks);

    // The listener takes a moment to acknowledge a line. Resist mirroring
    // each syllable with the chin, especially under a heavy closed helm.
    const nod = Math.sin(Math.PI * clamp((listening - 0.41) / 0.52, 0, 1)) ** 2;
    const stress = Math.sin(Math.PI * clamp((talking - 0.1) / 0.58, 0, 1)) ** 2;
    const amount = look.helm ? 0.72 : 1;
    const inclination = amount * (0.112 * nod - 0.058 * stress + 0.022 * cue.open);
    const oldLook = doing.look, oldNod = doing.nod, oldGlance = doing.glance;
    // Keep the working gaze through a strike or a contact solve. The
    // mouth can still answer and the eyes come up on the release.
    if (!oldLook || (!doing.strike && !doing.gripped)) {
      doing.look = eye;
      doing.glance = 0;
      doing.nod = (oldNod ?? 0) + inclination;
    }
    body.pose(dt, t, doing, walks);
    doing.look = oldLook;
    doing.nod = oldNod;
    doing.glance = oldGlance;

    const blink = listenerBlink(cue.elapsed, cadence);
    if (face || cue.speaking || blink) {
      animateFace(cue.speaking ? cue.open : 0, cue.speaking ? cue.round : 0, blink,
        0.17 * stress + (cue.brow ?? 0), cue.smile ?? 0);
    }
  }

  function animateFace(open: number, round: number, blink: number, brow: number, smile: number) {
    // A closed helm has no portrait. Only split a visible speaker's own
    // painted seam, never the mesh shared by other people with that face.
    if (!face && body.head && look.head) {
      const shape = FACES[look.head.who];
      face = beginFaceSpeech(body.head, (x, y, z) => {
        const h = faceY(y, shape, x, z);
        return 114 - (114 - h) / shape.long - mouthY(Math.abs(x) / (shape.mouthW ?? 1));
      }, wholeGeometryOf);
      face.interior.name = role + ' mouth interior';
    }
    face?.pose(13 * open, round, blink, brow, smile);
  }
  return { step, pose, get listener() { return cue?.look; } };
}
