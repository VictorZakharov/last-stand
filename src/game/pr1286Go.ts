// PR 1286's test shortcut, from Kenneth (8 Dec): `?go=cave` takes the hero straight into the stone chamber once the
// lobby is up (a first visit: once a hero is chosen), `?go=boss` begins the trial there too, so the cave and its
// fight (and their music) can be tried without the walk; `?go=win` begins it and wins it once it's on (the
// Trial's reward and its card, game/trialReward.ts, without the fight), every time: the hero's earning is
// forgotten first, and a class whose Trial skill isn't in this build yet (each is on a PR of its own) is given the
// last of its skills on key 3 to earn in its place, for this page alone. On that PR's preview, or a dev build with `?pr1130Trials`
// (the seed that opens the way down, loot/pr1130Trials.ts). Once a page load; reload to go again. Bound by the lines
// marked "PR 1286" in `main.ts`: to remove it, unbind those.
import { G } from '../state';
import { pr1130WayOpen } from '../loot/pr1130Trials';
import { isReadying } from './warm';
import { enterRoom } from './rooms';
import { openRuinsForPage, wakeChamberForPage } from './trialsQuest';
import { beginTrial, winTrialNow } from './trialFight';
import { TRIAL } from './trialState';
import { TRIAL_REWARDS } from '../data/trialRewards';
import { earnedSkills } from '../loot/earnedSkills';

const wanted = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('go');
/** seconds the place must have stood ready before the next step, so each is seen arriving */
const SETTLE = 1.5;
const fights = wanted === 'boss' || wanted === 'win';
let stage: 'lobby' | 'chamber' | 'fight' | 'done' = wanted === 'cave' || fights ? 'lobby' : 'done';
let ready = 0;

/** The hero's Trial skill to be earned again, a stand-in named where his class's isn't in this build. */
function forgetReward(): void {
  const cls = G.player.cls, table = TRIAL_REWARDS as Record<string, string>;
  if (!cls.skills.some((skill) => skill.impl === table[cls.id])) {
    const standIn = cls.skills.filter((skill) => skill.key === '3').pop();
    if (standIn) table[cls.id] = standIn.impl;
  }
  const earned = earnedSkills(G.profile);
  earned.splice(0, earned.length);
}

export function stepPr1286Go(dt: number): void {
  if (stage === 'done' || !pr1130WayOpen()) return;
  // (`win`: the fight won once it's on and he's stood in it a moment)
  if (stage === 'fight') {
    ready = TRIAL.on ? ready + dt : 0;
    if (ready >= SETTLE && winTrialNow()) stage = 'done';
    return;
  }
  const inChamber = G.arena.room === 'trials';
  const waiting = G.mode !== 'menu' || G.arena.hallShown || isReadying() || (stage === 'chamber' && !inChamber);
  ready = waiting ? 0 : ready + dt;
  if (ready < SETTLE) return;
  ready = 0;
  if (stage === 'lobby') {
    stage = fights ? 'chamber' : 'done';
    // (the sunken door taken as open for this page: `?go=` skips its key and its cutscene as it skips the walk)
    openRuinsForPage();
    // (and the chamber taken as awake: its waking's cutscene skipped with the rest)
    wakeChamberForPage();
    if (!inChamber) enterRoom('trials');
    return;
  }
  if (wanted === 'win') forgetReward();
  stage = wanted === 'win' ? 'fight' : 'done';
  void beginTrial();
}
