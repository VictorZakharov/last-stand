// One live round at the War Table. Only the local hero's ordinary stick, aim and
// primary button are driven here. The referee and both sides' damage run unchanged.
import { G } from '../../../src/state';
import { cameraYaw } from '../../../src/core/renderer';
import { measureBody } from '../../../src/entities/models/anatomy';
import { duelOn, fighters, type DuelState } from '../../../src/game/duel';
import { tableCover } from '../../../src/ui/warTableTransition';
import type { Frame, Lab, Pictured } from './lab';
import { canvasOf, readOpaque } from './pixels';
import { undrawn } from './unposed';
import { untilInRealTime } from './villageWaits';

/** Close to firing distance, then sidestep and loose at full draw. */
function fight(d: DuelState): Frame {
  const me = G.player, rest: Frame = { stick: [0, 0] };
  if (d.phase !== 'fight' || !me.active) return rest;
  const [target] = fighters(d, 1).filter(p => p.active)
    .sort((a, b) => me.pos.distanceTo(a.pos) - me.pos.distanceTo(b.pos));
  if (!target) return rest;
  const aim = target.pos.clone();
  aim.y = target.obj.position.y + target.model.height * 0.67;
  const dx = aim.x - me.pos.x, dz = aim.z - me.pos.z;
  const gap = Math.max(0.01, Math.hypot(dx, dz));
  const blade = me.cls.id === 'warrior';
  const forward = Math.min(1, Math.max(blade ? 0 : -0.65, (gap - (blade ? 1.4 : 6.5)) * 0.5));
  const side = blade || gap > 9 ? 0 : 0.65 * Math.sin(G.time * 1.5);
  const x = (forward * dx - side * dz) / gap, z = (forward * dz + side * dx) / gap;
  const yaw = cameraYaw(), c = Math.cos(yaw), s = Math.sin(yaw);
  return { aim, stick: [x * c - z * s, z * c + x * s], m0: gap < (blade ? 3 : 13) && !me.drawnFull };
}

/** Capture a complete round through the score and handover to the surviving hero. */
export async function filmDuel(
  lab: Lab, mode: string, progress: (at: string) => void, moments: Pictured[], lines: string[],
): Promise<void> {
  const reduced = lab.motionReduced, drawing = lab.drawing;
  const area = { left: 0, top: 0, width: innerWidth, height: innerHeight };
  let index = 0;
  const hero = G.player, model = hero.model, animate = model.animate;
  let previous = 'table', worst = '', peak = 0, measured = 0;
  // Inspect the actual local Ranger across both transitions and the last
  // interrupted draw. The winner, his opponents and their timing vary.
  if (hero.cls.id === 'ranger') model.animate = function(state) {
    animate.call(this, state);
    const j = model.joints;
    if (!j || state.dead >= 0 || hero.eyes) return;
    model.root.updateMatrixWorld(true);
    const angles = measureBody(j);
    const excess = Math.max(angles['shoulderL.excess'], angles['shoulderR.excess']);
    const pose = (state.action?.name ?? 'rest') + ' nock ' + hero.nocked;
    measured++;
    if (excess > peak) {
      peak = excess;
      worst = [G.mode, G.arena.room, duelOn()?.phase, 'frame', index, previous, 'to', pose,
        'held', hero.held, 'hit', !!state.flinch, 'move', state.move.toFixed(2), 'dt', state.dt.toFixed(3)].join(' ');
    }
    previous = pose;
  };
  const record = () => {
    const canvas = canvasOf(readOpaque(area));
    const png = canvas.toDataURL('image/jpeg', 0.9);
    const tile = { view: 'screen', png, width: canvas.width, height: canvas.height };
    moments.push({ label: mode + '-' + index++, tiles: [tile], notes: [] });
  };
  // Keep both veils but omit any indefinite wait under full cover on cold boots.
  const transition = async (button: string, ready: () => boolean) => {
    await lab.clickOn(document.querySelector(button)!);
    let frame = 0;
    const ok = await untilInRealTime(lab, ready, 1500, () => {
      if (++frame % 3 === 0 && (frame < 90 || tableCover() < 0.99)) record();
    });
    if (!ok) throw new Error(mode + ' stalled after ' + button + ' in ' + G.mode);
  };
  const show = async (frames: number, keys?: () => Frame) => {
    for (let i = 0; i < frames; ++i) {
      await undrawn(() => lab.step(2, keys));
      await lab.step(1, keys);
      record();
    }
  };
  try {
    lab.drawing = true;
    if (reduced) await lab.reduceMotion(false);
    await show(32);
    progress(mode + ' filming the arena');
    await transition('#btn-start', () => !!duelOn()?.round && !tableCover());
    const d = duelOn()!;
    const input = () => fight(d);
    const fighting = () => d.phase === 'fight' || d.phase === 'count';
    let cast = false, hurt = false;
    // A team can trade a last hit well after the first knockout. Record
    // that interval in full. Size the review copy when encoding instead.
    for (let frames = 0; fighting() && frames < 1200; frames++) {
      await show(1, input);
      cast ||= !!(G.player.casting || G.player.channel);
      hurt ||= G.players.some(p => p.life < p.stats.maxLife);
      if ((frames + 1) % 100 === 0) progress(mode + ' filmed ' + (frames + 1) / 20 + ' s');
    }
    if (!cast || !hurt) throw new Error(mode + ' no live hero attack or damage in film');
    if (fighting()) throw new Error(mode + ' still fighting after a minute of footage');
    for (let i = 0; d.phase !== 'done' && i < 90; i++) await show(1, input);
    if (d.winner === null || d.round !== 1) throw new Error(mode + ' no winner after one round');
    lines.push(mode + ': local hero cast, live hit, score ' + d.score.join(' to '));
    await show(34);
    progress(mode + ' filming return');
    await transition('#duel-result .dr-now', () => G.mode === 'menu' && !tableCover() && G.arena.room === 'records');
    await show(22);
    if (hero.cls.id === 'ranger') {
      const report = mode + ' shoulder ' + peak.toFixed(2) + '° across ' + measured + ' poses ' + worst;
      lines.push(report);
      if (!(peak <= 5 && measured > 60)) throw Error(report);
    }
  } finally {
    model.animate = animate;
    lab.drawing = drawing;
    if (reduced) await lab.reduceMotion(true);
  }
}
