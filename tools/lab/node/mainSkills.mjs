// The skills each class had at a commit (`lab skillskept`'s yardstick), read from its class files as git keeps them:
// a class's id and each skill's key and impl, in the order listed. No module of that commit is loaded.
import { execFileSync } from 'node:child_process';

/** The folder of the class files, from the repository's root. */
const CLASSES_DIR = 'src/data/classes';

/** A class's id, as its file names it. */
const CLASS_ID = /^\s*id:\s*'([\w-]+)'/m;
/** A skill's key and impl, as a class file lists each skill (`key: '3', impl: 'snarebloom'`). */
const SKILL = /key:\s*'([\w-]+)',\s*impl:\s*'([\w-]+)'/g;

/**
 * A class file's id and skills, in the order listed (null where it names no class).
 * @param {string} text the file's source
 * @returns {{ id: string, skills: { key: string, impl: string }[] } | null}
 */
export function classSkillsIn(text) {
  const id = CLASS_ID.exec(text)?.[1];
  if (!id) return null;
  const skills = [...text.matchAll(SKILL)].map(([, key, impl]) => ({ key, impl }));
  return { id, skills };
}

/** git's output for `args`, run in `root`. */
function git(root, args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 16 << 20 });
}

/**
 * Every class's skills at commit `ref`, by class id.
 * @param {string} root the repository's root
 * @param {string} ref the commit (`origin/main`)
 * @returns {Record<string, { key: string, impl: string }[]>}
 */
export function skillsAt(root, ref) {
  const names = git(root, ['ls-tree', '--name-only', `${ref}:${CLASSES_DIR}`]).split('\n');
  const files = names.filter((name) => name.endsWith('.ts') && name !== 'index.ts');
  const classes = {};
  for (const file of files) {
    const found = classSkillsIn(git(root, ['show', `${ref}:${CLASSES_DIR}/${file}`]));
    if (found && found.skills.length) classes[found.id] = found.skills;
  }
  return classes;
}
