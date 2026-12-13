import { targetOfAll, type Target } from '../shared/target';
import { characterTypes, type Character, type Movie, type Placement, type Timeline, type Transform } from './movie';

type Point = readonly [x: number, y: number];

/** Something without other things inside, at its place on the stage. */
export interface StageItem {
  readonly target: Target;
  readonly type: number;
  readonly name: string;
  readonly label: string;
  /** Four for a shape. One for the others, because the file does not say how large they are. */
  readonly corners: readonly Point[];
}

/** Sprites can be inside each other. A damaged file could have one inside itself. */
const maxDepth = 12;

const combine = (outer: Transform, inner: Transform): Transform => ({
  a: outer.a * inner.a + outer.c * inner.b,
  b: outer.b * inner.a + outer.d * inner.b,
  c: outer.a * inner.c + outer.c * inner.d,
  d: outer.b * inner.c + outer.d * inner.d,
  x: outer.a * inner.x + outer.c * inner.y + outer.x,
  y: outer.b * inner.x + outer.d * inner.y + outer.y,
});

const apply = ({ a, b, c, d, x: x0, y: y0 }: Transform, [x, y]: Point): Point => [x * a + y * c + x0, x * b + y * d + y0];

const isOnStage = ({ start, end }: Placement, frame: number): boolean => start <= frame && frame < end;

export const nameOf = (character: Character | undefined, id: number): string =>
  character ? `${characterTypes[character.type] ?? 'Character'} ${id}` : `Character ${id} of another file`;

/** Lists what is on the stage in one frame, from back to front. Sprites show their first frame. */
export function readStage(movie: Movie, timeline: Timeline, frame: number): StageItem[] {
  const items: StageItem[] = [];

  const add = (placements: readonly Placement[], at: number, outer: Transform, parents: readonly Placement[]): void => {
    const visible = placements.filter((placement) => isOnStage(placement, at)).sort((a, b) => a.depth - b.depth);
    for (const placement of visible) {
      const move = placement.moves.findLast((candidate) => candidate.frame <= at);
      if (!move) continue;
      const transform = combine(outer, move.transform);
      const chain = [placement, ...parents];
      const character = movie.characters.get(placement.characterId);
      if (character?.timeline && chain.length < maxDepth) {
        add(character.timeline().placements, 0, transform, chain);
        continue;
      }
      const name = nameOf(character, placement.characterId);
      const path = chain.flatMap((part) => part.name ?? []).reverse().join(' / ');
      const bounds = character?.bounds;
      const corners: readonly Point[] = bounds
        ? [[bounds.x, bounds.y], [bounds.x + bounds.width, bounds.y], [bounds.x + bounds.width, bounds.y + bounds.height], [bounds.x, bounds.y + bounds.height]]
        : [[0, 0]];
      const size = bounds ? `${bounds.width.toFixed(0)} × ${bounds.height.toFixed(0)} pixels` : 'Its size is not known';
      items.push({
        target: targetOfAll(placement.target.node, ...parents.map((parent) => parent.target.node)),
        type: character?.type ?? 0,
        name: chain.find((part) => part.name)?.name ?? name,
        label: [name, path, size].filter((line) => line !== '').join('\n'),
        corners: corners.map((corner) => apply(transform, corner)),
      });
    }
  };
  add(timeline.placements, frame, { a: 1, b: 0, c: 0, d: 1, x: 0, y: 0 }, []);
  return items;
}

/** The frame with the most on it. Movies often start empty. */
export function fullestFrame({ frames, placements }: Timeline): number {
  const counts = frames.map((_, frame) => placements.filter((placement) => isOnStage(placement, frame)).length);
  return Math.max(0, counts.indexOf(Math.max(...counts)));
}
