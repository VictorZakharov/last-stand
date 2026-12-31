// The village's combat rule exercised with real skill input, including where the Homestead shares yard coordinates.
import type { Lab } from './lab';
import type { LightsChecked } from './villageLights';
import { untilInRealTime } from './villageWaits';
import { Vec3 } from './sceneApi.ts';
import { inYard, yardToWorld } from '../../../src/data/village';
import { on } from '../../../src/events';
import { enterRoom, leaveRoom, roomHere } from '../../../src/game/rooms';
import { armedEverywhere } from '../../../src/game/village';
import { SKILL_KEYS } from '../../../src/loot/loadout';
import { G } from '../../../src/state';
import { anchoredLabels } from '../../../src/ui/floaters';
import { openPanels } from '../../../src/ui/menus';
import { setVillageMap, villageMapOpen } from '../../../src/ui/villageMap';

/** East side of the Homestead's records room, whose floor shares the yard's outdoor coordinates. */
const RECORDS_OVERLAP = new Vec3(3.4, 0, 9.8);
const SQUARE = new Vec3(0, 0, 4.5);
const [yardX, yardZ] = yardToWorld(0, -5);
const YARD = new Vec3(yardX, 0, yardZ);
const [aimX, aimZ] = yardToWorld(0, 5);
const YARD_AIM = new Vec3(aimX, 0, aimZ);
const SETTLE = 45;
const FINISH = 105;

/** Test the training yard boundary with real skill inputs. */
export async function castingOutsideYard(lab: Lab, canary: boolean): Promise<LightsChecked> {
  const hero = G.player;
  const castKey = hero.cls.id === 'ranger' ? '3' : hero.cls.id === 'mage' ? '2' : 'q';
  const channelKey = SKILL_KEYS.find((key) => hero.skillAt(key)?.impl.channel);
  const cast = hero.skillAt(castKey);
  const channel = channelKey && hero.skillAt(channelKey);
  if (!cast || !channelKey || !channel) throw new Error('lab: the hero has no cast or channel on the expected keys');
  const impl = cast.def.impl;
  const lines: string[] = [];
  const problems: string[] = [];
  const casts: string[] = [];
  const off = on('skillUsed', (id) => casts.push(id));
  const pressCast = () => ({ keys: [castKey], aim: YARD_AIM });
  const pressChannel = () => ({ keys: [channelKey], aim: YARD_AIM });
  const place = (at: Vec3): void => {
    hero.walkTo = null;
    hero.place(at, 0);
  };

  async function trySkills(where: string): Promise<boolean> {
    casts.length = 0;
    hero.cooldowns.clear();
    await lab.step(1, pressCast);
    await lab.step(FINISH);
    await lab.until(() => !hero.casting, FINISH, 'the cast never ended before the channel input');
    await lab.step(3, pressChannel);
    const channelUp = !!hero.channel;
    await lab.step(1);
    lines.push(where + ': ' + (casts.join(', ') || 'no skill starts') + ', channel ' + (channelUp ? 'up' : 'down'));
    return casts.length > 0 || channelUp;
  }

  try {
    leaveRoom();
    openPanels(null);
    place(YARD);
    await lab.step(2);
    await trySkills('outdoor yard');
    if (!casts.includes(impl) || !casts.includes(channel.def.impl) || hero.cooldownLeft(impl) <= 0) {
      throw new Error(
        'lab: the positive control did not cast and channel in the yard (' +
          lines.at(-1) +
          ', cooldown ' +
          hero.cooldownLeft(impl).toFixed(2) +
          ')'
      );
    }
    hero.cooldowns.clear();
    await lab.step(1, pressCast);
    if (hero.casting?.skill !== cast || hero.casting.fired)
      throw new Error('lab: no pending cast to take across the yard boundary');
    place(SQUARE);
    await lab.step(FINISH);
    const escaped = hero.cooldownLeft(impl) > 0;
    lines.push('pending cast at yard exit: ' + (escaped ? 'fired' : 'cancelled'));
    if (escaped) problems.push('a cast started in the yard fired after leaving it');

    armedEverywhere(canary);
    const squareCast = await trySkills('village square');
    armedEverywhere(false);
    if (squareCast) problems.push('skills started on the village square');
    await lab.step(1, () => ({ keys: ['m'] }));
    if (!villageMapOpen()) throw new Error('lab: the village map did not open');
    if (await trySkills('village map over the square')) problems.push('skills started on the square with the map open');
    setVillageMap(false);

    enterRoom('records');
    if (!(await untilInRealTime(lab, () => roomHere() === 'records', 300)))
      throw new Error('lab: the Hall of Records did not open');
    place(RECORDS_OVERLAP);
    await lab.step(SETTLE);
    if (roomHere() !== 'records' || !inYard(hero.pos.x, hero.pos.z)) {
      throw new Error('lab: the records room fixture did not reach the overlap with the outdoor yard');
    }
    const practice = document.querySelector('#hud')?.classList.contains('practice');
    const labels = new Set(G.enemies.flatMap((enemy) => enemy.meter ? [enemy.meter.readout] : []));
    if (!labels.size) throw new Error('lab: no training dummy meters to check');
    const showing = anchoredLabels().filter(({ label, at }) => at && label.alpha > 0 && labels.has(label)).length;
    lines.push('Hall of Records: practice HUD ' + (practice ? 'shown' : 'hidden') + ', ' + showing + ' dummy labels');
    if (practice || showing) problems.push('practice HUD or dummy labels appeared in the Hall of Records');
    if (await trySkills('Hall of Records')) problems.push('skills started in the Hall of Records');
    openPanels('inventory');
    if (await trySkills('Hall of Records with bag open'))
      problems.push('skills started in the Hall of Records with the bag open');
    openPanels(null);
    enterRoom('home');
    await lab.until(() => roomHere() === 'home', 60, 'the Homestead living room did not open');
    if (await trySkills('Homestead living room')) problems.push('skills started in the Homestead living room');
    leaveRoom();
    place(YARD);
    await lab.step(2);
    await trySkills('outdoor yard on return');
    if (!casts.includes(impl) || !casts.includes(channel.def.impl))
      problems.push('skills did not return on re-entering the yard');
    return { lines, problems: canary ? [] : problems, caught: canary ? squareCast : null, moments: [] };
  } finally {
    off();
    hero.standDown();
    setVillageMap(false);
    openPanels(null);
    leaveRoom();
    armedEverywhere(false);
  }
}
