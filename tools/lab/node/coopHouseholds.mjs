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
  if (!visits || visits.includes('square')) {
    // Let only the leader send the dog up the lane. The other page has
    // to infer the same greeting from the shared route and household clock.
    for (const page of pair.pages) {
      await see(page, { enter: 'square' });
      await pair.resync();
    }
    await see(host, { seek: 14, dog: true });
    // The dog is free to finish turning before sitting. Check five
    // consecutive samples once his head reaches both players' hands.
    await pair.run(820);
    let matches = 0, worst = 0, skew = 0, unpaired = 0;
    for (let i = 0; i < 23 && matches < 5; i++) {
      await pair.run(10);
      const [a, b] = await Promise.all(pair.pages.map(p => see(p, { dog: true })));
      const pat = p => p.shown.find(r => r.id === 'resident nessa' && r.action === 'scratch');
      const dog = p => p.shown.find(r => r.id === 'sheepdog' && r.action === 'stroke');
      const left = !!pat(a) && !!dog(a), right = !!pat(b) && !!dog(b);
      if (left !== right) unpaired++;
      if (!matches && !left && !right && a.time < 30.65) continue;
      if (!matches && left !== right && unpaired <= 2) continue;
      if (!left || !right) {
        problems.push('sheepdog contact missing ' + JSON.stringify([a, b]));
        break;
      }
      worst = Math.max(worst, separation(pat(a), pat(b)), separation(dog(a), dog(b)));
      skew = Math.max(skew, Math.abs(a.time - b.time));
      matches++;
    }
    const result = 'Sheepdog and Nessa ' + matches + ' paired strokes, separation ' + worst.toFixed(3) +
      'm, worst skew ' + skew.toFixed(3) + 's';
    if (matches < 5 || worst > 0.08 || skew > 0.35) problems.push(result);
    lines.push(result);
    // Keep following this round. Rewinding through the dog visit left
    // one player stroking a dog that had already been released on the other.
    // Allow the delayed page to render the same instant as the lead.
    for (const [at, task] of [[44.6, 'waiting behind mara'], [51.7, 'fill']]) {
      const now = (await see(host)).time;
      await pair.run(Math.max(0, Math.floor((at - now) * 60)));
      const samples = [];
      for (let j = 0; j < 9; j++) {
        await pair.run(5);
        samples.push(await Promise.all(pair.pages.map(p => see(p))));
      }
      let skew = 0, separationAtBeat = 0;
      for (const [a, live] of samples.slice(0, 5)) {
        const nearest = samples.map(s => s[1]).reduce((best, s) =>
          Math.abs(s.time - a.time) < Math.abs(best.time - a.time) ? s : best);
        const present = s => s.place === 'village' && s.known &&
          s.shown.some(r => r.id === 'resident fenn' && r.action === task);
        if (!a.lead || a.lead !== live.lead || !present(a) || !present(live) || !same(a, nearest)) {
          problems.push('square ' + task + ' diverged ' + JSON.stringify([a, nearest]));
          break;
        }
        skew = Math.max(skew, Math.abs(a.time - live.time));
        for (const [i, r] of a.shown.entries()) {
          separationAtBeat = Math.max(separationAtBeat, separation(r, nearest.shown[i]));
        }
      }
      if (canary && !caught) caught = !same(await see(guest), await see(guest, { hide: true }));
      const summary = 'Square ' + task + ', five pairs with live skew ' + skew.toFixed(3)
        + 's and separation at the same beat ' + separationAtBeat.toFixed(3) + 'm';
      if (skew > 0.35 || separationAtBeat > 0.16) problems.push(summary);
      lines.push(summary);
    }
    // Only the host presses the buttons. The other page must draw the treat in
    // the visitor's hand while its own copy of the dog reaches for it.
    await see(host, { pet: 'approach' });
    await pair.run(110);
    await see(host, { pet: 'meet' });
    await pair.run(12);
    await see(host, { pet: 'treat' });
    let observed = 0, apart = Infinity;
    for (let i = 0; i < 42; i++) {
      await pair.run(8);
      const views = await Promise.all(pair.pages.map(p => see(p, { pet: 'see' })));
      const [a, b] = views.map(v => v.shown.find(r => r.id === 'pet treat'));
      if (a && b) {
        observed++;
        apart = Math.min(apart, separation(a, b));
      }
    }
    await see(host, { pet: 'leave' });
    await pair.run(35);
    const ended = await Promise.all(pair.pages.map(p => see(p, { pet: 'see' })));
    const note = 'Shared dog treat in ' + observed + ' paired frames, closest ' + apart.toFixed(3) + 'm';
    if (observed < 3 || apart > 0.2 || ended.some(v => v.shown.some(r => r.id === 'pet treat'))) problems.push(note);
    lines.push(note);

    await see(host, { pet: 'approach' });
    await pair.run(105);
    await see(host, { pet: 'meet' });
    await pair.run(12);
    await see(host, { pet: 'fetch' });
    await pair.run(20);
    await see(host, { pet: 'charge' });
    await pair.run(76);
    await see(host, { pet: 'release' });
    let shared = 0, returning = 0, last = false;
    const samples = [];
    for (let i = 0; i < 62; i++) {
      await pair.run(9);
      const views = await Promise.all(pair.pages.map(p => see(p, { pet: 'see' })));
      const [a, b] = views.map(v => v.shown.find(r => r.id === 'fetch'));
      last = !!(a || b);
      if (a && b && separation(a, b) < 0.55) shared++;
      samples.push({ a, b, hostTime: views[0].time, guestTime: views[1].time });
    }
    // A 300 ms round trip can put the running dog more than half a metre
    // ahead on the leader. Compare the jaw positions at the same village time.
    for (const { a, hostTime } of samples) {
      if (a?.action !== 'carried') continue;
      const skew = sample => Math.abs(sample.guestTime - hostTime);
      const near = samples.reduce((p, q) => skew(q) < skew(p) ? q : p);
      if (near.b?.action === 'carried' && skew(near) < 0.1 && separation(a, near.b) < 0.4) returning++;
    }
    const fetch = 'Fetch matched ' + shared + ' samples, both jaws carrying ' + returning + ', left behind ' + last;
    if (shared < 15 || returning < 2 || last) {
      const held = samples.filter(s => s.a?.action === 'carried' || s.b?.action === 'carried');
      problems.push(fetch + ' ' + JSON.stringify(held));
    }
    lines.push(fetch);
  }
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
    ['tavern', 91, 'fenn', 'drink'], ['orchard', 105, 'lark', 'sleep', 2],
  ]) {
    if (visits && !visits.includes(enter)) continue;
    const place = enter;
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
    lines.push(enter + ' ' + samples + ' paired samples, worst skew ' + drift.toFixed(3) + 's, separation '
      + distance.toFixed(3) + 'm');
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
    // Sample the seated phase in each direction for both workers.
    for (const [id, rise, earlier] of [['stockman', 5, 0], ['marketGardener', 5.75, 5.5]]) {
      for (const [task, at] of [['wake', rise - 9 / 3600], ['settle', 20.75 + (85 - earlier) / 3600]]) {
        hour = at;
        await Promise.all(pair.pages.map(page => see(page)));
        await pair.run(8);
        const [a, b] = await Promise.all(pair.pages.map(page => see(page)));
        const p = a.shown.find(r => r.id === 'resident ' + id);
        const q = b.shown.find(r => r.id === 'resident ' + id);
        if (!p || !q || !same(a, b) || p.action !== task || p.y < 1.07 || p.y > 1.68 || separation(p, q) > 0.03) {
          problems.push(id + ' ' + task + ' mismatch ' + JSON.stringify([a, b]));
        }
        lines.push('gardener ' + id + ' ' + task + ' head height ' + p?.y.toFixed(3) + '/' + q?.y.toFixed(3));
      }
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
