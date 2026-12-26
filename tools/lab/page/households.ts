// Walk through the actual doors. Read the group the engine draws, not just the plan for a house.
import { G } from '../../../src/state';
import { mouthOf, takeUrl } from '../../../src/audio/neighbourSpeech';
import { audioContext } from '../../../src/core/audio';
import { REMARKS, SAYINGS } from '../../../src/data/neighbourTalk';
import { showOverlays } from '../../../src/core/renderer';
import { Vec3 } from './sceneApi.ts';
import { HOMES, STREETS, type Home } from '../../../src/data/neighbours';
import { day, householdStudy } from '../../../src/world/neighbourDay';
import type { Lab, Pictured, Report } from './lab';
import { goInto, placeAt } from './roomsEntered';
import { toVillage } from './village';

type Scene = Home | 'square' | 'tavern';
export interface Visits { scenes?: Scene[]; film: boolean; canary: boolean; voices: boolean }
const present = () => G.arena.shownGroup().children.filter(n => n.visible && n.name.startsWith('resident '));
const find = (name: string) => present().find(n => n.name === 'resident ' + name);
const part = (scene: Scene) => scene === 'square' ? null : scene;
const homeOf = (scene: Scene) => scene === 'square' || scene === 'tavern' ? 'apiary' : scene;

async function voices() {
  const ctx = audioContext();
  if (!ctx) throw new Error('households: no audio context');
  const unique = new Set<string>();
  let seconds = 0;
  for (const home of STREETS) for (const id of HOMES[home]) {
    let count = 0;
    for (const topic of REMARKS) for (const i of SAYINGS[id][topic].keys()) {
      const url = takeUrl(id, topic, i);
      if (!url || unique.has(url)) throw new Error('Missing or duplicate ' + id + ' ' + topic + i);
      unique.add(url);
      const response = await fetch(url);
      if (!response.ok) throw new Error('Could not load ' + url);
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
      const pose = mouthOf(buffer);
      let peak = 0;
      for (let at = 0; at < buffer.duration; at += 0.02) peak = Math.max(peak, pose(at).open);
      if (!(peak > 0.1)) throw new Error('Silent or still ' + url);
      seconds += buffer.duration;
      count++;
    }
    if (count < 51) throw new Error('Only ' + count + ' lines for ' + id);
  }
  return unique.size + ' clips decoded with mouth movement, ' + Math.round(seconds) + ' seconds';
}

export async function visit(lab: Lab, options: Visits): Promise<Report> {
  await toVillage(lab);
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  const chores = new Map<string, Set<string>>();
  let caught = false;
  try {
    if (options.voices) lines.push(await voices());
    for (const scene of options.scenes ?? ['square', 'tavern', ...STREETS]) {
      const room = part(scene), home = homeOf(scene);
      await goInto(lab, room ?? undefined);
      // enterRoom can finish synchronously. Let arena.update switch placeLife and the navigation
      // grid before reading the first route, or a cottage walk is measured on the square's grid.
      await lab.step(1);
      const house = scene === home;
      for (const h of house ? [home] : STREETS) {
        const speeds = new Set<string>();
        for (let t = 0; t < 340; t++) {
          let n = 0;
          for (let i = 0; i < 2; i++) {
            const e = day(h, i, t, room);
            if (!e) continue;
            n++;
            if (!chores.has(e.id)) chores.set(e.id, new Set());
            chores.get(e.id)!.add(e.task);
            if (e.speed && e.at >= 1 && e.duration - e.at >= 1) speeds.add(e.speed.toFixed(2));
            if (!Number.isFinite(e.x + e.z + e.facing)) throw new Error(e.id + ' invalid position');
          }
          if (house && !n) throw new Error(h + ' empty at ' + t);
        }
        lines.push(scene + ' ' + h + ' m/s ' + [...speeds].join(' '));
      }
      const offset = [0, 11, 81, 92][STREETS.indexOf(home)];
      const times = scene === 'square' ? [34, 41, 50] : scene === 'tavern' ? [85, 90, 93]
        : [178, 193, 241, 282, 323, 178 + 170];
      const sequence = options.film ? filmTimes(scene) : times;
      let index = 0;
      for (const t of sequence) {
        const at = (t + 340 - offset) % 340;
        const member = t >= 340 ? 1 : 0;
        const name = HOMES[home][member];
        const e = day(home, member, at, room);
        if (!e) throw new Error(name + ' missing from ' + scene + ' at ' + t);
        if (!index || !options.film || t - sequence[index - 1] > 0.1) {
          householdStudy.at = at;
          placeAt(scene === 'square' ? [3, 5] : [-0.4, 0.97], Math.PI);
          await lab.step(2);
          const clock = window.__labClock, start = clock.realNow();
          while (!find(name)) {
            if (clock.realNow() - start > 16000) throw new Error('no visible ' + name + ' in ' + scene);
            await clock.realFrame();
            await lab.step(1);
          }
          await lab.step(28);
          await clock.realFrame();
        } else {
          for (let frame = 2; frame >= 0; frame--) {
            householdStudy.at = at - frame / 60;
            await lab.step(1);
          }
        }
        const root = find(name);
        if (!root) throw new Error(name + ' vanished');
        if (house && present().some(n => !HOMES[home].some(id => n.name === 'resident ' + id))) {
          throw new Error('unexpected guest ' + scene);
        }
        if (options.canary && !caught) {
          root.visible = false;
          caught = !find(name);
          root.visible = true;
        }
        const miss = Math.hypot(root.position.x - e.x, root.position.z - e.z);
        if (miss > 0.01) problems.push(name + ' missed ' + e.task + ' at ' + t + ' by ' + miss.toFixed(4) + 'm');
        const angle = house && Math.abs(e.x) > 2 ? -Math.sign(e.x) * 0.15
          : scene === 'tavern' ? -0.09 : scene === 'square' ? -1.25 : Math.sign(e.x) * -0.49;
        G.player.facing = angle;
        const label = scene + '-' + (options.film ? String(index).padStart(4, '0') : name + '-' + e.task);
        const centre = root.position.clone();
        centre.y += (e.seat ? 0.74 : 0.94) * root.scale.x;
        const hero = lab.model.root, shown = hero.visible;
        // The close-up can otherwise put the player's back between the camera and the resident.
        try {
          hero.visible = false;
          showOverlays(false);
          moments.push(lab.picture(label, ['front'], [], { at: centre, distance: 4.65 * root.scale.x }));
        } finally {
          hero.visible = shown;
          showOverlays(true);
        }
        if (house && index === 0 && !options.film) {
          G.player.facing = Math.PI;
          moments.push(await lab.screen(scene + '-room'));
          showOverlays(false);
          moments.push(lab.picture(scene + '-floor', ['plan'], [], { at: new Vec3(), distance: 18.5 }));
          showOverlays(true);
        }
        index++;
      }
      lines.push(scene + ' ' + index + ' moments');
    }
    if (!options.scenes) {
      if (chores.size !== 8) problems.push('expected eight different residents');
      for (const [id, tasks] of chores) if (tasks.size !== 20) problems.push(id + ' did ' + tasks.size + ' activities');
    }
    if (options.canary && !caught) problems.push('missing resident went unnoticed');
    return { text: lines.join('\n'), problems, moments };
  } finally {
    householdStudy.at = undefined;
    showOverlays(true);
  }
}

function filmTimes(scene: Scene) {
  const takes = {
    apiary: [[171, 177], [203, 211], [216, 221]],
    dyehouse: [[187, 192], [320, 334]],
    pottery: [[155, 158], [161, 166], [278, 282], [305, 309]],
    orchard: [[240, 244], [252, 255]],
    square: [[32, 51]],
    tavern: [[83, 96]],
  }[scene];
  return takes.flatMap(([from, to]) => Array.from({ length: (to - from) * 20 }, (_, i) => from + i / 20));
}
