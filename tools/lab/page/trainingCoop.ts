// Training-specific checks on each of the two real game pages carried by the co-op lab.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Report } from './lab';
import { fightRole } from '../../../src/net/role';
import { G } from '../../../src/state';
import { BIOME_IDS } from '../../../src/data/biomes';
import { saveProfile } from '../../../src/loot/profile';
import {
  lobbyChoiceChanged,
  renderMenu,
  selectedTrainingOpts,
  selectTraining,
  pickTrainingOpts,
} from '../../../src/ui/menus';
import { hurtPlayer, hitEnemy } from '../../../src/combat/damage';
import { gainLoot } from '../../../src/game/run';
import { chooseWarTable, setWarChallenge, setWarMode } from '../../../src/game/warTable';
import { challengeRewardReady } from '../../../src/game/challengeReward';
import { TRIAL } from '../../../src/data/trials';
import { boardOf } from '../../../src/game/trials';
import { HOUSE_OBJECTS } from '../../../src/data/houses';
import { backToWarTable } from '../../../src/game/rooms';
import { useOf } from '../../../src/game/villageUses';
import { showVillageCard, villageCardOf } from '../../../src/ui/villageCard';
import { carriedParts } from './tableFlight';
import { visitStep, type VisitStep } from './homeVisits';

/** Steps driven together by the lab's existing co-op link. */
export interface TrainingStep {
  step: 'prepare' | 'lobby' | 'fight' | 'spawn' | 'repeat' | 'leave' | 'finished' | 'canary'
    | 'choose' | 'finish' | 'result' | 'retry' | 'again' | VisitStep
    | 'plan-solo' | 'start-guest' | 'start-host' | 'separate' | 'reunited'
    | 'home' | 'host-plan' | 'guest-plan' | 'host-close' | 'guest-close' | 'restored';
  host?: boolean;
}

let saved = '';
let equipped = 0;
const element = (selector: string): HTMLElement => document.querySelector<HTMLElement>(selector)!;

/** Inspect real lobby controls and each peer's damage/reward path, without replacing the transport. */
export async function trainingCoop(lab: Lab, command: TrainingStep): Promise<Report> {
  if (command.step.startsWith('visit-')) return visitStep(lab, command.step as VisitStep, !!command.host);
  const problems: string[] = [];
  const check = (condition: boolean, message: string): void => {
    if (!condition) problems.push(message);
  };
  if (command.step === 'home') {
    backToWarTable(G.player.slot);
  } else if (command.step === 'host-plan') {
    equipped = carriedParts(G.player);
    check(G.arena.room === 'records' && equipped > 0, 'expected a hero carrying gear beside the table');
    if (command.host) useOf('warTable').use(HOUSE_OBJECTS.find(o => o.id === 'warTable')!);
  } else if (
    command.step === 'guest-plan' ||
    command.step === 'host-close' ||
    command.step === 'guest-close' ||
    command.step === 'restored'
  ) {
    const using =
      command.step === 'host-close' ||
      (command.host ? command.step === 'guest-plan' : command.step === 'guest-close');
    check((villageCardOf()?.use === 'warTable') === using, 'a partner changed our table');
    check(
      G.player.obj.visible && carriedParts(G.player) === (using ? 0 : equipped),
      'wrong hero put gear away or kept it away'
    );
    const partner = G.players.find(p => !p.local);
    check(!!partner && !partner.obj.visible && partner.away, 'private Homesteads became shared');
    check(!!partner && carriedParts(partner) > 0, 'table changed the partner model');
    if (command.step === 'guest-plan' && !command.host)
      useOf('warTable').use(HOUSE_OBJECTS.find(o => o.id === 'warTable')!);
    if ((command.step === 'host-close' && command.host) || (command.step === 'guest-close' && !command.host))
      showVillageCard(null);
  } else if (command.step === 'plan-solo') {
    useOf('warTable').use(HOUSE_OBJECTS.find(o => o.id === 'warTable')!);
    if (!command.host) {
      element('.war-mode[data-m="challenge"]').click();
      check(element('#btn-start').matches(':disabled'), 'can start without a challenge');
      element('.war-chal[data-c="armoured"]').click();
      element('#opt-biome button:nth-child(2)').click();
    }
  } else if (command.step === 'start-guest') {
    const start = element('#btn-start');
    check(
      start.textContent === (command.host ? 'Start party' : 'Start solo') && !start.matches(':disabled'),
      'wrong start action'
    );
    check(element('#war-solo').classList.contains('hidden') !== command.host, 'wrong solo choice');
    if (!command.host) start.click();
  } else if (command.step === 'start-host') {
    if (command.host) {
      check(G.mode === 'menu' && selectedTrainingOpts().knobs !== undefined, 'guest changed the host plan');
      check(element('#btn-start').matches(':disabled'), 'can pull the guest out of a solo challenge');
      element('#war-solo').click();
    }
  } else if (command.step === 'separate') {
    check(G.players.length === 1 && fightRole() === 'solo' && !!G.run?.training, 'solo battle not isolated');
    check(G.arena.biome === BIOME_IDS[command.host ? 0 : 1], 'other player changed our map');
    check(command.host ? G.run?.wave === 4 && !!G.run.topts.knobs && !G.run.topts.harm
      : G.run?.wave === 1 && G.run.topts.challenge === 'armoured', 'other player changed our rules');
  } else if (command.step === 'reunited') {
    check(G.player.slot === (command.host ? 0 : 1) && G.players.length === 2 && G.arena.room === 'records',
      'solo return lost the village slot, party or table');
  } else if (command.step === 'choose') {
    if (command.host) {
      chooseWarTable(true);
      setWarMode('challenge');
      setWarChallenge('armoured');
      selectTraining(true);
      lobbyChoiceChanged();
    }
  } else if (command.step === 'finish') {
    check(G.run?.topts.challenge === 'armoured' && G.run.wave === 1, 'host challenge missing at start');
    if (command.host) {
      G.run!.wave = TRIAL.gauntlet.waves;
      G.run!.clock = 100.03;
      G.run!.kills = 31;
    }
  } else if (command.step === 'result') {
    check(!!G.run?.trialEnd?.won && challengeRewardReady(), 'the party clear did not unlock Hollis');
    const best = boardOf('armoured', G.arena.biome)[0];
    const slain = [...element('#summary .sm-stats').querySelectorAll('b')].at(-1)?.textContent;
    check(best?.reached === TRIAL.gauntlet.waves && slain === '31', 'the result missed the final wave or kill');
    check(!element('#summary').classList.contains('hidden'), 'challenge result never opened');
  } else if (command.step === 'retry') {
    if (command.host) element('#btn-fall-restart').click();
  } else if (command.step === 'again') {
    check(G.run?.topts.challenge === 'armoured' && G.run.wave === 1 && !G.run.trialEnd, 'retry lost the challenge');
    check(element('#summary').classList.contains('hidden'), 'retry left the result open');
  } else if (command.step === 'prepare') {
    const biome = BIOME_IDS[0];
    G.profile.records.bestBanked = { [biome]: 1 };
    G.profile.records.bestReached = { [biome]: command.host ? 4 : 1 };
    saveProfile(G.profile);
    saved = JSON.stringify(G.profile);
    G.arena.setBiome(biome);
    renderMenu();
    if (command.host) {
      chooseWarTable(true);
      setWarMode('custom');
      selectTraining(true);
      pickTrainingOpts(false, false, false, false);
    }
  } else if (command.step === 'lobby') {
    if (command.host) {
      check(element('#btn-start').textContent === 'Start party', 'party start missing');
      check(element('#opt-wave .wv-val').textContent?.includes('Wave 4') === true, 'host reached wave not shown');
      check(!selectedTrainingOpts().ghosts, 'host lost its real-looking foes');
    } else {
      check(selectedTrainingOpts().ghosts, 'host overwrote the guest plan');
    }
  } else if (command.step === 'fight' || command.step === 'canary') {
    const run = G.run!;
    check(run.training && run.wave === 4, 'host training mode/wave not used');
    check(!lab.player.sandbox, 'training has lobby free casting');
    check(run.topts.harm === false, 'the host\'s harmless shades did not reach the run');
    check(run.topts.ghosts === false, 'the host\'s real-looking foes did not reach the run');
    lab.player.guardUntil = 0;
    const life = lab.player.life;
    if (command.step === 'canary') run.training = false;
    const control = lab.player.stats.maxLife / 2 + lab.player.stats.blockAmount;
    const damage = hurtPlayer(lab.player, command.step === 'canary' ? control : 1e5);
    const hurt = damage > 0 || lab.player.life < life;
    if (command.step === 'canary') {
      check(hurt, 'training immunity canary was missed');
      run.training = true;
      lab.player.reset();
    } else check(!hurt, 'training peer took enemy damage');
    const item = Object.values(G.profile.equipped).find(Boolean)!;
    gainLoot(item);
    check(run.bag.length === 0 && run.score === 0, 'training peer accepted loot/score');
    check(JSON.stringify(G.profile) === saved, 'training peer changed its profile');
  } else if (command.step === 'spawn') {
    const foe = lab.spawnFoe('husk', new Vec3(4, 0, 4));
    foe.spawning = 0;
    foe.invulnerable = false;
    hitEnemy(foe, 1e9, { by: lab.player, skill: lab.player.cls.skills[0] });
    check(!foe.alive, 'training foe could not be killed');
    check(G.run!.score === 0 && G.run!.bag.length === 0, 'host kill awarded training rewards');
  } else if (command.step === 'repeat') {
    check(G.run!.wave === 4, 'training advanced beyond the selected wave');
    element('#decision .cont').click();
  } else if (command.step === 'leave') {
    element('#decision .bank').click();
  } else if (command.step === 'finished') {
    check(G.mode === 'menu', 'training peer did not return to the lobby');
    check(JSON.stringify(G.profile) === saved, 'leaving Custom Battle changed progression, stash or records');
  }
  return { text: command.step, problems };
}
