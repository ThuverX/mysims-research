import { multiply, transformPoint, type Matrix, type Vector } from '../shared/model/matrix';
import { findNames, nameOf } from './boneNames';
import type { GrannyFile } from './grannyFile';

export interface Bone {
  readonly name: string;
  /** -1 for a root. */
  readonly parent: number;
  readonly position: Vector;
  /** Where its data is in the section. */
  readonly offset: number;
  readonly size: number;
}

const transformParts = { position: 1, orientation: 2, scaleShear: 4 } as const;
const float32 = 10;

/** Turns a Granny transform into a matrix for column vectors. Parts without a flag stay as they are. */
function readTransform(file: GrannyFile, offset: number): Matrix {
  const flags = file.uint32(offset);
  const floats = (start: number, count: number): number[] =>
    Array.from({ length: count }, (_, index) => file.number(float32, offset + start + index * 4));

  const [px = 0, py = 0, pz = 0] = flags & transformParts.position ? floats(4, 3) : [];
  const [x = 0, y = 0, z = 0, w = 1] = flags & transformParts.orientation ? floats(16, 4) : [];
  const move = new Float32Array([
    1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0,
    2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0,
    2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0,
    px, py, pz, 1,
  ]);
  if (!(flags & transformParts.scaleShear)) return move;
  const [a = 1, b = 0, c = 0, d = 0, e = 1, f = 0, g = 0, h = 0, i = 1] = floats(32, 9);
  return multiply(move, new Float32Array([a, b, c, 0, d, e, f, 0, g, h, i, 0, 0, 0, 0, 1]));
}

export function readSkeletons(file: GrannyFile): Bone[][] {
  const names = findNames(file.bytes);
  return file.root.list('Skeletons').map((skeleton) => {
    // A parent always comes before its children, so it is done by the time they need it.
    const worlds: Matrix[] = [];
    return skeleton.list('Bones').map((bone): Bone => {
      const [parent = -1] = bone.numbers('ParentIndex');
      const transformAt = bone.transformAt('Transform');
      if (transformAt === undefined) throw new Error('A bone has no transform');
      const local = readTransform(file, transformAt);
      const parentWorld = worlds[parent];
      const world = parentWorld ? multiply(parentWorld, local) : local;
      worlds.push(world);
      const position = transformPoint(world, [0, 0, 0]);
      return { name: nameOf(bone.text('Name'), names), parent, position, offset: bone.offset, size: bone.size };
    });
  });
}
