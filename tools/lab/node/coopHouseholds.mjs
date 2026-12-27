// Real game pages on the delayed lab link. Never set the guest's clock or pose.
export async function neighboursTogether(pair, call, lines, canary, visits) {
  const [host, guest] = pair.pages;
  let hour = 12;
  const see = (page, options = {}) => call(page, 'coopHousehold', { hour, ...options });
  await Promise.all(pair.pages.map(page => see(page)));
  await pair.run(90);
  const problems = [];
  const separation = (p, q) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
  const same = (a, b) => a.shown.length === b.shown.length && a.shown.every((r, i) => {
    const s = b.shown[i];
    return r.id === s.id && r.action === s.action && r.prop === s.prop;
  });
  let caught = false;
  for (const [enter, seek, who, task, clock = 12] of [
    // Start with the short pointing gesture on a real join. Leave the
    // longer printing sequence for the in-room clock recovery below.
    ['dyehouse', 314, 'mara', 'point'], ['dyehouse', 265, 'mara', 'printCloth'],
    ['orchard', 267, 'lark', 'sit'], ['orchard', 198, 'orrin', 'press'],
    ['orchard', 27, 'lark', 'press'],
    // Join as Nessa gets up. Allow time for the shared beat to catch
    // up after the in-room jump to Bram's bedtime on the opposite bed.
    ['pottery', 215.8, 'nessa', 'wake', 6.04], ['pottery', 414, 'bram', 'settle', 23.29],
    ['pottery', 186, 'nessa', 'turnClay'], ['apiary', 192, 'fenn', 'sew'],
    // First jump the clock while both pages are still in Honeycomb. Then
    // follow across actual thresholds to check a late join during each chore.
    ['apiary', 278, 'fenn', 'rollWax'], ['apiary', 287, 'fenn', 'water'],
    ['dyehouse', 1135, 'pip', 'trim'], ['apiary', 289.1, 'fenn', 'water'],
    ['square', 27.1, 'fenn', 'waiting behind mara'], ['square', 38.15, 'fenn', 'fill'],
    ['tavern', 91, 'fenn', 'drink'], ['orchard', 105, 'lark', 'sleep', 2],
  ]) {
    if (visits && !visits.includes(enter)) continue;
    // The square is a camera label. The network calls the outdoor place
    // "village", including when we seek a second time at the same tap.
    const place = enter === 'square' ? 'village' : enter;
    const alreadyInside = place === (await see(guest)).place;
    hour = clock;
    await see(host, { enter });
    await pair.resync();
    await pair.run(24);
    await see(host, { seek });
    await pair.run(12);
    await see(guest, { enter });
    await pair.resync();
    let first = false, samples = 0, drift = 0, distance = 0;
    // In place, the artificial seek skips beats. Allow placeLife's 4 s
    // lost-beat window before requiring five matches. A join gets a snapshot.
    for (let i = 0; i < (alreadyInside ? 36 : 22); i++) {
      await pair.run(9);
      const [a, b] = await Promise.all([see(host), see(guest)]);
      const ready = a.lead && a.lead === b.lead && a.known && b.known && a.place === place && b.place === place
        && (task !== 'wake' && task !== 'settle' || a.shown.length === 2 && a.shown.some(r => r.action === 'sleep'))
        && a.shown.some(r => r.id === 'resident ' + who && r.action === task) && same(a, b);
      if (!first && (!ready || Math.abs(a.time - b.time) > 0.35)) continue;
      first = true;
      if (!ready) {
        problems.push(enter + ' diverged: ' + JSON.stringify([a, b]));
        break;
      }
      samples++;
      drift = Math.max(drift, Math.abs(a.time - b.time));
      for (const [j, p] of a.shown.entries()) {
        const q = b.shown[j];
        distance = Math.max(distance, separation(p, q));
      }
      if (canary && !caught) caught = !same(a, await see(guest, { hide: true }));
      if (samples === 5) {
        lines.push(enter + ': ' + a.shown.map(r => r.id + ' ' + r.action + ' ' + r.prop).join(', '));
        break;
      }
    }
    lines.push(enter + ' ' + samples + ' paired samples, worst skew ' + drift.toFixed(3) + 's, separation ' + distance.toFixed(3) + 'm');
    if (samples < 5 || drift > 0.35 || distance > 0.46) {
      problems.push(enter + ': ' + JSON.stringify(await Promise.all([see(host), see(guest)])));
    }
  }
  if (!visits || visits.includes('gardener')) {
    await farmVisits();
  }
  if (canary && !caught) problems.push('missed a hidden resident');
  if (caught) lines.push('caught a resident missing on the guest');
  return problems;

  // The farmhouse keeps real hours, independently of the four families' short rounds.
  async function farmVisits() {
    // Follow the same door with the guest, then watch Hob leave before Linnet.
    for (const page of pair.pages) {
      await see(page, { enter: 'gardener' });
      await pair.resync();
      await pair.run(24);
    }
    for (const [at, expected] of [[2, ['marketGardener', 'stockman']], [5.25, ['marketGardener']], [6, []]]) {
      hour = at;
      await Promise.all(pair.pages.map(page => see(page)));
      await pair.run(12);
      const [a, b] = await Promise.all(pair.pages.map(page => see(page)));
      if (canary && !caught && at === 2) caught = !same(a, await see(guest, { hide: true }));
      const rightBeds = a.shown.length === expected.length && expected.every(id =>
        a.shown.some(r => r.id === 'resident ' + id && r.action === 'sleep'));
      if (a.place !== 'gardener' || b.place !== a.place || !rightBeds || !same(a, b) ||
          a.shown.some((p, i) => separation(p, b.shown[i]) > 0.03)) {
        problems.push('farmhouse ' + hour + 'h: ' + JSON.stringify([a, b]));
      }
      lines.push('gardener ' + hour + 'h paired beds: ' + a.shown.map(r => r.id).join(', '));
    }
    // Hold the same wall-clock appointment, never the guest's route or pose.
    // These tests deliberately inspect actual farm rigs, including the box inside the inn.
    for (const [enter, at, id, task] of [
      ['square', 5 + 13 / 3600, 'stockman', 'walk'],
      ['square', 5.75 + 12 / 3600, 'marketGardener', 'walk'],
      ['tavern', 11.5 + 106 / 3600, 'marketGardener', 'carry'],
      ['tavern', 20.25, 'stockman', 'story'],
    ]) {
      hour = at;
      for (const page of pair.pages) {
        await see(page, { enter });
        await pair.resync();
      }
      await pair.run(40);
      const [a, b] = await Promise.all(pair.pages.map(page => see(page)));
      const who = 'worker ' + id;
      const p = a.shown.find(r => r.id === who), q = b.shown.find(r => r.id === who);
      if (!p || !q || p.action !== task || q.action !== task || p.prop !== q.prop ||
          separation(p, q) > 0.05) problems.push(enter + ' farm mismatch ' + JSON.stringify([a,b]));
      lines.push(enter + ' paired ' + who + ' ' + p?.action + ' / ' + q?.action);
    }
  }
}
