// PR 1286's test shortcut, from Kenneth (8 Dec): `?go=cave` takes the hero straight into the stone chamber once the
// lobby is up (a first visit: once a hero is chosen), `?go=boss` begins the trial there too, so the cave and its
// fight (and their music) can be tried without the walk; `?go=key` plays Hollis's key scene in the library as a first time, `?go=win` begins the trial and wins it once it's on (the
// Trial's reward and its card, game/trialReward.ts, without the fight), every time: the hero's earning is
// forgotten first (the preview gives every hero his skill earned, loot/pr1286Skills.ts). On that PR's preview, or a
// dev build with `?pr1130Trials`
// (the seed that opens the way down, loot/pr1130Trials.ts). Once a page load; reload to go again. Bound by the lines
// marked "PR 1286" in `main.ts`: to remove it, unbind those.
import { G } from '../state';
import { pr1130WayOpen } from '../loot/pr1130Trials';
import { isReadying } from './warm';
import { enterRoom } from './rooms';
import { openRuinsForPage, trialsOf, wakeChamberForPage } from './trialsQuest';
import { forgetDiscovered } from './discovered';
import { playKeyScene } from './keyScene';
import { beginTrial, winTrialNow } from './trialFight';
import { TRIAL } from './trialState';
import { earnedSkills } from '../loot/earnedSkills';

let wanted = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('go');
/** seconds the place must have stood ready before the next step, so each is seen arriving */
const SETTLE = 1.5;
let fights = wanted === 'boss' || wanted === 'win';
let stage: 'lobby' | 'chamber' | 'fight' | 'library' | 'keyplay' | 'done' = firstStage();

/** The stage a `?go=` starts at. */
function firstStage(): typeof stage {
  return wanted === 'cave' || fights ? 'lobby' : wanted === 'key' ? 'library' : 'done';
}

/** For a harness (`lab trialscenes`): the page taken as loaded with `?go=<go>`, its shortcut to run again from its start. */
export function goAsLoadedWith(go: string | null): void {
  wanted = go;
  fights = wanted === 'boss' || wanted === 'win';
  stage = firstStage();
  ready = 0;
}
let ready = 0;

/** The hero's Trial skill to be earned again. */
function forgetReward(): void {
  const earned = earnedSkills(G.profile);
  earned.splice(0, earned.length);
}

export function stepPr1286Go(dt: number): void {
  if (stage === 'done' || !pr1130WayOpen()) return;
  // (`key`: into the library with the Trials not yet taken up and the scene not yet seen, the scene played there: the
  // player's first time at Hollis's reply)
  if (stage === 'library') {
    const waiting = G.mode !== 'menu' || G.arena.hallShown || isReadying();
    ready = waiting ? 0 : ready + dt;
    if (ready < SETTLE) return;
    stage = 'keyplay';
    ready = 0;
    forgetDiscovered('key');
    Object.assign(trialsOf(), { started: false, key: false });
    enterRoom('library');
    return;
  }
  if (stage === 'keyplay') {
    ready = G.arena.room === 'library' && !isReadying() ? ready + dt : 0;
    if (ready < SETTLE) return;
    stage = 'done';
    playKeyScene();
    return;
  }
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
