/** The FNV-1 hash that the games use for names, see the FNV page. */
export function fnv32(text: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) hash = (Math.imul(hash, 0x01000193) ^ text.charCodeAt(index)) >>> 0;
  return hash;
}

export const hex = (value: number | bigint, digits = 8): string => `0x${value.toString(16).toUpperCase().padStart(digits, '0')}`;

/** Finds names by their hash. The names are hashed in lowercase. */
export const namesByHash = (names: readonly string[]): ReadonlyMap<number, string> =>
  new Map(names.map((name) => [fnv32(name.toLowerCase()), name]));
