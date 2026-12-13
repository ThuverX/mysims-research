import type { PatternNode } from 'imvisualizer';
import type { Drawable } from './drawable';

/** The part of the model that is pointed at: a drawable, and one of its vertices when that is what was meant. */
export interface Target {
  readonly drawable: Drawable;
  readonly vertex?: number | undefined;
}

/** Finds the drawable and vertex that a node of the pattern belongs to. */
export function targetOf(node: PatternNode | undefined, drawables: readonly Drawable[]): Target | undefined {
  const match = node && /^file\.drawables\[(\d+)\](?:\.vertices\[(\d+)\])?/.exec(node.path);
  const drawable = match && drawables[Number(match[1])];
  if (!drawable) return undefined;
  return { drawable, vertex: match[2] === undefined ? undefined : Number(match[2]) };
}

/** The node of the pattern that describes a target. */
export function nodeOf(target: Target | undefined): PatternNode | undefined {
  if (target?.vertex === undefined) return target?.drawable.node;
  return target.drawable.node.get(`vertices[${target.vertex}]`);
}
