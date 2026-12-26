import { hints, newHint, problem, readLayout } from '../../../src/furniture/game/furniture';
import type { Layout } from '../../../src/furniture/data/furniture';
import type { Found } from './uiKit';

/** Legal drops with inaccessible actions should warn without turning red. */
function checkApproaches({ problems }: Found): void {
  const cases: [Layout, string][] = [
    [{ chest: { x: .15, z: -2.25, turn: 0, loft: true } }, 'Stash'],
    [{ kettle: { x: 4.27, z: 6, turn: 2 } }, 'copper still'],
    [{ hallCase: { x: -1.64, z: 7.95, turn: 2 } }, 'ledger'],
    [{ war: { x: 0, z: 6.5, turn: 0 }, beacon: { x: -1.46, z: 5.7, turn: 0 } }, 'hourglass'],
    [{ chess: { x: 2.2, z: 10.7, turn: 0 } }, 'chess chairs'],
  ];
  for (const [layout, name] of cases) {
    const reason = problem(layout);
    if (reason) throw new Error(name + ' test could not place furniture: ' + reason);
    const matches = hints(layout).filter(line => line.endsWith(name));
    if (matches.length !== 1) problems.push(name + ' blocked, expected one warning, got ' + matches.length);
  }
  const before = { kettle: { x: 2, z: 10.7, turn: 0 } };
  const after = { kettle: { x: 2.5, z: 10.7, turn: 0 } };
  if (problem(before) || problem(after) || !hints(before).some(line => line.includes('still'))) {
    throw new Error('Expected the still facing the wall');
  }
  if (!newHint(after, before, 'kettle').includes('still')) problems.push('Moving a blocked still hid its warning');
}

function checkFootprints({ problems }: Found): void {
  const page = { beacon: { x: -2.6, z: 8.4, turn: 0 } };
  if (!problem(page)) problems.push('A lamp covered the lost page');
  const delivery = { beacon: { x: -.925, z: 8.78, turn: 0 } };
  if (!problem(delivery).includes('fixtures')) problems.push('A lamp stood inside the delivery cases');
  const chest = { x: 1.6, z: 7, turn: 0 };
  const lamp = { x: 1.6, z: 6, turn: 0 };
  if (problem({ chest, beacon: { ...lamp, z: 5.85 } })) throw new Error('No room beyond the open lid');
  if (problem({ chest, beacon: lamp }) !== 'Furniture overlaps') problems.push('Stash lid opens through a lamp');
}

function checkRecovery({ problems }: Found): void {
  const moved = { x: 2, z: 6, turn: 1 };
  const kept = readLayout({ war: { x: -1.4, z: 0, turn: 0 }, round: moved });
  if (kept?.round?.stored || kept?.round?.x !== moved.x) problems.push('Recovery put away an unrelated round table');
  const legacy: Layout = {};
  const first = readLayout(legacy)?.wordwatch;
  if (!first || first.stored) throw new Error('Expected legacy card table');
  legacy.reading = { ...first };
  const next = readLayout(legacy, 'exact');
  if (!next || problem(next)) problems.push('Cached card table overlaps the new desk position');
}

/** Exercise the same placement rules as Arrange without building a room. */
export function checkLayouts(found: Found): void {
  checkFootprints(found);
  checkApproaches(found);
  checkRecovery(found);
}
