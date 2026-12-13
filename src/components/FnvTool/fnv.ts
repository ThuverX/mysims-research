/** The two sizes of the FNV-1 hash that the games use, see the FNV page. */

const PRIME_32 = 0x01000193;
const BASIS_32 = 0x811c9dc5;

const PRIME_64 = 0x00000100000001b3n;
const BASIS_64 = 0xcbf29ce484222325n;

const encoder = new TextEncoder();

export function fnv32(text: string): number {
  let hash = BASIS_32;
  for (const byte of encoder.encode(text)) hash = (Math.imul(hash, PRIME_32) ^ byte) >>> 0;
  return hash;
}

export function fnv64(text: string): bigint {
  let hash = BASIS_64;
  for (const byte of encoder.encode(text)) hash = BigInt.asUintN(64, hash * PRIME_64) ^ BigInt(byte);
  return hash;
}

/** Writes a hash like the rest of the site does: 0x2CA33BDB. */
export const formatHash = (hash: number | bigint, bits: 32 | 64): string =>
  `0x${hash.toString(16).toUpperCase().padStart(bits / 4, '0')}`;
