import { Node } from '../engine/api/index';
import { gap, trails, type Mark } from '../data/forestTrails';
import { roadTracks } from './roadTracks';
import { roadPatient } from './roadPatient';
import { keepApart } from './rooms';

export function* forestVisit(parent: Node, floor: (x: number, z: number) => number) {
  const group = new Node();
  group.name = 'Forest trails';
  const options = trails.map(({ wolf, traveller }) => {
    const pair = new Node();
    pair.add(roadTracks(wolf.points, floor, 'wolf'), roadTracks(traveller.points, floor, 'traveller'));
    pair.visible = false;
    group.add(pair);
    return pair;
  });
  yield;
  const patient = yield* roadPatient(floor);
  group.add(patient.root);
  group.visible = false;
  group.traverse(n => { n.userData.noBake = true; });
  keepApart(group);
  parent.add(group);
  let station = trails[0].traveller;
  let peaceful = false;
  return {
    get peaceful() { return peaceful; },
    begin(index: number) {
      peaceful = false;
      station = trails[index].traveller;
      const { home: p, side } = station;
      patient.root.position.set(p.x, floor(p.x, p.z), p.z);
      patient.root.rotation.y = -side * Math.PI / 2;
      patient.reset();
      options.forEach((o, i) => { o.visible = i === index; });
      group.visible = true;
    },
    step(dt: number, time: number, hero: Mark, progress: number, quiet: boolean) {
      peaceful = quiet;
      const { home, side } = station;
      const distance = gap(hero, home);
      const across = (hero.z - home.z) * side, ahead = (home.x - hero.x) * side;
      // Give aid keeps priority until the knot is secure. He can turn to
      // someone beside him but cannot twist around to face the broken wheel.
      patient.listen(dt, quiet && progress === 1 && distance < 4 && Math.abs(Math.atan2(across, ahead)) < 1.65);
      if (distance <= 25) patient.step(dt, time, progress, across, ahead);
    },
    end() { peaceful = false; patient.listen(0, false); group.visible = false; },
  };
}
