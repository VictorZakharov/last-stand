// lab villagelife --only pets: actual E, menu, kneel and release. No test initializer in the game.
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { animalsNow, holdAnimalsHome } from '../../../src/game/villageAnimals';
import { choose, petBusy } from '../../../src/game/petVisits';
import { familiar, wary } from '../../../src/game/petTrust';
import { cameraStaged } from '../../../src/core/renderer';
import { writeSeen } from '../../../src/loot/slotData';
import { saveKey, saveSlot } from '../../../src/loot/saveSlots';
import { footing } from '../../../src/world/footing';
import { invitation } from '../../../src/world/dogGreeting';
import { householdStudy } from '../../../src/world/neighbourDay';
import { petButton } from '../../../src/ui/petPrompt';
import { mouseBack, touchMode } from './uiTouch';
import { tileOf } from './hallGlow';
import { countedFrame, viewBy } from './villageHallCull';
import { skirtsOf } from './coat';
import type { Lab, Pictured } from './lab';

/** What happens on the first visit and when the pet knows the hero. */
export async function petVisit(lab: Lab, canary: boolean, problems: string[], lines: string[],
  film = false, fetchOnly = false): Promise<Pictured[]> {
  const key = 'last-stand.pet-friends';
  const before = localStorage.getItem(saveKey(key));
  const { at, hour } = householdStudy;
  const p = G.player;
  const pictures: Pictured[] = [];
  const pets = animalsNow().filter(a => a.animal.kind === 'dog' || a.animal.kind === 'cat');
  if (pets.length !== 3) throw Error('Expected a dog and two cats');
  const aim = async () => {
    const cursor = p.pos.clone().add(new Vec3(-4, 0, -2.2));
    await lab.step(22, () => ({ aim: cursor }));
    if (!G.scene.getObjectByName('Fetch aim')) throw Error('No valid initial fetch lane');
    return cursor;
  };
  const capture = (label: string) => {
    const name = label + '-' + pictures.length;
    pictures.push({ label: name, tiles: [tileOf(name, countedFrame(lab).canvas, 0.85)], notes: [] });
  };
  const invitationFilm = async (label: string) => {
    lab.drawing = true;
    for (let i = 0; i < 38; i++) {
      if (i === 7) await lab.press('KeyE');
      await lab.step(2);
      capture(label);
    }
    lab.drawing = false;
  };
  const motion = async (label: string, atBite?: () => void) => {
    lab.drawing = true;
    let checked = false;
    if (label === 'dogFetch') {
      const turn = p.pos.clone().add(new Vec3(2.8, 0, 0.6));
      for (let i = 0; i < 150; i++) {
        if (i === 75) turn.copy(p.pos).add(new Vec3(-4, 0, -2.2));
        await lab.step(2, () => ({ aim: turn }));
        capture(label);
      }
    }
    const cursor = label === 'dogFetch' ? await aim() : null;
    const frames = label === 'dogFetch' ? 380 : 132;
    let sawBall = false;
    for (let frame = 0; frame < frames && petBusy(); frame++) {
      await lab.step(2, () => cursor ? { aim: cursor, m0: frame < 36, keys: frame < 18 ? ['a'] : [] } : {});
      if (label === 'dogFetch' && G.scene.getObjectByName('Fetch ball')) sawBall = true;
      if (atBite && frame === 47) {
        atBite();
        checked = true;
      }
      capture(label);
    }
    for (let i = 0; i < 25; i++) {
      await lab.step(2);
      capture(label);
    }
    if (atBite && !checked) problems.push(label + ' ended before the bite');
    if (label === 'dogFetch' && (!sawBall || petBusy())) problems.push('Fetch film missed the throw or return');
    lab.drawing = false;
  };
  const picture = async (name: string): Promise<void> => {
    if (film) {
      await lab.step(3);
      return;
    }
    lab.drawing = true;
    await lab.step(3);
    pictures.push(await lab.screen(name, []));
    lab.drawing = false;
  };
  try {
    if (!film) {
      householdStudy.at = 19;
      householdStudy.hour = 12;
      const clock = window.__labClock;
      const start = clock.realNow();
      while (invitation.who !== 'nessa') {
        if (clock.realNow() - start > 22000) throw new Error('Nessa never reached the lane');
        await clock.realFrame();
        await lab.step(2);
      }
      householdStudy.at = 45;
      await lab.step(2);
    }
    writeSeen(key, saveSlot(), '[]');
    for (const a of pets.slice(0, 2)) {
      const kind = a.animal.kind;
      if (kind === 'dog') await viewBy(lab, 'first');
      else await viewBy(lab, 'third');
      const checkBite = () => {
        const treat = G.scene.getObjectByName('Pet treat');
        const head = a.beast.root.getObjectByName('head')!;
        const nose = head.localToWorld(kind === 'cat' ? new Vec3(0, -0.01, 0.08) : new Vec3(0, 0, 0.14));
        const distance = treat?.getWorldPosition(new Vec3()).distanceTo(nose) ?? Infinity;
        const detail = kind + ' treat to muzzle ' + distance.toFixed(3) + ' m';
        lines.push(detail);
        if (!cameraStaged() || !a.pose.bite || distance > 0.105) problems.push('Missed bite, ' + detail);
        const hand = p.model.hands!.R.vis;
        hand.updateWorldMatrix(true, false);
        const up = new Vec3(0, 0, -1).transformDirection(hand.matrixWorld).y;
        const fingers = new Vec3(0, -1, 0).transformDirection(hand.matrixWorld);
        const forearm = new Vec3(0, -1, 0).transformDirection(p.model.joints!.elbowR.matrixWorld);
        const bend = Math.acos(Math.min(1, fingers.dot(forearm))) * 180 / Math.PI;
        lines.push(kind + ' palm up ' + up.toFixed(2) + ', wrist bend ' + bend.toFixed(1) + ' degrees');
        if (up < 0.8) problems.push('Treat rolled off the palm');
        for (const { geometry, cols } of skirtsOf(p.model.root)) {
          if (geometry.name !== 'skirt') continue;
          const pos = geometry.attributes.position;
          const back = Math.floor(cols / 2);
          const fall = pos.getY(back) - pos.getY(pos.count - cols + back);
          lines.push(kind + ' back hem below waist ' + fall.toFixed(3) + ' m');
          if (fall < 0.06) problems.push('Back of coat lifted to waist');
        }
      };
      lab.drawing = false;
      holdAnimalsHome(true);
      holdAnimalsHome(false);
      Object.assign(a, { until: G.time + 12, met: false, asks: 0, does: 'look' });
      const x = a.x, z = a.z + 1.55;
      p.place(new Vec3(x, footing(x, z), z), Math.PI);
      await lab.step(170);
      lines.push(kind + ' before visit ' + a.bout + ' wary ' + wary(p, a.animal) + ' at ' + [a.x, a.z]);
      if (a.bout !== 'day' || familiar(p, a.animal)) problems.push(kind + ' greets a stranger');
      await picture(kind + ' invitation');
      if (film && !fetchOnly) await invitationFilm(kind + 'Pet');
      else {
        await lab.press('KeyE');
        await lab.step(34);
      }
      if (!cameraStaged()) problems.push('Menu never framed ' + kind);
      await picture(kind + ' menu');
      if (!petBusy()) {
        problems.push(kind + ' did not offer a visit');
        continue;
      }
      if (film && fetchOnly) {
        if (kind !== 'dog') throw Error('Expected the dog before the cats');
        await lab.press('Digit2');
        const beforeWalk = p.pos.clone();
        await motion('dogFetch');
        const walked = p.pos.distanceTo(beforeWalk);
        lines.push('Walk with ball ' + walked.toFixed(2) + ' m');
        if (walked < 0.08 || walked > 0.85) problems.push('Missing slow walk with ball');
        break;
      }
      await lab.press('Digit1');
      for (let i = 0; i < 330 && petBusy() && !p.scenePose?.stroke; i++) await lab.step(1);
      if (film) {
        await motion(kind + 'Pet');
        await lab.step(55);
        await invitationFilm(kind + 'Treat');
        await lab.press(kind === 'dog' ? 'Digit3' : 'Digit2');
        for (let i = 0; i < 300 && petBusy() && !p.scenePose?.stroke; i++) await lab.step(1);
        await motion(kind + 'Treat', checkBite);
        await lab.step(55);
        if (kind === 'dog') {
          await lab.press('KeyE');
          await lab.step(4);
          await lab.press('Digit2');
          await motion('dogFetch');
          await lab.step(55);
        }
        continue;
      }
      if (kind === 'dog') {
        const head = a.beast.root.getObjectByName('head')!;
        const palm = () => head.worldToLocal(p.model.joints!.handR.localToWorld(new Vec3(0, -0.09, 0)));
        await lab.step(60);
        const crown = palm(), lifted = head.rotation.x;
        await lab.step(36);
        const back = canary ? crown : palm();
        lines.push('Dog palm relative to head, crown to nape ' + [crown, back]
          .map(point => point.toArray().map(n => n.toFixed(3)).join(', ')).join(' to '));
        if (!(lifted < head.rotation.x - 0.05 && crown.z - back.z > 0.045)) problems.push('Dog or hand stayed still');
        if ([crown, back].some(point => Math.abs(point.x) > 0.045 || point.y < 0.048 || point.y > 0.12)) {
          problems.push('Palm missed the dog');
        }
        await lab.step(6);
      } else await lab.step(102);
      const pose = p.scenePose;
      lines.push(kind + ' at ' + a.x.toFixed(2) + ', ' + a.z.toFixed(2) + ' facing ' + a.facing.toFixed(2)
        + ' pose ' + pose?.from + ' bond ' + familiar(p, a.animal));
      if (!cameraStaged() || !pose || !familiar(p, a.animal)) problems.push(kind + ' did not settle into petting');
      await picture(kind + ' stroke');
      const palm = p.model.joints?.handR.localToWorld(new Vec3(0, -0.09, 0));
      if (palm) lines.push(kind + ' palm ' + [palm.x - a.x, palm.y - footing(a.x, a.z), palm.z - a.z]
        .map(v => v.toFixed(3)).join(', '));
      await lab.step(24);
      await picture(kind + ' back');
      // Nessa calls on the lane just as the hero releases the sheepdog.
      // Without player priority the second invitation disappears.
      if (kind === 'dog') householdStudy.at = 19;
      if (petBusy()) await lab.press('Escape');
      await lab.step(3);
      if (a.pose.stroke || petBusy() || cameraStaged() || p.inScene || p.seized
        || p.scenePose) problems.push('Visit did not release ' + kind + [petBusy(), cameraStaged(), p.inScene,
          p.seized, !!p.scenePose]);
      // Reopen from the player's invitation, after the return camera and the visit cooldown.
      // A pet that moves away or fails to offer a second visit must still fail this check.
      const state = () => kind + ' ' + a.bout + ' at ' + [a.x, a.z].map(n => n.toFixed(2))
        + ', speed ' + a.speed.toFixed(2) + ', camera ' + cameraStaged() + ', busy ' + petBusy()
        + ', wary ' + wary(p, a.animal) + ', hero ' + [p.pos.x, p.pos.z].map(n => n.toFixed(2));
      let frames = 0;
      while (!petButton('meet') && frames < 120) {
        await lab.step(3);
        frames += 3;
      }
      if (!petButton('meet')) throw new Error('No second invitation within two seconds for ' + state());
      if (kind === 'dog') {
        if (invitation.who !== 'nessa' || invitation.time > -2.5) {
          problems.push('Missing competing invitation from Nessa, got ' + invitation.who + ' at ' + invitation.time);
        }
        householdStudy.at = 45;
      }
      lines.push(kind + ' offered a second visit after ' + frames + ' frames');
      await lab.press('KeyE');
      await lab.step(4);
      if (!petBusy()) throw new Error('Second invitation did not open for ' + state());
      await touchMode(lab);
      await lab.step(32);
      await picture(kind + ' touch');
      const button = petButton('treat');
      if (!button || button.h < 43 || button.x < 0 || button.x + button.w > innerWidth
        || button.y + button.h > innerHeight)
        throw new Error('Treat button out of reach ' + JSON.stringify(button) + ' for ' + state());
      await lab.tap({ x: button.x + button.w / 2, y: button.y + button.h / 2 });
      await lab.step(3);
      await mouseBack(lab);
      for (let i = 0; i < 300 && petBusy() && !p.scenePose?.stroke; i++) await lab.step(1);
      await lab.step(96);
      checkBite();
      await picture(kind + ' treat');
      await lab.step(44);
      if (G.scene.getObjectByName('Pet treat')) problems.push('treat still visible after bite');
      await lab.step(145);
      if (petBusy() || a.pose.bite || p.inScene) problems.push(kind + ' visit did not finish');
      if (kind === 'dog') {
        await lab.step(105);
        await lab.press('KeyE');
        await lab.step(3);
        if (!petBusy()) problems.push('The dog left before the second visit');
        await lab.press('Digit2');
        const turn = p.pos.clone().add(new Vec3(2.8, 0, 0.6));
        await lab.step(150, () => ({ aim: turn }));
        const start = new Vec3(a.x, 0, a.z);
        lines.push('First aim ' + p.facing.toFixed(2) + ' dog ' + [a.x, a.z].map(n => n.toFixed(2)) + ' to ' + a.way);
        const cursor = await aim();
        await lab.step(128, () => ({ aim: cursor }));
        const circled = start.distanceTo(new Vec3(a.x, 0, a.z));
        lines.push('Second aim ' + p.facing.toFixed(2) + ' dog ' + [a.x, a.z].map(n => n.toFixed(2)) + ' to ' + a.way);
        const heading = Math.atan2(cursor.x - p.pos.x, cursor.z - p.pos.z);
        const toDog = Math.atan2(a.x - p.pos.x, a.z - p.pos.z);
        if (Math.cos(heading - 1.04 - toDog) < 0.3) problems.push('Dog missed the ball side');
        lines.push('Followed a change of aim by ' + circled.toFixed(2) + ' m');
        if (circled < 0.35) problems.push('Stayed behind when the ball turned');
        const short = G.scene.getObjectByName('Fetch aim')!.position.distanceTo(p.pos);
        lab.drawing = true;
        await lab.step(70, () => ({ aim: cursor, m0: true }));
        const far = G.scene.getObjectByName('Fetch aim')?.position.distanceTo(p.pos) ?? 0;
        lines.push('Fetch charge ' + short.toFixed(2) + ' to ' + far.toFixed(2) + ' m');
        if (far < short + 0.3) problems.push('Charge did not extend throw');
        pictures.push(await lab.screen('fetch aim', []));
        lab.drawing = false;
        await lab.step(22, () => ({ aim: cursor }));
        await picture('fetch');
        if (!G.scene.getObjectByName('Fetch ball')) problems.push('No fetch ball');
        let brought = false, carried = 0, worst = 0;
        const skull = a.beast.root.getObjectByName('head')!;
        let lastFacing = p.facing;
        for (let frame = 0; frame < 680 && petBusy(); frame++) {
          await lab.step(1);
          lastFacing = p.facing;
          const toy = G.scene.getObjectByName('Fetch ball');
          if (toy && frame > 75 && a.speed > 0.5 && toy.position.y > footing(a.x, a.z) + 0.32
              && toy.position.distanceTo(skull.getWorldPosition(new Vec3())) < 0.32) {
            worst = Math.max(worst, toy.position.distanceTo(skull.localToWorld(new Vec3(0, -0.059, 0.15))));
            if (++carried === 5) await picture('fetch return');
          }
          if (toy && frame > 60 && toy.position.y > footing(a.x, a.z) + 0.38 && toy.position.distanceTo(p.pos) < 2) {
            brought = true;
          }
        }
        lines.push('Fetch carried ' + carried + ' frames, jaw drift ' + worst.toFixed(3));
        if (carried < 8 || worst > 0.035) problems.push('Fetch lost the jaw during return');
        if (!brought) problems.push('The dog never brought the ball back');
        if (petBusy() || G.scene.getObjectByName('Fetch ball')) problems.push('Fetch did not finish');
        const returned = p.pos.clone();
        let drift = 0;
        for (let i = 0; i < 36; i++) {
          await lab.step(1);
          if (Math.cos(lastFacing - p.facing) < 0.99) throw Error('Hero spun on release');
          drift = Math.max(drift, returned.distanceTo(p.pos));
        }
        lines.push('After the return, hero moved ' + drift.toFixed(3) + ' m');
        if (drift > 0.025 || p.walkTo || p.sceneStep || p.inScene) problems.push('Hero ran after the drop');
        choose('leave');
      }
      holdAnimalsHome(true);
      holdAnimalsHome(false);
      Object.assign(a, { met: false, until: G.time + 10, asks: 0 });
      p.place(new Vec3(x, footing(x, z), z), Math.PI);
      if (kind === 'dog') {
        let greeted = false;
        let gap = Infinity;
        for (let frame = 0; frame < 205; frame++) {
          await lab.step(1);
          if (String(a.bout) === 'come') greeted = true;
          gap = Math.min(gap, Math.hypot(p.pos.x - a.x, p.pos.z - a.z));
        }
        if (!greeted) problems.push('No greeting for a friend');
        lines.push('Closest greeting ' + gap.toFixed(2) + ' m from the hero');
        if (gap < 0.91 || gap > 1.28) problems.push('Dog greeting stopped at ' + gap);
      } else {
        await lab.step(20);
        let follows = false;
        for (let i = 1; i <= 42; i++) {
          p.place(new Vec3(x, footing(x, z), z + i * 0.046), 0);
          await lab.step(1);
          if (String(a.bout) === 'follow') follows = true;
        }
        lines.push('Familiar cat followed outside ' + follows + ' (' + a.bout + ', ' + p.pos.z.toFixed(2) + ')');
        if (!follows) problems.push('Cat did not follow');
        // A single jump back along the follow path counts as charging the cat. Return at a slow walk.
        for (let i = 167; i >= 0; i--) {
          p.place(new Vec3(x, footing(x, z), z + i * 0.0115), Math.PI);
          await lab.step(1);
        }
      }
      holdAnimalsHome(true);
      holdAnimalsHome(false);
      Object.assign(a, { met: false, until: G.time + 10, asks: 0 });
      p.place(new Vec3(x, footing(x, z), z), Math.PI);
      await lab.step(30);
      if (wary(p, a.animal)) problems.push(kind + ' was already afraid before the run');
      const start = G.time;
      if (!canary) {
        for (let i = 1; i <= 15; i++) {
          p.place(new Vec3(x, footing(x, z), z - i * 0.078), Math.PI);
          await lab.step(1);
        }
      }
      if (!wary(p, a.animal)) problems.push('Fear missing ' + kind);
      const now = G.time;
      G.time = start + 119;
      if (!canary && !wary(p, a.animal)) problems.push('Fear wore off early');
      G.time = start + 121;
      if (wary(p, a.animal)) problems.push('Fear lasted too long');
      G.time = now;
      if (!familiar(p, a.animal)) problems.push('Lost friendship ' + kind);
      lines.push(kind + ' fear at 119 s and recovery by 121 s checked');
    }
    if (familiar(p, pets[2].animal)) problems.push('The other cat inherited a friendship');
    return pictures;
  } finally {
    householdStudy.at = at;
    householdStudy.hour = hour;
    choose('leave');
    lab.drawing = true;
    writeSeen(key, saveSlot(), before);
  }
}
