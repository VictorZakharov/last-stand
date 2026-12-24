// PR 1672's preview seed (#1225): `?at=rubble` throws a stone prop's rubble down in front of the hero every 12 s in
// the lobby, so its pieces lie, shrink and vanish where he can watch them, and `window.__pr1672.late()` says how many
// pipelines were first asked for in play (`PIPELINES.late`): it must stay 0 as each lot of rubble vanishes, where a
// piece shrunk to nothing asked for a cull-front one. `throw()` throws one more lot at once. Developer mode alone (a
// PR's preview, a dev build).
import { G } from '../state';
import { rubble } from '../fx/rubble';
import { PIPELINES } from '../engine/pipelinesAside';
import { loadingLeft } from '../ui/loading';

/** how often a lot is thrown (s): past its pieces' lie and shrink (up to 6 + 3 + 1.3 s), so one vanishes before the next */
const EVERY = 12;

export function startPr1672(): void {
  const host = location.hostname;
  if (host !== 'pr-1672.ls.wellscoped.dev' && host !== 'localhost' && host !== '127.0.0.1') return;
  if (new URLSearchParams(location.search).get('at') !== 'rubble') return;
  const toss = (): void => {
    if (G.mode !== 'menu' || G.arena.room) return;
    const p = G.player, ahead = 2.5;
    const x = p.pos.x + Math.sin(p.facing) * ahead, z = p.pos.z + Math.cos(p.facing) * ahead;
    for (const kind of ['stone', 'wood'] as const) {
      rubble(x, z, { count: 18, color: 0x8a8478, kind, radius: 0.5, height: 0.4, size: 0.22, speed: 2.5 });
    }
  };
  Object.assign(window, { __pr1672: { late: () => PIPELINES.late, throw: toss } });
  void loadingLeft.then(() => { toss(); setInterval(toss, EVERY * 1000); });
}
