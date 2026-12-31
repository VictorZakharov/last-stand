// UI entry, the ordinary round clock and the real bots' keys. No lab setup here:
// it holds a wave and replenishes the hero's Health, masking the hits we need.
import { G } from '../../../src/state';
import { aiHeroes, aiHeroTarget, aiLevelNow } from '../../../src/game/aiHeroes';
import { isAiDuel } from '../../../src/game/aiDuel';
import { duelHits, duelOn, fighters, quitDuel, readSetup, sideOf } from '../../../src/game/duel';
import { hitEnemy } from '../../../src/combat/damage';
import { threadTarget } from '../../../src/combat/skills/lifethread';
import { mine } from '../../../src/game/stats';
import { practicePartner } from '../../../src/game/duelSides';
import { updateSpectate } from '../../../src/game/spectate';
import { lowLifeShown } from '../../../src/core/lowLife';
import { Rival } from '../../../src/entities/rival';
import { tableCover } from '../../../src/ui/warTableTransition';
import { uiScales } from '../../../src/ui/scale';
import { openCustomBattle } from './customBattle';
import { boxOf, type Lab, type Pictured, type Report } from './lab';
import { undrawn } from './unposed';
import { untilInRealTime } from './villageWaits';

function holdings(): Map<string, string> {
  const fields = new Map<string, string>();
  function read(path: string, value: unknown): void {
    if (value === undefined) return;
    if (value === null || typeof value !== 'object') {
      fields.set(path, JSON.stringify(value));
      return;
    }
    fields.set(path, Array.isArray(value) ? '[]' : '{}');
    for (const [key, item] of Object.entries(value)) read(path + '.' + key, item);
  }
  for (const key of ['records', 'equipped', 'inventory', 'stash'] as const) read(key, G.profile[key]);
  return fields;
}

function changes(before: Map<string, string>): string[] {
  const after = holdings();
  const keys = new Set([...before.keys(), ...after.keys()]);
  return [...keys].filter(k => before.get(k) !== after.get(k))
    .map(k => k + ': ' + (before.get(k) ?? 'absent') + ' -> ' + (after.get(k) ?? 'absent'));
}

/** Choose one or both team sizes and whether to record a round or test friendly fire. */
export interface DuelOptions { canary: boolean; film: boolean; teams?: '1v1' | '2v2' }

/** Read the engine's actual text boxes, not the offscreen HTML mirrors. */
function clipping(): string | null {
  const box = (s: string) => boxOf(document.querySelector(s)!);
  const score = box('#duel-score'), a = box('#duel-score .ds-a'), b = box('#duel-score .ds-b');
  const safe = 8 * uiScales.hud, centre = innerWidth / 2;
  if (!a.width || !b.width || a.left < score.left + safe || b.right > score.right - safe ||
      a.right > centre - 44 * uiScales.hud || b.left < centre + 44 * uiScales.hud ||
      Math.min(a.top, b.top) < 42 * uiScales.hud) {
    return [score, a, b].map(r => [r.left, r.top, r.right, r.bottom].map(Math.round).join(',')).join(' / ');
  }
  return null;
}

/** Enter via the War Table, exercise the match and check the return to the village. */
export async function playDuels(lab: Lab, { canary, film, teams }: DuelOptions): Promise<Report> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  const began = window.__labClock.realNow();
  const progress = (at: string) => {
    const elapsed = (window.__labClock.realNow() - began) / 1000;
    console.info('lab: so far ' + elapsed.toFixed(1) + ' s, ' + at);
  };
  const click = async (selector: string) => {
    const button = document.querySelector<HTMLElement>(selector);
    if (!button) throw new Error('aiduel missing button ' + selector);
    await lab.clickOn(button);
    await lab.step(3);
  };
  for (const size of [1, 2] as const) {
    const mode = size + 'v' + size;
    if (teams && teams !== mode) continue;
    const check = (ok: boolean, why: string) => {
      if (!ok) problems.push(mode + ' ' + why);
    };
    progress(mode + ' opening Homestead');
    await openCustomBattle(lab);
    progress(mode + ' choosing teams');
    await click('#war-heroes');
    await click('#war-' + mode);
    await click('#war-hard');
    await click('#war-wins-' + (size === 1 || film ? 1 : 3));
    if (size === 1) await click('#war-hero-0-next');
    else {
      if (teams) await click('#war-hero-0-next');
      await click('#war-hero-0-next');
      await click('#war-hero-0-next');
      await click('#war-hero-1-next');
      await click('#war-hero-2-next');
      await click('#war-hero-2-next');
    }
    const before = holdings(), me = G.player, life = me.stats.maxLife;
    await lab.step(15);
    if (film) {
      const { filmDuel } = await import('./aiDuelFilm');
      await filmDuel(lab, mode, progress, moments, lines);
      check(!practicePartner() && !updateSpectate(0, false), 'still following a teammate at home');
      check(!G.run && !aiHeroes().length && G.players.length === 1 && G.player === me, 'cleanup');
      problems.push(...changes(before).map(line => mode + ' ' + line));
      continue;
    }
    moments.push(await lab.screenNow(mode + '-setup'));
    progress(mode + ' loading arena');
    await click('#btn-start');
    if (!await untilInRealTime(lab, () => !!duelOn()?.round && !tableCover(), 1500)) {
      throw new Error(mode + ' never started in ' + G.mode + ' (room ' + G.arena.room + ')');
    }
    progress(mode + ' checking gates');
    const d = duelOn()!;
    const bots = aiHeroes();
    check(d.practice && isAiDuel(d.setup) && !isAiDuel(readSetup(d.setup)!), 'setup not isolated from co-op');
    check(d.setup.aSide === size && aiLevelNow() === 'hard', 'size or difficulty changed');
    check(fighters(d, 0).length === size && fighters(d, 1).length === size, 'unbalanced teams');
    check(bots.length === 2 * size - 1 && bots.every(p => p.driven && !p.local), 'wrong drivers');
    check(!d.setup.gear && G.players.every(p => p.gearless), 'gear counted');
    check(G.players.every(p => p.obj.visible && p.truce && p.active), 'hidden or active before fight');
    if (size === 1) check(bots[0].cls.id === 'mage', 'class pick ignored');
    const rivals = G.enemies.filter((e): e is Rival => e instanceof Rival);
    check(rivals.length === 2 * size, 'missing targets');
    for (const rival of rivals) {
      check(rival.ally === (sideOf(me) === sideOf(rival.player)), 'wrong local target frame');
      for (const p of G.players) {
        const opponent = sideOf(p) !== sideOf(rival.player);
        check(rival.foeOf(p) === opponent && rival.struckBy(p) === opponent, 'wrong side for ' + p.slot);
      }
    }
    const gate = bots.map(p => p.pos.clone());
    // Draw enough of the arena to let the first hero pipelines finish on cold boots.
    await lab.step(15);
    await window.__labClock.realFrame();
    await undrawn(() => lab.until(() => d.phase === 'fight', 260, 'no Fight'));
    check(bots.every((p, i) => p.pos.distanceTo(gate[i]) < 0.2 && !p.truce), 'early movement or stuck truce');
    await lab.step(2);
    const rivalsAcross = fighters(d, 1);
    const incoming = rivalsAcross[0], hp = me.life;
    duelHits(incoming, d.round, [[20, 4, 0, 0, incoming.pos.x, incoming.pos.z, 0, 0, 0, 0, 0, me.pos.x, me.pos.z]]);
    check(me.life === hp, 'a remote hit was accepted offline');
    const aim = me.aim.clone();
    const beam = { range: 200, arc: 0.1 };
    try {
      me.aim.copy(incoming.pos);
      check(sideOf(threadTarget(me, beam)) === 0, 'Lifethread selected an opponent');
      if (size === 2) {
        const partner = fighters(d, 0)[1];
        me.aim.copy(partner.pos);
        check(threadTarget(me, beam) === partner, 'Lifethread missed the partner');
      }
    } finally { me.aim.copy(aim); }
    if (size === 2) {
      const ally = rivals.find(r => r.player !== me && sideOf(r.player) === 0)!;
      const struck = () => {
        const was = ally.player.life;
        ally.takeDamage(20, { by: me });
        return was > ally.player.life;
      };
      check(!struck(), 'team damage');
      const beforeBot = mine.dealt, beforeTaken = mine.taken;
      const enemy = rivals.find(r => r.player === incoming)!;
      const strike = { by: ally.player, skill: ally.player.skillAt('mouse0')!.def };
      const life = incoming.life;
      hitEnemy(enemy, 10, strike);
      check(incoming.life < life, 'bot could not hit the other team');
      check(mine.dealt === beforeBot && mine.taken === beforeTaken, 'bot hit credited to local hero');
      if (canary) {
        const row = d.setup.parts.find(([slot]) => slot === ally.player.slot)!;
        row[1] = 1;
        try {
          check(struck(), 'missed a teammate moved onto the wrong side');
          lines.push('Canary checked with a hostile teammate');
        } finally { row[1] = 0; }
      }
    }

    const moved = new Set<number>(), aimed = new Set<number>(), cast = new Set<number>();
    const starting = G.players.map(p => p.life);
    progress(mode + ' waiting for live hits');
    let hurt = false, wrong = false, localCast = false;
    await undrawn(async () => {
      for (let beat = 0; beat < 120 && d.phase === 'fight'; beat++) {
        await lab.step(10, () => ({ m0: !localCast, aim: bots[bots.length - 1].pos }), () => {
          localCast ||= !!(me.casting || me.channel);
          bots.forEach((p, i) => {
            if (p.pos.distanceTo(gate[i]) > 1) moved.add(p.slot);
            if (p.casting || p.channel) cast.add(p.slot);
            const target = aiHeroTarget(p);
            if (target instanceof Rival) aimed.add(p.slot);
            if ((target && !target.foeOf(p)) || (p.aimFoe && !p.aimFoe.foeOf(p))) wrong = true;
          });
          if (G.players.some((p, i) => p.life < starting[i])) hurt = true;
        });
        if (cast.size === bots.length && hurt && localCast) break;
      }
    });
    lines.push(mode + ': moved ' + moved.size + ', aimed ' + aimed.size + ', cast ' + cast.size + ', hit ' + hurt);
    check(!wrong && aimed.size === bots.length && moved.size === bots.length, 'movement or aim');
    check(cast.size > 0 && hurt, 'no live attack landed');
    check(localCast, 'no local cast to test Chronicle isolation');
    progress(mode + ' scoring');
    await lab.step(12);
    check(G.players.every(p => p.obj.parent === G.scene && p.obj.visible), 'hero missing from arena');
    moments.push(await lab.screenNow(mode + '-fight'));
    const cut = clipping();
    check(!cut, 'score text clipped or too high ' + cut);
    // Fall first in doubles and watch the partner finish. A new round must give the camera back.
    if (size === 2 && d.phase === 'fight') {
      const partner = fighters(d, 0)[1];
      me.takeDamage(1e8, 'physical', null);
      check(!me.alive && !practicePartner(), 'skipped the fall');
      await undrawn(() => lab.step(80));
      await lab.step(42);
      const follow = updateSpectate(0, false);
      check(!!follow && follow.player === partner && follow.pos.distanceTo(partner.pos) < 0.05,
        'camera missed the surviving partner');
      check(lowLifeShown().low < 0.1, 'fallen hero still discolours teammate view');
      moments.push(await lab.screenNow(mode + '-partner'));
      const seen = partner.obj.position.clone().project(G.camera);
      check(Math.abs(seen.x) < 0.65 && Math.abs(seen.y) < 0.65, 'teammate outside camera centre');
    }
    // End this round now. The next one must undo its falls and clear all skill costs.
    if (d.phase === 'fight') {
      for (const p of fighters(d, 0)) if (p.alive) p.takeDamage(1e8, 'physical', null);
    }
    await undrawn(() => lab.until(() => d.round === 2 || d.phase === 'done', 360, 'round never resolved'));
    if (size === 1) check(d.phase === 'done' && d.winner === 1, 'wrong result');
    else {
      check(d.round === 2 && d.phase === 'count' && d.score[0] + d.score[1] === 1, 'round reset');
      check(!d.drunk.size && G.players.every(p => p.active && p.life === p.stats.maxLife), 'round carried damage');
      check(!practicePartner() && !updateSpectate(0, false), 'camera still followed a bot on restart');
      quitDuel();
    }
    await lab.step(18);
    moments.push(await lab.screenNow(mode + '-result'));
    check(!!document.querySelector('.dr-back')?.textContent?.includes('War Table'), 'wrong destination');
    progress(mode + ' returning home');
    await click('#duel-result .dr-now');
    const home = () => G.mode === 'menu' && !tableCover() && G.arena.room === 'records';
    if (!await untilInRealTime(lab, home, 1200)) throw new Error(mode + ' no return in ' + G.mode);
    progress(mode + ' checking cleanup');
    check(G.arena.room === 'records' && !G.run, 'not back in the Homestead');
    check(!practicePartner() && !updateSpectate(0, false), 'camera still followed a bot at home');
    check(!aiHeroes().length && G.players.length === 1 && G.player === me, 'bots left behind');
    check(!me.gearless && !me.truce && me.stats.maxLife === life, 'hero stats not restored');
    check(!G.enemies.some(e => e instanceof Rival) && !isAiDuel(d.setup), 'duel state left behind');
    problems.push(...changes(before).map(line => mode + ' ' + line));
  }
  return { text: lines.join('\n'), problems, moments };
}
