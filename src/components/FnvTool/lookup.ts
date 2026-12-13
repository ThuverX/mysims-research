import type { HashedFile } from './hashlist';

const PREFIXED_HASH = /^0x[0-9a-f]{1,16}$/i;
const BARE_HASH = /^[0-9a-f]{1,16}$/i;

/** Lower comes first: the exact name, then names that start with the text, then the rest. */
function rank(file: HashedFile, text: string): number {
  const name = file.name.toLowerCase();
  if (name === text || name.startsWith(`${text}.`)) return 0;
  return name.startsWith(text) ? 1 : 2;
}

/**
 * Finds files by the hash of their name, or by a part of their name.
 * Text like `cafe` can be both, so without `0x` in front it is searched as both.
 */
export function findFiles(files: readonly HashedFile[], query: string): HashedFile[] {
  const text = query.trim().toLowerCase();
  if (text === '') return [];
  if (PREFIXED_HASH.test(text)) return files.filter((file) => file.hash === BigInt(text));

  const hash = BARE_HASH.test(text) ? BigInt(`0x${text}`) : undefined;
  const byHash = files.filter((file) => file.hash === hash);
  const byName = files
    .filter((file) => file.hash !== hash && file.name.toLowerCase().includes(text))
    .sort((a, b) => rank(a, text) - rank(b, text));
  return [...byHash, ...byName];
}
