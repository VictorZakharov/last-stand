// The War Table shares the training controller. Exercise it after the ordinary training controls on the same page.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { readTrainingOpts } from '../../../src/types';
import { CHALLENGE_IDS, type ChallengeId } from '../../../src/data/challenges';
import { TRIAL } from '../../../src/data/trials';
import { ENEMIES } from '../../../src/data/enemies';
import { WAVES } from '../../../src/data/waves';
import { usualKnobs } from '../../../src/data/warTable';
import { faceCamera } from '../../../src/core/renderer';
import { mistCentre, mistReach, mistWisps } from '../../../src/core/mist';
import { SIGHT } from '../../../src/core/sight';
import { abandonRun, restartTrial, startRun, updateRun } from '../../../src/game/run';
import { recordTrial } from '../../../src/game/trials';
import { challengeEnergyBonus, challengeRewardReady, claimChallengeReward } from '../../../src/game/challengeReward';
import { loadProfile } from '../../../src/loot/profile';
import { hideSummary } from '../../../src/ui/menus';
import { outlinedLook } from '../../../src/ui/overlay/outline';
import { closeArtifact, openArtifact } from '../../../src/ui/screens/artifact/artifact';
import { hurtPlayer } from '../../../src/combat/damage';

function begin(challenge: ChallengeId) {
  startRun(1, true, null, false, readTrainingOpts({ trial: 'gauntlet', challenge }));
  const run = G.run!;
  run.phase = 'fighting';
  run.queue = [];
  run.boss = null;
  return run;
}

/** `training --film`: the ranger under fire, then trading hits with a husk. Capture every third game frame. */
export async function filmInvisibleThreat(lab: Lab): Promise<Report> {
  if (lab.player.cls.id !== 'ranger') throw new Error('Use --class ranger for the Invisible Threat film');
  document.getElementById('btn-start')?.click();
  await lab.until(() => G.mode === 'run' && !lab.player.sandbox, 600, 'the run never started');
  await lab.useView('top');
  begin('unseen');
  lab.player.place(new Vec3(0, 0, 0), Math.PI);
  const witch = lab.spawnFoe('witch', new Vec3(5, 0, -6));
  witch.cd = 2;
  const husk = lab.spawnFoe('husk', new Vec3(-12, 0, -5), { lifeMult: 7 });
  await lab.step(50);
  await lab.screen('settle');
  const moments: Pictured[] = [];
  const events = new Map<string, number>();
  const problems: string[] = [];
  const start = G.time;
  for (let frame = 0; frame < 600; frame++) {
    const time = G.time - start;
    const aim = husk.alive ? husk.pos : witch.pos;
    const draw = (time >= 4 && time < 5) || (time >= 6.7 && time < 7.6) || (time >= 8.3 && time < 9.2);
    const keys = time >= 4 && time < 4.8 ? ['d'] : time >= 6 && time < 6.6 ? ['s'] : [];
    const life = lab.player.life;
    await lab.step(1, () => ({ aim, m0: draw, keys }));
    const mark = (name: string) => {
      if (!events.has(name)) events.set(name, time);
    };
    if (witch.concealed && husk.concealed) mark('cloaked');
    if (witch.revealedShooter) mark('shooter');
    if (witch.action?.events[0]?.done) mark('shot');
    if (lab.player.life < life && !husk.concealed && husk.action?.name === 'attack') mark('melee');
    if (husk.life < husk.maxLife && husk.alive && !husk.concealed) mark('arrow');
    if (events.has('arrow') && husk.alive && husk.concealed) mark('hidden again');
    if (frame % 3 === 0) moments.push(await lab.screenNow('fight-' + String(frame / 3).padStart(3, '0')));
  }
  for (const event of ['cloaked', 'shooter', 'shot', 'melee', 'arrow', 'hidden again']) {
    if (!events.has(event)) problems.push('Invisible Threat film missed ' + event);
  }
  const text = Array.from(events, ([event, time]) => `${time.toFixed(2)} s ${event}`).join('\n');
  return { text, problems, moments };
}

// Exercise the actual wave builder, timer and enemy constructor on both sides of the table.
function checkPace(lab: Lab, check: (ok: boolean, problem: string) => void, timed: boolean): void {
  const run = G.run!;
  const mode = run.topts.challenge ?? run.topts.trial ?? (run.training ? 'custom' : 'portal');
  run.timer = 0;
  updateRun(0);
  const units = run.queue.flat();
  const spent = units.reduce((total, unit) => total + ENEMIES[unit.type].cost, 0);
  const largest = Math.max(...units.map(unit => ENEMIES[unit.type].cost));
  const budget = WAVES.budget(1) * (timed ? 0.8 : 1);
  check(spent >= budget && spent < budget + largest, mode + ' used the wrong wave budget');
  updateRun(0);
  check(run.nextGroupT === (timed ? 3.5 : WAVES.groupInterval), mode + ' used the wrong group interval');
  const foe = lab.spawnFoe('husk', new Vec3(2, 0, 3));
  check(foe.damage === foe.def.damage * (timed ? 1.2 : 1), mode + ' used the wrong damage');
  check(foe.maxLife === foe.def.life, mode + ' changed base health');
  if (mode === 'survival') {
    run.clock = 24.9;
    updateRun(0.05);
    check(run.wave === 1, 'Survival advanced early');
    updateRun(0.1);
    check(run.wave === 2, 'Survival did not advance at 25 seconds');
  }
}

/** Check the rules on live foes and the reward on the lab's own save slot. */
export async function checkWarTable(
  lab: Lab,
  check: (ok: boolean, problem: string) => void,
  moments: Pictured[]
): Promise<void> {
  hideSummary();
  for (const options of [{ trial: 'survival' }, { trial: 'gauntlet' }, { trial: 'gauntlet', challenge: 'sight' },
    { knobs: usualKnobs() }]) {
    startRun(1, true, null, false, readTrainingOpts(options));
    checkPace(lab, check, !options.knobs);
  }
  begin('armoured');
  const foe = lab.spawnFoe('husk', new Vec3(2, 0, 3), { wave: 50 });
  check(foe.takeDamage(100) === 40 && foe.takeDamage(400) === 320, 'armour lost its cap or flat block');
  begin('glass');
  check(lab.spawnFoe('husk', new Vec3(2, 0, 3)).takeDamage(100) === 200, 'glass cannon lost its double damage');

  for (const id of ['sight', 'unseen'] as const) {
    begin(id);
    lab.player.place(new Vec3(0, 0, 0), Math.PI);
    faceCamera(Math.PI);
    const [near, , far] = [[0, -3], [-2, -4], [2, -9]].map(([x, z]) => {
      const shade = lab.spawnFoe('husk', new Vec3(x, 0, z));
      shade.spawning = 0.01;
      Object.assign(shade, { speed: 0 });
      return shade;
    });
    await lab.step(190);
    if (id === 'sight') {
      const edge = Array.from({ length: 64 }, (_, i) => mistReach(6, Math.cos(i), Math.sin(i)));
      check(Math.max(...edge) - Math.min(...edge) > 1.5, 'the mist went back to a circle');
    }
    for (const view of ['top', 'third', 'first'] as const) {
      await lab.useView(view);
      if (id === 'sight') {
        check(!near.inMist && near.obj.visible && far.inMist && !far.obj.visible, `fog in ${view} hid the wrong foes`);
      } else {
        check(near.unseen && near.concealed && near.model.kit.u.uShine.value < 0, `no cloak in ${view}`);
      }
      moments.push(await lab.screen(`war-${id}-${view}`));
    }
    if (id === 'unseen') {
      const revealed = () => !near.concealed && near.model.kit.u.uShine.value >= 0 && far.concealed;
      const coverage = () => 1 + near.model.kit.u.uShine.value;
      const cloaked = () => near.concealed && coverage() === 0;
      const fading = () => coverage() > 0 && coverage() < 1 && Math.abs(near.bar!.alpha - coverage()) < 1e-6;
      const strike = () => hurtPlayer(lab.player, 1, 'physical', near.pos, { foe: near, attack: 'strike' });
      lab.player.blockCd = 1; // keep a random shield block out of both strikes
      lab.player.guardUntil = G.time + 0.1;
      check(strike() === 0, 'guard failed to prevent damage');
      await lab.step(10);
      check(cloaked(), 'a prevented strike broke the cloak');
      check(strike() > 0, 'the foe never hurt the hero');
      await lab.step(7);
      check(fading(), 'the attacker or its bar popped into view');
      await lab.step(29);
      check(revealed(), 'dealing damage did not reveal the attacker alone');
      check(strike() > 0, 'the second strike never landed');
      await lab.step(36);
      check(revealed(), 'repeated damage to the hero did not renew the reveal');
      await lab.step(38);
      check(fading(), 'the attacker or its bar vanished in one frame');
      await lab.step(18);
      check(cloaked(), 'the foe stayed visible after attacking');
      check(near.takeDamage(1) > 0, 'the foe never took damage');
      await lab.step(36);
      check(revealed(), 'the foe vanished with the hit flash');
      check(near.takeDamage(1) > 0, 'the foe never took a second hit');
      await lab.step(36);
      check(revealed(), 'repeated hits did not renew the reveal');
      moments.push(await lab.screenNow('war-unseen-damage'));
      await lab.step(38);
      const partial = coverage();
      check(fading(), 'the damaged foe never faded out');
      near.takeDamage(1);
      await lab.step(1);
      check(coverage() > partial && coverage() - partial < 0.12, 'a mid-fade hit jumped or failed to reverse');
      await lab.step(94);
      check(cloaked(), 'the foe stayed visible after taking damage');
      near.takeDamage(near.life);
      await lab.step(7);
      check(!near.alive && coverage() > 0 && coverage() < 1, 'the killing blow skipped the fade');
      await lab.step(10);
      check(!near.alive && near.model.kit.u.uShine.value >= 0, 'a killing blow left the body cloaked');
    }
    await lab.useView('top');
    const witch = lab.spawnFoe('witch', new Vec3(4, 0, -7));
    Object.assign(witch, { speed: 0, spawning: 0.01, cd: 100 });
    await lab.step(3);
    const hidden = () => witch.concealed && (id === 'sight'
      ? witch.inMist && !witch.obj.visible && outlinedLook()?.root !== witch.obj
      : witch.model.kit.u.uShine.value < 0);
    const visible = () => !witch.concealed && witch.obj.visible && (id === 'sight'
      ? witch.inMist && outlinedLook()?.root === witch.obj
      : witch.model.kit.u.uShine.value >= 0);
    check(hidden(), `${id} showed an idle shooter`);
    // Isolate the shot timer from the later impact, which can start its own reveal.
    lab.player.guardUntil = G.time + 4;
    witch.cd = 0;
    await lab.until(() => witch.action?.name === 'attack', 120, 'witch never started aiming');
    witch.cd = 100;
    await lab.step(16);
    check(visible() && far.concealed, `${id} revealed the wrong foes while aiming`);
    moments.push(await lab.screen(`war-${id}-shot`));
    await lab.until(() => !!witch.action?.events[0]?.done, 60, 'witch never fired');
    const shot = G.time;
    await lab.until(() => G.time - shot >= 0.92, 90, 'shot clock stopped');
    check(visible() && far.concealed, `${id} hid the shooter too soon`);
    await lab.until(() => G.time - shot >= 1.05, 20, 'shot clock stopped');
    if (id === 'unseen') {
      const shine = witch.model.kit.u.uShine.value;
      check(shine > -1 && shine < 0, 'the shooter never began fading after one second');
      await lab.step(30);
    }
    check(hidden(), `${id} kept the shooter after the reveal`);
    if (id === 'sight') {
      const x = lab.player.pos.x;
      lab.player.place(new Vec3(x + 1, 0, 0), Math.PI);
      await lab.step(4);
      const centre = mistCentre().x;
      check(centre > x && centre < x + 0.8 && mistWisps().x < centre, 'mist jumped or failed to disperse in layers');
      check(Math.abs(centre - SIGHT.uSightFrom.value.x) < 0.01, 'fog and sight rays parted');
      await lab.step(12);
      check(mistCentre().x > centre && mistCentre().x < x + 1, 'mist stopped following the hero');
      await lab.step(48);
      check(Math.abs(mistCentre().x - lab.player.pos.x) < 0.02 && Math.abs(mistWisps().x - lab.player.pos.x) < 0.06,
        'mist failed to settle after the hero stopped');
    }
  }

  const timed = begin('timed');
  timed.waveTime = 61;
  updateRun(0.1);
  check(timed.trialEnd?.won === false && !challengeRewardReady(), 'timeout did not end in a loss');
  const life = lab.player.life;
  hurtPlayer(lab.player, 1e9);
  check(lab.player.life === life, 'a late hit landed after timeout');
  restartTrial();
  check(G.run !== timed && G.run?.clock === 0 && G.run.topts.challenge === 'timed', 'retry lost the rules or clock');
  const final = begin('weak');
  final.wave = TRIAL.gauntlet.waves;
  final.clock = 100;
  updateRun(0.1);
  check(final.trialEnd?.won === true && challengeRewardReady(), 'the first clear never unlocked the medallion');
  hideSummary();
  const base = lab.player.stats.maxEnergy;
  check(challengeEnergyBonus() === 0 && claimChallengeReward() && !claimChallengeReward(), 'incorrect handover');
  check(Math.abs(lab.player.stats.maxEnergy - base * 1.01) < 1e-6, 'first stone did not grant 1% energy');
  recordTrial('weak', 'forest', 90, true, final.wave, 10);
  check(challengeEnergyBonus() === 0.01, 'a repeat charged the medallion twice');
  for (const [index, id] of CHALLENGE_IDS.entries()) {
    if (id !== 'weak') recordTrial(id, 'crypt', 80, true, final.wave, 10);
    const count = index + 1;
    check(challengeEnergyBonus() === count / 100, `wrong energy at stone ${count}`);
    if (![1, 5, CHALLENGE_IDS.length].includes(count)) continue;
    openArtifact('medallion');
    await lab.step(6);
    moments.push(await lab.screen(`medallion-${count}`));
    closeArtifact();
  }
  abandonRun();
  G.profile = loadProfile(G.profile.classId);
  check(challengeEnergyBonus() === 0.1 && !challengeRewardReady(), 'full charge lost on reload');
  startRun(1, false, null, false, timed.topts);
  check(!G.run!.topts.trial, 'a portal carried over table rules');
  checkPace(lab, check, false);
  check(Math.abs(lab.player.stats.maxEnergy - base * 1.1) < 1e-6, 'full charge missing on the next run');
  abandonRun();
}
