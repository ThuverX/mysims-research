import type { PatternNode, Visualize } from 'imvisualizer';
import { multiply, transformPoint, type Matrix } from '../shared/model/matrix';
import { showModel } from '../shared/model/modelView';
import type { Part } from '../shared/model/part';
import { ShapeBuilder } from '../shared/model/shapes';
import { targetOfAll } from '../shared/target';

const identity: Matrix = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
/** Aggregates on the disc nest one deep. This stops a damaged file from going round in circles. */
const maxDepth = 8;

const sizeText = (value: number): string => Number(value.toFixed(2)).toString();

/** Finds objects by their offset in the data block, because that is how they refer to each other. */
function findObjects(list: PatternNode): ReadonlyMap<number, PatternNode> {
  const objects = new Map<number, PatternNode>();
  for (const object of list.children) objects.set(object.get('offset').number, object);
  return objects;
}

/** The rows of the rotation are the volume's own axes, which makes them the columns of the matrix. */
function readPlacement(volume: PatternNode): Matrix {
  const [ax = 0, ay = 0, az = 0, bx = 0, by = 0, bz = 0, cx = 0, cy = 0, cz = 0] = volume.get('rotation').toNumbers();
  const [x = 0, y = 0, z = 0] = volume.get('position').toNumbers();
  return new Float32Array([ax, ay, az, 0, bx, by, bz, 0, cx, cy, cz, 0, x, y, z, 1]);
}

/** Every corner and triangle of a clustered mesh, with the clusters put together. */
function readMesh(mesh: PatternNode): { positions: number[]; indices: number[] } {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const entry of mesh.get('clusters').children) {
    const cluster = entry.get('cluster');
    const first = positions.length / 3;
    positions.push(...cluster.get('vertices').toNumbers());
    for (const unit of cluster.get('units').children) {
      const [a = 0, b = 0, c = 0, d] = unit.get('vertices').toNumbers();
      indices.push(first + a, first + b, first + c);
      if (d !== undefined) indices.push(first + a, first + c, first + d);
    }
  }
  return { positions, indices };
}

interface Leaf {
  readonly description: string;
  readonly positions: ArrayLike<number>;
  readonly indices: ArrayLike<number>;
  readonly nodes: readonly PatternNode[];
}

/** A volume that is not an aggregate, in its own space. */
function readLeaf(volume: PatternNode): Leaf | undefined {
  const kind = volume.get('kind').number;
  const builder = new ShapeBuilder();
  let description: string;
  if (kind === 1) {
    const radius = volume.get('radius').number;
    builder.sphere([0, 0, 0], radius);
    description = `Sphere with radius ${sizeText(radius)}`;
  } else if (kind === 2 || kind === 5) {
    const [height, radius] = [volume.get('halfHeight').number, volume.get('radius').number];
    builder.cylinder([0, 0, -height], [0, 0, height], radius);
    if (kind === 2) builder.sphere([0, 0, -height], radius).sphere([0, 0, height], radius);
    description = `${kind === 2 ? 'Capsule' : 'Cylinder'} with radius ${sizeText(radius)}, ${sizeText(height * 2)} long`;
  } else if (kind === 4) {
    const [x = 0, y = 0, z = 0] = volume.get('halfExtents').toNumbers();
    builder.box([0, 0, 0], [x, y, z]);
    description = `Box of ${[x, y, z].map((half) => sizeText(half * 2)).join(' × ')}`;
  } else {
    return undefined;
  }
  return { description, ...builder.finish(), nodes: [volume] };
}

interface Walk {
  readonly objects: ReadonlyMap<number, PatternNode>;
  readonly parts: Part[];
  /** The body and the aggregates above the volume. Selecting one of them lights up all of its shapes. */
  readonly owners: readonly PatternNode[];
  readonly name: string;
}

function addVolume(walk: Walk, volume: PatternNode, parent: Matrix, depth: number): void {
  if (depth > maxDepth) return;
  const placement = multiply(parent, readPlacement(volume));
  let leaf = readLeaf(volume);
  if (volume.get('kind').number === 6) {
    const object = walk.objects.get(volume.get('children').number);
    const array = object?.find('array');
    const mesh = object?.find('mesh');
    if (array) {
      const owners = [...walk.owners, volume, array];
      for (const member of array.get('volumes').children) addVolume({ ...walk, owners }, member, placement, depth + 1);
      return;
    }
    if (mesh) {
      const { positions, indices } = readMesh(mesh);
      leaf = { description: `Mesh with ${indices.length / 3} triangles`, positions, indices, nodes: [volume, mesh] };
    }
  }
  if (!leaf) return;

  const positions = new Float32Array(leaf.positions.length);
  for (let start = 0; start < positions.length; start += 3) {
    const corner = [leaf.positions[start] ?? 0, leaf.positions[start + 1] ?? 0, leaf.positions[start + 2] ?? 0] as const;
    positions.set(transformPoint(placement, corner), start);
  }
  const [first, ...others] = leaf.nodes;
  if (!first) return;
  const place = [12, 13, 14].map((index) => (placement[index] ?? 0).toFixed(2)).join(', ');
  walk.parts.push({
    target: targetOfAll(first, ...others, ...walk.owners),
    label: [leaf.description, `At ${place}`, walk.name].join('\n'),
    positions,
    indices: Uint32Array.from(leaf.indices),
  });
}

/** Shows the collision of every body, down to its boxes, spheres, cylinders and meshes. */
export const showRwPhysics: Visualize = (scene) => {
  const list = scene.data.get('objects');
  const objects = findObjects(list);
  const parts: Part[] = [];
  let count = 0;
  for (const object of list.children) {
    const body = object.find('body');
    if (!body) continue;
    count++;
    const root = objects.get(body.get('rootVolume').number)?.find('volume');
    if (root) addVolume({ objects, parts, owners: [body], name: `Body ${count}` }, root, identity, 0);
  }
  return showModel(scene, parts);
};
