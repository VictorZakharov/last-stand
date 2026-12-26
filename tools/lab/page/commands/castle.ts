// Cold entry through the actual touch control, including the keep's return to the held ward.
import type { Lab, Report } from '../lab';

export async function castle(lab: Lab, { canary }: { canary: boolean }): Promise<Report> {
  const { toVillage } = await import('../village');
  const { untilInRealTime } = await import('../villageWaits');
  const { showTouchControls } = await import('../touchStick');
  const { villageObject, objectNear } = await import('../../../../src/game/village');
  const { FOLK_THERE } = await import('../../../../src/data/castle');
  const { HOUSES } = await import('../../../../src/data/houses');
  const { G } = await import('../../../../src/state');
  const lines = [innerWidth + 'x' + innerHeight + '@' + devicePixelRatio];
  const problems: string[] = [];
  const { holdHour } = await import('../../../../src/game/clock');
  await toVillage(lab);
  holdHour(11); // All shifts on duty. The studio also exercises supper and both night watches.
  await showTouchControls(lab);

  async function approach(id: string) {
    const obj = villageObject(id);
    if (!obj) throw new Error('Missing castle object ' + id);
    const [x, z] = obj.stand;
    G.player.walkTo = null;
    G.player.place(G.player.pos.clone().set(x, 0, z), 0);
    await lab.step(15);
    const near = objectNear()?.id;
    if (near !== id) problems.push('Expected ' + id + ' in reach, got ' + (near ?? 'nothing'));
  }

  for (const [door, room] of [
    ['castleArch', 'castle'], ['keepDoor', 'castleKeep'], ['castleKeepOut', 'castle'], ['castleOut', null],
  ] as const) {
    await approach(door);
    const use = document.querySelector('#touch-village .tv-use')?.getBoundingClientRect();
    if (!use?.width) throw new Error('No touch Use at ' + door);
    const at = { x: use.left + use.width / 2, y: use.top + use.height / 2 };
    const arrived = () => (G.arena.room ?? null) === room;
    await lab.touchDown(at);
    await lab.step(4);
    await lab.touchUp();
    await lab.step(12);
    if (arrived()) throw new Error('A short tap took the player through ' + door);
    await lab.touchDown(at);
    await lab.step(58);
    await lab.touchUp();
    if (!await untilInRealTime(lab, arrived, 3000)) throw new Error('Could not enter through ' + door);
    lines.push(door + ' to ' + (room ?? 'village'));
    if (!room) break;
    const house = HOUSES[room];
    const speakers = (house.objects?.(house.half) ?? []).filter(o => o.use === 'talk');
    const present = new Set<string>(FOLK_THERE);
    if (canary && door === 'castleArch') present.delete('smith');
    const missing = speakers.filter(o => !present.has(o.id)).map(o => o.id);
    if (!speakers.length || missing.join() !== (canary && door === 'castleArch' ? 'smith' : '')) {
      problems.push(door + ' unexpected missing speakers on arrival: ' + missing.join(', '));
    }
    lines.push('Speakers present ' + (speakers.length - missing.length) + '/' + speakers.length);
    await lab.step(20);
    if (door !== 'castleKeepOut') for (const speaker of speakers) await approach(speaker.id);
  }
  return { text: lines.join('\n'), problems };
}
