import type { PatternNode } from 'imvisualizer';
import { hex } from '../hash';

const typeNames: ReadonlyMap<number, string> = new Map([
  [0x01661233, 'model'], [0xf9e50586, 'revomodel'], [0xb359c791, 'windowsmodel'], [0x8eaf13de, 'rig'], [0x6b20c4f3, 'clip'],
  [0x01d0e75d, 'material'], [0x02019972, 'materialset'], [0x00b2d882, 'dds'], [0x2c81b60a, 'footprintset'], [0xd5988020, 'physics'],
  [0x474999b4, 'lua'], [0xdc37e964, 'xml'], [0x585ee310, 'levelxml'], [0x58969018, 'levelbin'], [0xb6b5c271, 'bnk'], [0x1e1e6516, 'xmb'],
]);

export const resourceTypeName = (type: number): string => typeNames.get(type) ?? hex(type);

/** The text of a 64-bit number, which would lose its last digits as a number. */
export const instanceOf = (key: PatternNode): string => hex(BigInt(key.get('instance').value as bigint | number), 16);

/** Writes a key the way the docs do: `0xGROUP!0xINSTANCE.type`. */
export const formatKey = (key: PatternNode): string =>
  `${hex(key.get('group').number)}!${instanceOf(key)}.${resourceTypeName(key.get('type').number)}`;
