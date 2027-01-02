// `lab coop --scenarios outline`' side on each page (node/coopOutline.mjs): a partner hidden from the camera behind a
// prop is outlined through it (`src/ui/overlay/partyOutline.ts`), none in plain view, none with the setting off.
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { groundHeight } from '../../../src/world/ground';
import { faceCamera, settleCamera, setZoom, viewMode } from '../../../src/core/renderer';
import { behindProp } from '../../../src/ui/floaters';
import { PARTY_OUTLINE, partyOutlineLook, partyOutlined, setPartyOutline } from '../../../src/ui/overlay/partyOutline';
import { outlineSent } from '../../../src/ui/overlay/outline';
import { spawnEnemy } from '../../../src/entities/spawner';
import type { Lab } from './lab';

/** the prop the scene is staged round: a tall one with the most open ground round it (the village is crowded: a
 *  partner stood beside a prop was hidden by the next), found the same on every game */
function prop() {
  const tall = G.arena.obstacles.filter((o) => o.r >= 0.5 && o.h >= 2.5 && !o.aloft && Math.hypot(o.x, o.z) < 60);
  const room = (o: (typeof tall)[number]): number => G.arena.obstacles
    .filter((n) => n !== o)
    .reduce((least, n) => Math.min(least, Math.hypot(n.x - o.x, n.z - o.z) - n.r), Infinity);
  return tall.sort((a, b) => room(b) - room(a) || a.x - b.x || a.z - b.z)[0];
}

/** where each stands: the watcher (the host) 4.5 m from the prop on its +z side looking at it; the hidden partner 1.6 m
 *  behind the prop as the watcher's camera sees it, the seen one 3 m to its
 * side (`camera`: the watcher's, as it settled) */
function spot(who: 'watcher' | 'hidden' | 'seen', camera?: { x: number; z: number }): { x: number; z: number } {
  const o = prop()!;
  if (who === 'watcher') return { x: o.x, z: o.z + 4.5 };
  const dx = o.x - (camera?.x ?? o.x), dz = o.z - (camera?.z ?? o.z + 7);
  const len = Math.hypot(dx, dz) || 1;
  const ax = dx / len, az = dz / len;
  if (who === 'hidden') return { x: o.x + ax * 1.6, z: o.z + az * 1.6 };
  return { x: o.x - az * 3, z: o.z + ax * 3 };
}

function stand(at: { x: number; z: number }, facing: number): void {
  G.player.walkTo = null;
  G.player.place(new Vec3(at.x, groundHeight(at.x, at.z), at.z), facing);
}

/** This game's hero put at `who`'s spot; the watcher's camera behind him looking at the prop. */
export function coopOutlineStand(
  _lab: Lab,
  { who, camera }: { who: 'watcher' | 'hidden' | 'seen'; camera?: { x: number; z: number } }
): { prop: { x: number; z: number; r: number; h: number } | null; camera: { x: number; z: number } } {
  const o = prop();
  const eye = { x: G.camera.position.x, z: G.camera.position.z };
  if (!o) return { prop: null, camera: eye };
  const at = spot(who, camera);
  const facing = who === 'watcher' ? Math.PI : 0;
  stand(at, facing);
  if (who === 'watcher') {
    faceCamera(facing);
    settleCamera(G.player.pos);
  }
  return { prop: { x: o.x, z: o.z, r: o.r, h: o.h }, camera: { x: G.camera.position.x, z: G.camera.position.z } };
}

/** Look across the swarm at the other player. Check that scenery cannot account for the outline. */
export function coopOutlineBattle(_lab: Lab, { aim }: { aim?: boolean }) {
  const partner = G.players.find((p) => !p.local && p.active)!;
  if (aim) {
    // Keep the host's damage numbers clear of the guest in the two views that show both.
    if (viewMode() === 'top') setZoom(0.25);
    const turn = viewMode() === 'first' ? 0 : 0.62;
    faceCamera(Math.atan2(partner.pos.x - G.player.pos.x, partner.pos.z - G.player.pos.z) + turn);
    settleCamera(G.player.pos);
  }
  const { x, z } = partner.pos;
  const prop = PARTY_OUTLINE.samples.some(h => behindProp(new Vec3(x, groundHeight(x, z) + h, z)));
  return {
    ...partyOutlined(),
    settleMs: 1000 * (PARTY_OUTLINE.dwell + PARTY_OUTLINE.fade),
    prop,
    slot: partner.slot,
    dye: partner.colour,
    sent: outlineSent(),
    life: G.player.life,
    view: viewMode(),
  };
}

/** This game's Outline hidden partners setting. */
export function coopOutlineSetting(_lab: Lab, { on }: { on: boolean }): void { setPartyOutline(on, false); }

/** A canary's break: a partner never counts as hidden. */
export function coopOutlineBlind(_lab: Lab): void { PARTY_OUTLINE.hideAt = 99; }

/** Who this game outlines now: their slots, strengths and the colour. */
export function coopOutlineSeen(): ReturnType<typeof partyOutlined> & { partners: number[] } {
  return { ...partyOutlined(), partners: G.players.filter((p) => !p.local).map((p) => p.slot) };
}

/** Where the camera and each partner stand on this game, and the props nearest
 * the line between them (for a failure's line). */
export function coopOutlineWhere(): string {
  const eye = G.camera.position;
  return (
    `engine asked: ${JSON.stringify(outlineSent())}; this hero (${G.player.pos.x.toFixed(1)},` +
    `${G.player.pos.z.toFixed(1)}); ` +
    G.players
      .filter(p => !p.local)
      .map(p => {
        const near = G.arena.obstacles
          .map(o => ({ o, d: Math.hypot(o.x - (eye.x + p.pos.x) / 2, o.z - (eye.z + p.pos.z) / 2) }))
          .sort((a, b) => a.d - b.d)
          .slice(0, 2)
          .map(({ o }) => `(${o.x.toFixed(1)},${o.z.toFixed(1)} r${o.r.toFixed(1)} h${o.h.toFixed(1)})`);
        return `slot ${p.slot} at (${p.pos.x.toFixed(1)},${p.pos.z.toFixed(1)}), camera (${eye.x.toFixed(1)},` +
          `${eye.y.toFixed(1)},${eye.z.toFixed(1)}), props ${near.join(' ')}`;
      })
      .join('; ')
  );
}

/** What one frame's party outline costs on this game (ms, by the browser's own clock), over `calls` frames. */
export function coopOutlineCost(
  _lab: Lab,
  { calls }: { calls: number }
): { ms: number; obstacles: number; foes: number } {
  const clock = (globalThis as unknown as { __labClock?: { realNow: () => number } }).__labClock;
  const now = clock ? () => clock.realNow() : () => performance.now();
  const from = now();
  for (let i = 0; i < calls; i++) partyOutlineLook();
  return { ms: (now() - from) / calls, obstacles: G.arena.obstacles.length, foes: G.enemies.length };
}

/** A stand-still foe put on the watcher's line to the point `at`, 1.3 m from
 * it toward the camera; none: the foes taken away. */
export function coopOutlineFoe(_lab: Lab, { at }: { at: { x: number; z: number } | null }): void {
  for (const e of G.enemies.splice(0)) e.obj.removeFromParent();
  if (!at) return;
  const eye = G.camera.position;
  const dx = eye.x - at.x, dz = eye.z - at.z, len = Math.hypot(dx, dz) || 1;
  const x = at.x + (dx / len) * 1.3, z = at.z + (dz / len) * 1.3;
  spawnEnemy('dummy' as never, new Vec3(x, groundHeight(x, z), z), { training: true } as never);
}
