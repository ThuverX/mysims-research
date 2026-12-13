import { fnv32, hex } from '../shared/hash';

const shortestName = 2;

/** Names the hashes in a file with the texts that are somewhere else in the same file. Kingdom's rigs hold their bone names that way. */
export function findNames(bytes: Uint8Array): ReadonlyMap<number, string> {
  const names = new Map<number, string>();
  let start = 0;
  for (let index = 0; index <= bytes.length; index++) {
    const byte = bytes[index] ?? 0;
    if (byte >= 0x20 && byte < 0x7f) continue;
    if (byte === 0 && index - start >= shortestName) {
      const text = String.fromCharCode(...bytes.subarray(start, index));
      names.set(fnv32(text.toLowerCase()), text);
    }
    start = index + 1;
  }
  return names;
}

export function nameOf(text: string | number | undefined, names: ReadonlyMap<number, string>): string {
  if (typeof text === 'string') return text;
  return text === undefined ? 'No name' : (names.get(text) ?? hex(text));
}
