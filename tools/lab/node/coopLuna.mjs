// Lunaveil's Moonfall in co-op, judged from both games' samples (`coop --scenarios moonfall`; the samples are
// page/coopLuna.ts's): every dive lands on both screens in one place, under each screen's own copy of her (her shadow
// is her place), she is out of reach as long on both, and it strikes the guest, who stands still, on its own game.

/** how far apart a dive may land on the two screens (m) */
const APART = 0.05;
/** how far from where a dive strikes a screen may show her as it lands (m) */
const OFF_HER = 0.6;
/** how much longer or shorter she may be out of reach on the guest's screen (a share of the host's) */
const AWAY_APART = 0.15;
/** a life drop that counts as a hit */
const HIT = 0.5;

const lunaOf = (sample) => sample.luna ?? { away: false, doing: '', landings: [] };
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const landingsOf = (samples) => lunaOf(samples[samples.length - 1] ?? {}).landings;
const awayFrames = (samples) => samples.filter((sample) => lunaOf(sample).away).length;

/** How many of the dives told to the guest's game took life off its hero in the frame they were told. */
function struckBy(guest) {
  return guest.filter((sample, frame) => frame > 0
    && lunaOf(sample).landings.length > lunaOf(guest[frame - 1]).landings.length
    && guest[frame - 1].life - sample.life > HIT).length;
}

/** The scenario's line and problems. */
export function describeLuna(host, guest) {
  const problems = [];
  const onHost = landingsOf(host), onGuest = landingsOf(guest);
  const seen = landingsOf(guest).length - lunaOf(guest[0] ?? {}).landings.length;
  // (a dive in its last frames as the samples end may have landed on the host's screen alone)
  if (!onHost.length) problems.push('she never dived on the host\'s screen');
  if (Math.abs(onHost.length - onGuest.length) > 1 || !onGuest.length) {
    problems.push(`${onGuest.length} dives landed on the guest's screen, ${onHost.length} on the host's`);
  }
  const apart = Math.max(0, ...onGuest.map((dive, i) => (onHost[i] ? distance(dive.spot, onHost[i].spot) : 0)));
  if (apart > APART) problems.push(`a dive landed ${apart.toFixed(2)} m apart on the two screens`);
  const off = Math.max(0, ...onGuest.map((dive) => distance(dive.spot, dive.copy)));
  if (!(off <= OFF_HER)) problems.push(`a dive struck ${off.toFixed(2)} m from her on the guest's screen`);
  const away = [awayFrames(host), awayFrames(guest)];
  if (!away[0] || Math.abs(away[1] - away[0]) > away[0] * AWAY_APART) {
    problems.push(`she was out of reach ${away[1]} frames on the guest's screen, ${away[0]} on the host's`);
  }
  const struck = struckBy(guest);
  if (struck < seen) problems.push(`${seen - struck} of ${seen} dives passed over the guest standing under them`);
  const line = `her dives: ${onGuest.length} on the guest's screen, ${onHost.length} on the host's, at most `
    + `${apart.toFixed(2)} m apart and ${off.toFixed(2)} m from her on the guest's; out of reach ${away[1]} and `
    + `${away[0]} frames; ${struck} of ${seen} struck the guest`;
  return { line, problems };
}

/** The canary's verdict, its line pushed onto `lines`: the guest deaf to her landings must have been caught. Its own
 *  problem taken off what's said; the rest stand. */
export function lunaCanaryLines(problems, lines) {
  const ours = (problem) => problem.includes('dives landed on the guest\'s screen');
  const caught = problems.some(ours);
  lines.push(`canary: the guest deaf to her landings ${caught ? 'caught' : 'missed'}`);
  const rest = problems.filter((problem) => !ours(problem));
  return caught ? rest : [...rest, 'canary missed: the guest deaf to her landings went unseen'];
}
