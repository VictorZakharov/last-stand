// `phoneTypeHere`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { PhoneTypeCanary } from '../phoneType';

/** What `lab phonetype` asks: the fault a canary puts back, if any. */
export interface PhoneTypeCommand {
  canary: PhoneTypeCanary;
}

/** `lab phonetype`: Play together's fields typed on a phone, letter by letter and as a word composed, each read
 *  against what was typed. With a canary its fault is put back, and its problems are what it must find: none found
 *  is the problem. */
export async function phoneTypeHere(lab: Lab, command: PhoneTypeCommand): Promise<Report> {
  const { phoneType } = await import('../phoneType');
  const { lines, problems, moments } = await phoneType(lab, command.canary);
  const head = `Play together's fields typed on a phone: ${problems.length} problems`;
  if (!command.canary) return { text: [head, ...lines].join('\n'), problems, moments };
  // (caught by its own problems alone: another's, found beside it, says nothing of the fault it put back)
  const own = problems.filter((problem) => problem.startsWith(`${command.canary}:`));
  const said = own.length ? `caught (${own.join('; ')})` : 'missed';
  const text = [`canary ${command.canary}: ${said}`, ...lines];
  return { text: text.join('\n'), problems: own.length ? [] : [`canary ${command.canary}: missed`], moments };
}
