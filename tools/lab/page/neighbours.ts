import { setVolumes, volumeSettings } from '../../../src/core/audio';
import { stageCamera } from '../../../src/core/renderer';
import { dilemmas } from '../../../src/data/neighbourDilemmas';
import { news } from '../../../src/data/neighbourNews';
import { heldHour, holdHour } from '../../../src/game/clock';
import { useOffered } from '../../../src/game/keyTakers';
import { memories } from '../../../src/game/neighbourMemory';
import { neighbours, type Neighbour } from '../../../src/game/social';
import { G } from '../../../src/state';
import { crestNow } from '../../../src/ui/crestBlow';
import type { Visit } from './commands/neighbours';
import { goInto, standAt } from './decorStand';
import { boxOf, middleOf, type Lab, type Pictured, type Report } from './lab';
import { touchMode } from './uiTouch';
import { paintedWhole } from './minimapCastleStands';
import { canvasOf, readOpaque } from './pixels';
import { Vec3 } from './sceneApi.ts';
import { waitForCrest } from './uiCrest';
import { undrawn } from './unposed';
import { toVillage } from './village';

/** Interact in the world. The NPC is never moved to the hero or given a cue by the check. */
export async function visit(lab: Lab, { canary, area, film, offer, join, touch, voiced }: Visit): Promise<Report> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  const hour = heldHour(), drawing = lab.drawing;
  const hall = area === 'hall', gate = area === 'gate', wall = area === 'wall' || gate;
  const yard = area === 'yard', round = ['rowan', 'cedric', 'berel', 'athol'].indexOf(area);
  const outside = wall || yard || round >= 0;
  const atHour = hall ? 10 : round >= 0 ? 6 + round / 2 + 2 / 60 : 12;
  const rect = { left: 0, top: 0, width: innerWidth, height: innerHeight };
  let scene = 'talk', frames = 0;
  function record() {
    const c = canvasOf(readOpaque(rect)), png = c.toDataURL('image/jpeg', 0.93);
    const tile = { view: 'screen', width: c.width, height: c.height, png };
    moments.push({ label: scene + '-' + frames++, notes: [], tiles: [tile] });
  }
  async function hold(n: number) {
    if (!film) return undrawn(() => lab.step(n));
    for (let k = 0; k < n; k += 3) {
      await lab.step(3);
      record();
    }
  }
  async function shot(label: string) {
    if (!film) {
      await lab.step(2);
      moments.push(await lab.screenNow(label));
    }
  }
  function checkVisitor(person: Neighbour) {
    const joint = G.player.model.joints?.head;
    if (canary || !joint) return;
    const dir = joint.getWorldDirection(new Vec3());
    const toSpeaker = person.head.getWorldPosition(new Vec3()).sub(joint.getWorldPosition(new Vec3()));
    const dot = dir.x * toSpeaker.x + dir.z * toSpeaker.z;
    const off = Math.abs(Math.atan2(dir.x * toSpeaker.z - dir.z * toSpeaker.x, dot));
    const angle = Math.atan2(toSpeaker.x, toSpeaker.z) - G.player.facing;
    const yaw = Math.atan2(Math.sin(angle), Math.cos(angle));
    lines.push('Visitor gaze error ' + (off * 180 / Math.PI).toFixed(1) + ' degrees, bearing ' +
      (yaw * 180 / Math.PI).toFixed(1));
    if (off > 0.42) problems.push('Visitor looked past the speaker');
  }
  const { effects } = volumeSettings();
  try {
    holdHour(atHour);
    await toVillage(lab);
    // Undrawn steps advance faster than Web Audio. Test caption timing here
    // and keep the real audio clock in the separate --voiced recording.
    if (!voiced) setVolumes({ effects: 0 });
    if (touch) await touchMode(lab);
    holdHour(atHour);
    lab.drawing = true;
    if (outside) await goInto(lab, 'castle');
    await lab.step(30);
    // The village crest advances only on drawn frames. A neighbour waiting
    // at a post is already in the world before the last letter fades.
    if (film || outside || voiced) await waitForCrest(lab);
    if (outside) {
      // Jumping from the gate straight to an archer gives the minimap
      // worker no browser frames to finish the floors before the visit.
      const plan = await paintedWhole(lab);
      lines.push('Gate map ready after ' + plan.frames + ' more frames (' + Math.round(plan.ms) + ' ms)');
    }
    if (gate) {
      await roofVisit();
      return { text: lines.join('\n'), problems, moments };
    }
    const id = yard ? 'castle:recruit:0' : 'castle:rowan:' + area;
    if (yard || round >= 0) {
      await undrawn(() => lab.until(() => neighbours.has(id), yard ? 1760 : 180, 'No break for ' + id));
    }
    const west = yard || round >= 0 ? neighbours.get(id) :
      wall ? [...neighbours.values()].find(n => n.role === 'archer') :
      neighbours.get(hall ? 'village:alys' : 'village:west');
    const east = neighbours.get(hall ? 'village:edwin' : 'village:east');
    if (!west || (!outside && !east)) throw Error('Missing neighbours ' + [...neighbours.keys()].join(','));
    if (!outside) {
      const atWork = () => hall ? west.root.position.x > 7.4 : west.root.position.z > -9;
      await undrawn(() => lab.until(atWork, 1800, 'Never reached the day post'));
    }
    const at = west.root.getWorldPosition(new Vec3());
    if (join && east) {
      await listen(west, east);
      return { text: lines.join('\n'), problems, moments };
    }
    const onWatch = west.root.rotation.y;
    // Stand on the steps side of the square, clear of the fountain's
    // collider. Leave both faces in shot when the player looks over.
    const yaw = wall ? west.root.rotation.y + 1.86 : hall ? Math.PI : Math.PI + 0.46;
    const view = yaw + Math.PI + (hall ? -0.24 : wall ? 0 : -0.36);
    if (yard) {
      const other = neighbours.get('castle:recruit:1')!.root.getWorldPosition(new Vec3());
      const side = Math.atan2(at.x - other.x, at.z - other.z) + Math.PI / 2;
      const x = (at.x + other.x) / 2 + Math.sin(side) * 1.72;
      const z = (at.z + other.z) / 2 + Math.cos(side) * 1.72;
      await standAt(lab, x, z, Math.atan2(at.x - x, at.z - z), 'third', at.y);
    } else if (round >= 0) {
      await standAt(lab, -22.75, -29, Math.atan2(at.x + 22.75, at.z + 29), 'third', at.y);
    } else {
      await standAt(lab, at.x + 1.43 * Math.sin(yaw), at.z + 1.43 * Math.cos(yaw), view, 'third', at.y);
    }
    await lab.step(10);
    lines.push(west.id + ' ' + at.toArray().join(',') + ', use ' + useOffered()?.verb +
      ', hero ' + G.player.obj.position.toArray().join(','));
    await shot('approach');
    if (useOffered()?.verb !== 'Talk') return { text: lines.join(' '), moments, problems: ['Missing talk prompt'] };
    const book = memories(G.profile);
    await hold(wall ? 60 : 24);
    await lab.step(1, () => ({ keys: ['e'] }));
    await hold(54);
    await shot('greeting');
    if (!west.cue?.prompted || !west.cue.speaking) {
      const picked = [...neighbours.values()].find(n => n.cue?.prompted);
      return { text: lines.join(' '), moments, problems: ['No greeting from ' + west.id + ', got ' + picked?.id] };
    }
    const button = () => document.querySelector<HTMLButtonElement>('#neighbour-work');
    if (voiced) {
      const { workVoice } = await import('./neighbourVoice');
      return await workVoice(lab, west, canary);
    }
    for (let i = 0; i < 34 && button()?.disabled !== false; i++) await hold(9);
    const work = button();
    if (!work || work.disabled) throw Error('No questions');
    await hold(42);
    await shot('questions');
    if (touch) {
      const buttons = document.querySelectorAll<HTMLButtonElement>('#neighbour-choices button:not(:disabled)');
      const shortest = Math.min(...Array.from(buttons, b => boxOf(b).height));
      lines.push(buttons.length + ' choices, shortest ' + shortest.toFixed(1) + ' CSS px');
      if (buttons.length < 5 || shortest < 32) problems.push('Missing or small touch targets');
    }
    if (crestNow().state === 'up') problems.push('Village crest covered the conversation');
    if (offer) {
      await advise(west, offer, yaw, view);
      if (!wall && east && !canary) {
        await listen(west, east);
        const story = news[west.id].options[offer === 'first' ? 0 : 1];
        const heard = book.follow(east.id, 0);
        lines.push('Neighbour heard ' + heard?.label + ', expected ' + story.follow[0]);
        if (heard?.words !== story.follow[2] || !book.knows(west.id).shared) {
          problems.push('The other neighbour did not hear the chosen suggestion');
        }
      }
      return { text: lines.join('\n'), problems, moments };
    }
    const beforeReply = west.cue.elapsed;
    if (canary) await lab.step(1, () => ({ keys: ['e'] }));
    else if (touch) await lab.tap(middleOf(work));
    else await lab.clickOn(work);
    await hold(45);
    await shot('reply');
    if (touch && !document.body.classList.contains('touch')) problems.push('Lost touch controls after asking');
    if (west.cue && west.cue.elapsed <= beforeReply) problems.push('Reply restarted the listener’s blink clock');
    checkVisitor(west);
    if (outside) {
      const dir = west.head.getWorldDirection(new Vec3());
      const toHero = G.player.obj.position.clone().sub(west.head.getWorldPosition(new Vec3()));
      const off = Math.abs(Math.atan2(dir.x * toHero.z - dir.z * toHero.x, dir.x * toHero.x + dir.z * toHero.z));
      lines.push('Reply gaze error ' + (off * 180 / Math.PI).toFixed(1) + ' degrees');
      if (off > 0.34) problems.push(west.id + ' spoke facing away from the visitor');
    }
    if (!west.cue?.speaking || book.knows(west.id).asked.work) problems.push('Premature or missing work answer');
    for (let i = 0; i < 40 && work.disabled && west.cue; i++) await hold(9);
    if (work.disabled || book.knows(west.id).asked.work !== 1) problems.push('Reply never ended');
    if (west.cue) await lab.step(1, () => ({ keys: ['e'] }));
    await hold(yard ? 231 : outside ? 87 : 39);
    if (yard && (neighbours.has(id) || west.root.userData.task === 'Catch breath')) {
      problems.push('Recruits did not resume their drill');
    }
    if (round >= 0 && west.root.getWorldPosition(new Vec3()).distanceTo(at) > 0.03) {
      problems.push('Driver left the hitch during the conversation');
    }
    if (wall && (west.root.position.distanceTo(at) > 0.02 || Math.cos(west.root.rotation.y - onWatch) < 0.99))
      problems.push('Archer failed to return to watch at the same post');
    if (west.cue || G.player.neighbourLook) problems.push('Closing the conversation left an actor engaged');
    if (!outside && east) await listen(west, east);
    return { text: lines.join('\n'), problems, moments };
  } finally {
    if (!voiced) setVolumes({ effects });
    if (gate && film) stageCamera(null, true);
    lab.drawing = drawing;
    holdHour(hour);
  }

  async function roofVisit() {
    const guard = neighbours.get('castle:guard:14'), archer = neighbours.get('castle:archer:22');
    if (!guard || !archer) throw Error('No gatehouse pair ' + [...neighbours.keys()].join(', '));
    if (!canary) await standAt(lab, 10.65, 26, 0.27, 'third', 7.8);
    // From the player's shoulder the centre post is just outside the frame.
    if (film) stageCamera({ pos: new Vec3(9.05, 10.2, 24.55), look: new Vec3(9.55, 8.93, 29.28),
      fov: 53, glide: Infinity }, true);
    scene = 'round';
    const speakers = new Set<string>();
    const angles = new Map<string, number[]>();
    const head = new Vec3(), towards = new Vec3(), forward = new Vec3();
    const p = new Vec3(), q = new Vec3();
    let gap = Infinity, away = false, home = false;
    const post = guard.root.getWorldPosition(p).clone();
    lines.push('Post ' + post.toArray() + ', archer ' + archer.root.getWorldPosition(q).toArray());
    if (Math.abs(post.y - 7.8) > 0.2) throw Error('Guard on wrong deck');
    for (let i = 0; i < 400 && guard.root.getWorldPosition(p).distanceTo(post) < 0.025; i++) {
      await undrawn(() => lab.step(12));
    }
    for (let i = 0; i < 650; i++) {
      await hold(3);
      const d = guard.root.getWorldPosition(p).distanceTo(post);
      gap = Math.min(gap, p.distanceTo(archer.root.getWorldPosition(q)));
      if (d > 2) away = true;
      for (const [person, other] of [[guard, archer], [archer, guard]]) {
        if (person.cue?.peer === other.id && person.cue.elapsed > 1.1) {
          person.head.getWorldPosition(head);
          other.head.getWorldPosition(towards).sub(head);
          person.head.getWorldDirection(forward);
          const sample = angles.get(person.id) ?? [];
          sample.push(towards.angleTo(forward) * 180 / Math.PI);
          angles.set(person.id, sample);
        }
        if (person.cue?.speaking && person.cue.peer === other.id && !speakers.has(person.id)) {
          speakers.add(person.id);
          await shot('speaker-' + speakers.size);
        }
      }
      if (away && d < 0.05) {
        home = true;
        await hold(57);
        break;
      }
    }
    lines.push('Closest ' + gap.toFixed(2) + ' m, speakers ' + [...speakers].join(', ') + ', returned ' + home);
    if (!away || !home) problems.push('Incomplete gatehouse round');
    if (speakers.size !== 2) problems.push('Missing gatehouse exchange');
    for (const actor of [guard, archer]) {
      const samples = angles.get(actor.id) ?? [];
      const mean = samples.reduce((sum, value) => sum + value, 0) / Math.max(1, samples.length);
      lines.push(actor.id + ' mean gaze error ' + mean.toFixed(1) + ' deg over ' + samples.length + ' frames');
      if (samples.length < 8 || !(mean < 24)) problems.push('Missed listener ' + actor.id);
    }
  }

  async function advise(person: Neighbour, choice: 'first' | 'second', yaw: number, view: number) {
    const problem = dilemmas[person.id] ?? dilemmas[person.role];
    const advice = problem.answers[choice === 'first' ? 0 : 1];
    const book = memories(G.profile);
    const button = (id: string) => document.querySelector<HTMLButtonElement>('#neighbour-' + id)!;
    const caption = () => document.querySelector('#neighbour-choices span')?.textContent;
    async function hear(line: string, next: string) {
      for (let i = 0; i < 55 && button(next).disabled && person.cue; i++) await hold(9);
      if (!person.cue || button(next).disabled || !caption()?.endsWith(line))
        throw Error('Expected ' + line + ', got ' + caption());
      await hold(27);
      lines.push(caption()!);
    }
    await lab.clickOn(button('reply'));
    await hear(problem.ask, choice);
    if (!button('work').disabled || button(choice).textContent !== advice.label)
      problems.push('The visitor did not get the requested choice');
    await shot('decide');
    checkVisitor(person);
    if (!film && !canary) {
      // Leave the alternatives open long enough to read both twice.
      await undrawn(() => lab.step(28 * 60));
      if (!person.cue || button('first').disabled || button('second').disabled || !caption()?.endsWith(problem.ask))
        throw Error('Lost the choice while reading ' + problem.ask);
      lines.push('Both answers still available after 28 s');
    }
    await lab.clickOn(button(choice));
    await hold(39);
    await shot('decision');
    if (book.knows(person.id).suggestion) problems.push('Recorded a suggestion before hearing the reply');
    if (canary) {
      await lab.step(1, () => ({ keys: ['e'] }));
      await hold(36);
    } else await hear(advice.reply, 'work');
    if (book.knows(person.id).suggestion !== (choice === 'first' ? 1 : 2)) {
      problems.push('The speaker did not remember the chosen suggestion');
      return;
    }
    await lab.clickOn(button('leave'));
    await hold(60);
    if (person.cue || G.player.neighbourLook) problems.push('Visitor still engaged');
    // Wait beyond the quick repeat greeting. Only cut between visits.
    await undrawn(() => lab.step(38 * 60));
    scene = 'return';
    const at = person.root.getWorldPosition(new Vec3());
    await standAt(lab, at.x + 1.43 * Math.sin(yaw), at.z + 1.43 * Math.cos(yaw), view, 'third', at.y);
    await hold(27);
    await lab.step(1, () => ({ keys: ['e'] }));
    await hold(30);
    await shot('remember');
    await hear(advice.recall, 'work');
    await shot('recall');
    checkVisitor(person);
    if (!book.knows(person.id).recalled) problems.push('The remembered line did not finish');
    await lab.clickOn(button('leave'));
    await hold(78);
  }

  async function listen(a: Neighbour, b: Neighbour) {
    scene = 'exchange';
    if (hall) await standAt(lab, 5.8, -16.2, 0.54, 'third');
    else await standAt(lab, -1.45, -7.72, 0, 'top');
    let first = '', second = '', gap = Infinity;
    const p = new Vec3(), q = new Vec3();
    for (let i = 0; i < 180; i++) {
      await undrawn(() => lab.step(12));
      gap = Math.min(gap, a.head.getWorldPosition(p).distanceTo(b.head.getWorldPosition(q)));
      if (a.cue?.active && b.cue?.active) break;
    }
    if (join) {
      if (!a.cue || !b.cue) throw Error('No exchange to join');
      const here = a.root.getWorldPosition(p), there = b.root.getWorldPosition(q);
      const yaw = Math.atan2(here.x - there.x, here.z - there.z) - 0.68;
      await standAt(lab, here.x + 1.3 * Math.sin(yaw), here.z + 1.3 * Math.cos(yaw),
        yaw + Math.PI + 0.22, 'third', here.y);
      await hold(39);
      const use = useOffered()?.verb;
      lines.push('During exchange: ' + use + ', distance ' + here.distanceTo(G.player.obj.position).toFixed(2));
      if (!a.cue || !b.cue || (!a.cue.speaking && !b.cue.speaking)) throw Error('Not mid-sentence');
      await shot('before');
      if (use !== 'Talk') problems.push('Cannot approach a neighbour who is talking to someone else');
      if (!canary) await lab.step(1, () => ({ keys: ['e'] }));
      await hold(54);
      await shot('during');
      if (!a.cue?.prompted || !a.cue.speaking || b.cue || !G.player.neighbourLook)
        problems.push('The chosen speaker did not turn to the visitor and let the other go');
      const journal = memories(G.profile);
      if (journal.follow(a.id, 0) || journal.follow(b.id, 0)) problems.push('Remembered an unfinished story');
      for (let i = 0; i < 50 && a.cue?.speaking; i++) await hold(9);
      if (a.cue?.prompted) await lab.step(1, () => ({ keys: ['e'] }));
      await hold(57);
      if (a.cue || b.cue || G.player.neighbourLook) problems.push('Someone still engaged');
      return;
    }
    for (let i = 0; i < 400 && (a.cue || b.cue); i++) {
      await hold(3);
      const person = [a, b].find(n => n.cue?.speaking && !n.cue.prompted);
      if (!person || person.id === first || second) continue;
      if (!first) first = person.id;
      else second = person.id;
      await shot(second ? 'listener' : 'speaker');
    }
    await hold(30);
    lines.push('Nearest ' + gap.toFixed(2) + ' m, speaker ' + first + ', reply ' + second);
    if (!second) problems.push('Did not hear two neighbours');
    if (a.cue || b.cue) problems.push('Conversation did not finish');
    if (!second || !hall) return;
    scene = 'follow';
    const at = a.root.getWorldPosition(p);
    await standAt(lab, at.x + 0.5, at.z - 1.38, -0.56, 'third', at.y);
    await hold(27);
    await lab.step(1, () => ({ keys: ['e'] }));
    const follow = () => document.querySelector<HTMLButtonElement>('#neighbour-follow');
    for (let i = 0; i < 35 && follow()?.disabled !== false; i++) await hold(9);
    const ask = follow();
    if (!ask || ask.disabled || !a.cue) {
      problems.push('Cannot ask the gardener about the conversation, selected ' +
        [...neighbours.values()].find(n => n.cue?.prompted)?.id);
      return;
    }
    lines.push('Follow-up ' + ask.textContent);
    await hold(48);
    await shot('followUp');
    await lab.clickOn(ask);
    await hold(48);
    await shot('answer');
    const work = document.querySelector<HTMLButtonElement>('#neighbour-work')!;
    for (let i = 0; i < 40 && work.disabled && a.cue; i++) await hold(9);
    if (!a.cue || !ask.disabled || work.disabled) problems.push('Follow-up not heard exactly once');
    await hold(24);
    if (a.cue) await lab.step(1, () => ({ keys: ['e'] }));
    await hold(63);
  }
}
