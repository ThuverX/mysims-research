import type { PatternData, PatternNode } from 'imvisualizer';
import type { Box } from '../shared/flat/box';
import { targetOf, type Target } from '../shared/target';

export const characterTypes = [
  '',
  'Shape',
  'Text',
  'Font',
  'Button',
  'Sprite',
  'Sound',
  'Image',
  'Morph',
  'Movie',
  'Static text',
  'None',
  'Video',
] as const;

/** Moves, turns and scales a point: `x * a + y * c + x0` and `x * b + y * d + y0`. */
export interface Transform {
  readonly a: number;
  readonly b: number;
  readonly c: number;
  readonly d: number;
  readonly x: number;
  readonly y: number;
}

/** Something that is on the stage from one frame to another. */
export interface Placement {
  readonly target: Target;
  readonly depth: number;
  readonly characterId: number;
  readonly name: string | undefined;
  readonly start: number;
  /** The first frame in which it is gone. */
  end: number;
  /** Where it is, starting at each of these frames. */
  readonly moves: { readonly frame: number; readonly transform: Transform }[];
}

export interface Frame {
  readonly target: Target;
  readonly labels: readonly string[];
  readonly hasScript: boolean;
}

export interface Timeline {
  readonly frames: readonly Frame[];
  readonly placements: readonly Placement[];
}

export interface Character {
  readonly target: Target;
  readonly id: number;
  readonly type: number;
  /** Only for shapes. */
  readonly bounds: Box | undefined;
  /** Only for sprites and the movie itself. */
  readonly timeline: (() => Timeline) | undefined;
}

export interface Movie {
  readonly width: number;
  readonly height: number;
  readonly frameTime: number;
  readonly main: Character;
  readonly characters: ReadonlyMap<number, Character>;
}

const itemTypes = { action: 1, label: 2, place: 3, remove: 4 } as const;
const movieType = characterTypes.indexOf('Movie');
const identityTransform: Transform = { a: 1, b: 0, c: 0, d: 1, x: 0, y: 0 };

const childrenOf = (array: PatternNode): PatternNode[] => Array.from(array.find('data')?.children ?? []);

function readTransform(place: PatternNode): Transform {
  const [a = 1, b = 0, c = 0, d = 1] = place.get('rotScale.m').toNumbers();
  return { a, b, c, d, x: place.get('translation.x').number, y: place.get('translation.y').number };
}

/** Follows the frames, to know from when to when everything is on the stage. */
function readTimeline(frameArray: PatternNode): Timeline {
  const frameNodes = childrenOf(frameArray);
  const placements: Placement[] = [];
  const placementsByDepth = new Map<number, Placement>();

  const removeAtDepth = (depth: number, frame: number): void => {
    const placement = placementsByDepth.get(depth);
    if (placement) placement.end = frame;
    placementsByDepth.delete(depth);
  };

  const applyPlacement = (item: PatternNode, frame: number): void => {
    const object = item.get('placeObject');
    const depth = object.get('depth').number;
    const previousPlacement = placementsByDepth.get(depth);
    const hasFlag = (flag: string): boolean => object.get(`placeFlags.${flag}`).number !== 0;
    const transform = hasFlag('HasMatrix') ? readTransform(object) : undefined;
    if (!hasFlag('HasCharacter')) {
      if (transform) previousPlacement?.moves.push({ frame, transform });
      return;
    }

    removeAtDepth(depth, frame);
    const name = object.find('name')?.value;
    const placement: Placement = {
      target: targetOf(item),
      depth,
      characterId: object.get('characterId').number,
      name: name === undefined ? previousPlacement?.name : String(name),
      start: frame,
      end: frameNodes.length,
      moves: [{ frame, transform: transform ?? previousPlacement?.moves.at(-1)?.transform ?? identityTransform }],
    };
    placements.push(placement);
    placementsByDepth.set(depth, placement);
  };

  const frames = frameNodes.map((node, index): Frame => {
    const labels: string[] = [];
    let hasScript = false;
    for (const pointer of childrenOf(node.get('frames'))) {
      const item = pointer.get('item.*');
      const type = item.get('type').number;
      if (type === itemTypes.place) applyPlacement(item, index);
      else if (type === itemTypes.remove) removeAtDepth(item.get('removeObject.depth').number, index);
      else if (type === itemTypes.label) labels.push(String(item.get('label.label.*').value ?? ''));
      else if (type === itemTypes.action) hasScript = true;
    }
    return { target: targetOf(node), labels, hasScript };
  });
  return { frames, placements: placements.filter(({ start, end }) => end > start) };
}

/** Reads the frames only when they are needed, and only once. */
function timelineReader(frames: PatternNode): () => Timeline {
  let timeline: Timeline | undefined;
  return () => (timeline ??= readTimeline(frames));
}

function readBounds(shape: PatternNode): Box {
  const [left, top, right, bottom] = ['x', 'y', 'z', 'w'].map((name) => shape.get(`bounds.${name}`).number) as [number, number, number, number];
  return { x: left, y: top, width: right - left, height: bottom - top };
}

export function readMovie(data: PatternData): Movie {
  const root = data.get('root');
  const frames = root.get('frames');
  const main: Character = {
    target: targetOf(frames),
    id: 0,
    type: movieType,
    bounds: undefined,
    timeline: timelineReader(frames),
  };
  const characters = new Map<number, Character>();

  childrenOf(root.get('characters')).forEach((pointer, id) => {
    const node = pointer.find('character.*');
    const type = node?.find('type')?.number ?? 0;
    // Characters of other files are only known by their number.
    if (!node || type < 1 || type >= characterTypes.length) return;
    if (type === movieType) {
      characters.set(id, main);
      return;
    }
    const shape = node.find('shape');
    const spriteFrames = node.find('sprite.frames');
    characters.set(id, {
      target: targetOf(node, pointer.path),
      id,
      type,
      bounds: shape && readBounds(shape),
      timeline: spriteFrames && timelineReader(spriteFrames),
    });
  });
  return {
    width: root.get('screenWidth').number,
    height: root.get('screenHeight').number,
    frameTime: root.get('msPerFrame').number,
    main,
    characters,
  };
}
