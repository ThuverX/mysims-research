import type { PatternNode } from 'imvisualizer';
import { hex } from '../shared/hash';
import { targetOf, type Target } from '../shared/target';

/** What the cells with the same value have in common: a band of an object, or an area of a level. */
export interface CellKind {
  readonly target: Target;
  readonly isBlocked: boolean;
  /** Only for objects: from 0, which is free, to 4. */
  readonly cost: number | undefined;
  /** Only for levels. */
  readonly surface: number;
  /** Whether something can be planted, fished or prospected here. */
  readonly isSpot: boolean;
  readonly name: string;
  readonly label: string;
}

export interface Footprint {
  readonly width: number;
  readonly height: number;
  /** The kind of each cell, row by row. */
  readonly cells: Uint8Array;
  readonly bitsPerCell: number;
  readonly grid: PatternNode;
  readonly kinds: readonly CellKind[];
  readonly isLevel: boolean;
}

/** From the Surface types table on the page. */
const surfaceNames = ['No surface', 'Grass', 'Water', 'Lake water', 'Wood floor', 'Wood deck', 'Cement', 'Marble', 'Carpet', 'Linoleum', 'Gravel', 'Snow', 'Sand', 'Ocean'] as const;
const spotNames: ReadonlyMap<number, string> = new Map([[0, 'Planting spot'], [2, 'Fishing spot'], [3, 'Prospecting spot']]);

const flags = { blocked: 0x02, spot: 0x08 } as const;

function readBand(node: PatternNode, index: number): CellKind {
  const [flag, cost] = [node.get('flags').number, node.get('value').number];
  const isBlocked = (flag & flags.blocked) !== 0;
  const name = isBlocked ? 'Blocked' : cost === 0 ? 'Free' : `Cost ${cost}`;
  return { target: targetOf(node), isBlocked, cost, surface: 0, isSpot: false, name, label: `${name}\nBand ${index}, flags ${hex(flag, 2)}` };
}

function readArea(node: PatternNode, index: number): CellKind {
  const [flag, surface] = [node.get('flags').number, node.get('surfaceType').number];
  const isBlocked = (flag & flags.blocked) !== 0;
  const surfaceName = surfaceNames[surface] ?? `Surface ${surface}`;
  const spot = (flag & flags.spot) === 0 ? undefined : (spotNames.get(node.find('spotKind')?.number ?? 2) ?? 'Spot');
  const details = [surfaceName, isBlocked ? 'Blocked' : '', spot ?? ''].filter((line) => line !== '');
  return { target: targetOf(node), isBlocked, cost: undefined, surface, isSpot: spot !== undefined, name: spot ?? surfaceName, label: [`Area ${index}`, ...details].join('\n') };
}

export function readFootprint(node: PatternNode): Footprint {
  const [width, height, bitsPerCell] = [node.get('width').number, node.get('height').number, node.get('bitsPerCell').number];
  const grid = node.get('grid');
  const bytes = grid.bytes.subarray(grid.offset, grid.offset + grid.size);
  // With 4 bits per cell, the first cell is in the high half of the byte.
  const readCell = (index: number): number =>
    bitsPerCell === 8 ? (bytes[index] ?? 0) : ((bytes[index >> 1] ?? 0) >> (index % 2 === 0 ? 4 : 0)) & 0xf;
  const bands = node.find('bands');
  return {
    width,
    height,
    bitsPerCell,
    grid,
    cells: Uint8Array.from({ length: width * height }, (_, index) => readCell(index)),
    kinds: bands ? Array.from(bands.children, readBand) : Array.from(node.get('areas').children, readArea),
    isLevel: bands === undefined,
  };
}
