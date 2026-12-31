// The street uses a post as its identity, even if the character also has a named talk card.
import { resolve } from 'node:path';
import { runnerImport } from 'vite';

/** Runtime speaker identity, as passed to the dialogue player. */
export interface Actor {
  id: string;
  role: string;
  female: boolean;
  name?: string;
}

/** A registered street actor. Named people accept direct questions through their cards. */
export interface Neighbour extends Actor {
  room: string;
  named: boolean;
}

/** Load the game's typed data, including imports written for Vite, without opening a page. */
export async function fromGame<Data>(path: string): Promise<Data> {
  const file = resolve(import.meta.dirname, '../../src', path + '.ts');
  return (await runnerImport<Data>(file, { configFile: false, logLevel: 'error' })).module;
}

interface Post {
  livery: string;
  bow?: boolean;
}

interface Local {
  id: string;
  name: string;
}

/** Mirror the registration points in wardTalk, villageStorm, freightTalk and the two road encounters. */
export async function cast() {
  const people: Neighbour[] = [];
  const { LOOKS } = await fromGame<{ LOOKS: Record<string, { woman?: boolean }> }>('world/castle/looks');
  function street(id: string, role: string, name?: string, named = false) {
    const room = id.split(':')[0];
    const female = role === 'planter' || !!LOOKS[role]?.woman;
    people.push({ id, role, female, name, room, named });
  }
  street('village:west', 'villager', 'Piers');
  street('village:east', 'villager', 'Giles');
  street('village:alys', 'planter', 'Alys');
  street('village:edwin', 'hallKeeper', 'Edwin');
  street('wagon:elder', 'elder');
  street('wagon:traveller', 'traveller');
  const { CASTLE_HANDS, CASTLE_FOLK } = await fromGame<{ CASTLE_HANDS: Post[]; CASTLE_FOLK: Local[] }>('data/castle');
  const { GARDEN_FOLK } = await fromGame<{ GARDEN_FOLK: Local[] }>('data/castleGarden');
  const { KEEP_HANDS, KEEP_FOLK } = await fromGame<{ KEEP_HANDS: Post[]; KEEP_FOLK: Local[] }>('data/castleKeep');
  const { CELLAR_HANDS } = await fromGame<{ CELLAR_HANDS: Post[] }>('data/castleCellars');
  const { HIGH_HANDS } = await fromGame<{ HIGH_HANDS: Post[] }>('data/castleHigh');
  function company(room: string, posts: Post[], locals: Local[] = []) {
    for (const [index, post] of posts.entries()) {
      const role = post.bow ? 'archer' : post.livery;
      street(`${room}:${role}:${index}`, role);
    }
    for (const { id, name } of locals) street(`${room}:${id}:0`, id, name, true);
  }
  company('castle', CASTLE_HANDS, [...CASTLE_FOLK, ...GARDEN_FOLK]);
  company('castleKeep', KEEP_HANDS, KEEP_FOLK);
  company('castleHigh', HIGH_HANDS);
  company('castleCellars', CELLAR_HANDS);
  street('castle:guard:bridge', 'guard');
  street('castle:guard:receiving', 'guard');
  street('castleKeep:guard:hall', 'guard');
  street('castleKeep:guard:armoury', 'guard');
  street('castle:recruit:0', 'recruit', 'Kit');
  street('castle:recruit:1', 'recruit', 'Rafe');
  street('castle:inspector:scale', 'inspector');
  for (const room of ['castle', 'castleKeep', 'castleCellars']) {
    street(room + ':porter:0', 'porter');
    street(room + ':porter:1', 'porter');
  }
  const { MERCHANTS } = await fromGame<{ MERCHANTS: { name: string }[] }>('world/castle/freightOrigins');
  for (const { name } of MERCHANTS) street('castle:rowan:' + name.toLowerCase(), 'rowan', name);
  return people;
}
