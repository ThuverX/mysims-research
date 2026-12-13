/** Loads the lists of known names from https://github.com/ThuverX/mysims-hashlist */

const HASHLIST_URL = 'https://raw.githubusercontent.com/ThuverX/mysims-hashlist/main';

export const games = [
  { id: 'mysims-cozy-bundle', label: 'MySims (Cozy Bundle)' },
  { id: 'mysims-kingdom-cozy-bundle', label: 'MySims Kingdom (Cozy Bundle)' },
  { id: 'mysims-agents-wii', label: 'MySims Agents (Wii)' },
] as const;

export type GameId = (typeof games)[number]['id'];

/** A file of the game, and the hash of its name. */
export interface HashedFile {
  /** With its extension, like `Fountain_AudioDef.xml`. */
  readonly name: string;
  readonly hash: bigint;
}

/** For example `0x00000000!0xda00dd498ceaa11a.0xf3593628 Fountain_AudioDef.xml` */
const LINE = /^0x([0-9a-f]{8})!0x([0-9a-f]{16})\.0x[0-9a-f]{8} (.+)$/i;

function parseLine(line: string): HashedFile | undefined {
  const [, group, instance, name] = LINE.exec(line) ?? [];
  if (!group || !instance || !name) return undefined;

  // The models of MySims are all instance 1, and have the hash of their name as the group.
  const nameHash = BigInt(`0x${instance}`) === 1n ? group : instance;
  return { name, hash: BigInt(`0x${nameHash}`) };
}

async function download(game: GameId): Promise<readonly HashedFile[]> {
  const response = await fetch(`${HASHLIST_URL}/${game}.hashlist.pruned`);
  if (!response.ok) throw new Error(`GitHub answered with status ${response.status}`);

  // Some lists repeat lines, which the set leaves out.
  const lines = new Set((await response.text()).split(/\r?\n/));
  const files = [...lines].map(parseLine).filter((file) => file !== undefined);
  if (files.length === 0) throw new Error('the hash list has no names in it');

  // The same file can be in several groups, which makes no difference to its hash.
  return [...new Map(files.map((file) => [`${file.hash} ${file.name}`, file])).values()];
}

const loaded = new Map<GameId, Promise<readonly HashedFile[]>>();

/** Downloads the list of a game the first time it is asked for, and keeps it until the page is closed. */
export function loadHashlist(game: GameId): Promise<readonly HashedFile[]> {
  const known = loaded.get(game);
  if (known) return known;

  const list = download(game);
  loaded.set(game, list);
  // A failed download is forgotten, so that the next lookup tries again.
  list.catch(() => loaded.delete(game));
  return list;
}
