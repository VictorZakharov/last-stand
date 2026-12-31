// `lab coop --scenarios emotes`: an emote one hero plays in the village is played by his copy on the partner's game
// (`emote` in `net/messages.ts`, `game/emotes.ts`; #993). The host cheers and the guest's game must show his copy
// cheering, the guest claps and the host's must show that, and each ending is heard too. `--canary`: the host's
// word is dropped on the guest's game (its copy is stopped as it arrives), which must read as not seen.

/** frames for an emote's word to arrive and its pose to begin, and for its end to be heard */
const HEARD_FRAMES = 120;

/**
 * Plays it on `pair` (its room open already). Returns the problems found, its lines added to `lines`.
 */
export async function partnerEmotes(pair, callPage, lines, { canary = false }) {
  const problems = [];
  const [host, guest] = pair.pages;
  const seenBy = async (page) => (await callPage(page, 'coopEmotesSeen')).partners;
  for (const [from, to, id, who] of [[host, guest, 'cheer', 'host'], [guest, host, 'clap', 'guest']]) {
    const began = await callPage(from, 'coopEmotePlay', { id });
    if (!began) {
      problems.push(`emotes: the ${who} couldn't begin ${id}`);
      continue;
    }
    await pair.run(HEARD_FRAMES);
    if (canary && who === 'host') await callPage(to, 'coopEmoteDropCopies');
    const seen = await seenBy(to);
    lines.push(`the ${who} plays ${id}; the other game's copy of him plays: ${seen.join(', ') || 'none'}`);
    const shown = seen.includes(id);
    if (canary && who === 'host') {
      lines.push(`canary: the copy let go ${shown ? 'went unseen' : 'caught'}`);
      if (shown) problems.push('emotes: canary: the stopped copy still read as playing');
    } else if (!shown) problems.push(`emotes: the ${who}'s ${id} never showed on the other game`);
    await callPage(from, 'coopEmoteStop');
    await pair.run(HEARD_FRAMES);
    const after = await seenBy(to);
    lines.push(`the ${who} stops; the copy plays: ${after.join(', ') || 'none'}`);
    if (after.includes(id)) problems.push(`emotes: the ${who}'s ${id} never ended on the other game`);
  }
  return problems;
}
