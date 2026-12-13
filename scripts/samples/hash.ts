/** The hashes that the game uses for names. */

const textEncoder = new TextEncoder();

/** FNV-1 with 32 bits, over the name in lower case. */
export const fnv32 = (name: string): number =>
  textEncoder.encode(name.toLowerCase()).reduce((hash, byte) => (Math.imul(hash, 0x01000193) ^ byte) >>> 0, 0x811c9dc5);

/** FNV-1 with 64 bits, over the name in lower case. */
export const fnv64 = (name: string): bigint =>
  textEncoder.encode(name.toLowerCase()).reduce((hash, byte) => BigInt.asUintN(64, hash * 0x100000001b3n) ^ BigInt(byte), 0xcbf29ce484222325n);
