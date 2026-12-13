import type { PatternNode } from 'imvisualizer';
import type { Vector } from '../shared/model/matrix';
import { ShapeBuilder } from '../shared/model/shapes';

/** The shape of a body, before it is moved to its place. */
export interface Shape {
  readonly description: string;
  readonly positions: Float32Array;
  readonly indices: Uint32Array;
  /** All objects in the file that make up the shape. */
  readonly nodes: readonly PatternNode[];
}

export const readVector = (node: PatternNode): Vector => [node.get('x').number, node.get('y').number, node.get('z').number];

const sizeText = (value: number): string => Number(value.toFixed(2)).toString();

function readMesh(mesh: PatternNode): Omit<Shape, 'nodes'> {
  const vertices = mesh.get('vertices').toNumbers(); // Four numbers each, of which the last is unused.
  const count = vertices.length / 4;
  const positions = new Float32Array(count * 3);
  for (let vertex = 0; vertex < count; vertex++) positions.set(vertices.subarray(vertex * 4, vertex * 4 + 3), vertex * 3);
  const indices = Uint32Array.from(mesh.get('triangles').toNumbers());
  return { description: `Mesh with ${indices.length / 3} triangles`, positions, indices };
}

function readBox(box: PatternNode): Omit<Shape, 'nodes'> {
  const half = readVector(box.get('halfExtents'));
  return { description: `Box of ${half.map((value) => sizeText(value * 2)).join(' × ')}`, ...new ShapeBuilder().box([0, 0, 0], half).finish() };
}

function readCylinder(cylinder: PatternNode): Omit<Shape, 'nodes'> {
  const radius = cylinder.get('radius').number;
  const shape = new ShapeBuilder().cylinder(readVector(cylinder.get('pointA')), readVector(cylinder.get('pointB')), radius);
  return { description: `Cylinder with radius ${sizeText(radius)}`, ...shape.finish() };
}

function readSphere(sphere: PatternNode): Omit<Shape, 'nodes'> {
  const radius = sphere.get('radius').number;
  return { description: `Sphere with radius ${sizeText(radius)}`, ...new ShapeBuilder().sphere([0, 0, 0], radius).finish() };
}

/** The members of `Object` in the pattern, with the function that reads them. */
const readers = { mesh: readMesh, box: readBox, cylinder: readCylinder, sphere: readSphere } as const;

/** Reads the shape at an address. Returns undefined for a kind that the pattern doesn't know. */
export function readShape(objects: ReadonlyMap<number, PatternNode>, address: number): Shape | undefined {
  const object = objects.get(address);
  const wrapper = object?.find('mopp');
  if (wrapper) {
    // This one only makes collision checks faster. The real shape is its child.
    const child = readShape(objects, wrapper.get('child').number);
    return child && { ...child, nodes: [wrapper, ...child.nodes] };
  }
  for (const [name, read] of Object.entries(readers)) {
    const node = object?.find(name);
    if (node) return { ...read(node), nodes: [node] };
  }
  return undefined;
}
