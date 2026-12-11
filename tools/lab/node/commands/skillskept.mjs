// `npm run lab -- skillskept`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { skillsAt } from '../mainSkills.mjs';
import { REPO } from '../paths.mjs';

/** The commit held to when none is given. */
const MAIN = 'origin/main';

/** `lab skillskept`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'every skill each class had on main still in its skills, with its behaviour and guide entry, each key\'s '
    + 'default as it was, and the hero\'s own class\'s each in his loadout book, bound and kept through a reload of '
    + 'the save (a skill added never takes one away)',
  help: 'every skill each class lists at another commit (--against, origin/main by default: its class files read '
    + 'by git) held to this tree\'s: gone from the class\'s skills, no behaviour, no guide entry, a key\'s default '
    + 'changed, or for the hero\'s class (--class) missing from his loadout book or not loaded again on its key from '
    + 'the save are problems; a skill retired on purpose through the class\'s `replaced` is said and passes',
  // (`check --every`'s command line: the ranger, whose key 3 Moonleap shares with Snarebloom)
  audit: ['--class', 'ranger'],
  options: {
    against: { kind: 'text', usage: 'ref', help: 'the commit whose skills are held to (default origin/main)' },
    canary: { kind: 'switch', help: 'take the hero\'s class\'s key 3 default out of its skills: it must be caught' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    const against = options.against ?? MAIN;
    // (read from this repository whichever side runs: an A/B's other side is an exported tree, with no git of its own)
    const classes = skillsAt(REPO, against);
    const command = { against, classes, canary: Boolean(options.canary) };
    return side.command('skillsKept', command);
  },
  textOf: asText,
  problemsOf: problemsIn,
};
