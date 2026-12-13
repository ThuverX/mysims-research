import type { PatternNode, Selection } from 'imvisualizer';

/** Something on the canvas that stands for a part of the file. */
export interface Target {
  /** What gets selected after a click. */
  readonly node: PatternNode;
  /** Everything below this path belongs to the target too. */
  readonly path: string;
  /** For data that the pattern doesn't describe: whether a node is part of it anyway. */
  readonly covers?: (node: PatternNode) => boolean;
}

export const targetOf = (node: PatternNode, path: string = node.path): Target => ({ node, path });

/** A target for bytes that the pattern shows only as one long array. Without that array, it can still be selected. */
export function targetOfBytes(array: PatternNode | undefined, start: number, size: number, fallback: PatternNode): Target {
  const first = array?.child(start);
  if (!array || !first) return { node: fallback, path: ' ' };
  const [from, to, path] = [array.offset + start, array.offset + start + size, `${array.path}[`];
  return { node: first, path: first.path, covers: (node) => node.offset >= from && node.offset < to && node.path.startsWith(path) };
}

/** A target for something that is spread over several nodes. A click selects the first one. */
export function targetOfAll(node: PatternNode, ...others: readonly PatternNode[]): Target {
  const paths = [node, ...others].map(({ path }) => path);
  return { node, path: node.path, covers: (other) => paths.some((path) => isWithin(path, other)) };
}

/** Building a path takes a while, and the same node is compared to every target. */
const knownPaths = new WeakMap<PatternNode, string>();

export function pathOf(node: PatternNode): string {
  const path = knownPaths.get(node) ?? node.path;
  knownPaths.set(node, path);
  return path;
}

function isWithin(path: string, node: PatternNode): boolean {
  const own = pathOf(node);
  if (!own.startsWith(path)) return false;
  const next = own.charAt(path.length);
  return next === '' || next === '.' || next === '[';
}

const contains = (target: Target, node: PatternNode | undefined): boolean =>
  node !== undefined && (target.covers ? target.covers(node) : isWithin(target.path, node));

export const isHovered = (target: Target, selection: Selection): boolean => contains(target, selection.hovered);
export const isSelected = (target: Target, selection: Selection): boolean => contains(target, selection.selected);
export const isActive = (target: Target, selection: Selection): boolean => isHovered(target, selection) || isSelected(target, selection);
