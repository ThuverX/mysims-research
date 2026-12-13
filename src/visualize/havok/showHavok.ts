import type { PatternNode, Visualize } from 'imvisualizer';
import { transformPoint, type Matrix } from '../shared/model/matrix';
import { showModel } from '../shared/model/modelView';
import type { Part } from '../shared/model/part';
import { targetOfAll } from '../shared/target';
import { readShape, readVector } from './shape';

const surfaceTypeKey = 0x2001;
const objectKinds = ['body', 'mesh', 'mopp', 'box', 'cylinder', 'sphere'] as const;

/** Finds objects by their address, because that is how they refer to each other. */
function findObjects(list: PatternNode): ReadonlyMap<number, PatternNode> {
  const objects = new Map<number, PatternNode>();
  for (const object of list.children) {
    for (const kind of objectKinds) {
      const node = object.find(kind);
      if (node) objects.set(node.offset, object);
    }
  }
  return objects;
}

function readPlacement(body: PatternNode): Matrix {
  const [x, y, z] = [0, 1, 2].map((column) => readVector(body.get(`rotation[${column}]`)));
  if (!x || !y || !z) throw new Error(`'${body.path}' has no rotation`);
  return new Float32Array([...x, 0, ...y, 0, ...z, 0, ...readVector(body.get('translation')), 1]);
}

function readSurfaceType(body: PatternNode): string | undefined {
  for (const property of body.get('properties').children) {
    if (property.get('key').number === surfaceTypeKey) return property.get('value').displayValue;
  }
  return undefined;
}

function readBody(body: PatternNode, objects: ReadonlyMap<number, PatternNode>): Part | undefined {
  const shape = readShape(objects, body.get('shape').number);
  if (!shape) return undefined;
  const placement = readPlacement(body);
  const positions = new Float32Array(shape.positions.length);
  for (let start = 0; start < positions.length; start += 3) {
    const [x = 0, y = 0, z = 0] = shape.positions.subarray(start, start + 3);
    positions.set(transformPoint(placement, [x, y, z]), start);
  }
  const place = readVector(body.get('translation')).map((value) => value.toFixed(2)).join(', ');
  const surfaceType = readSurfaceType(body);
  return {
    target: targetOfAll(body, ...shape.nodes),
    label: [shape.description, `At ${place}`, surfaceType !== undefined && `Surface type ${surfaceType}`].filter(Boolean).join('\n'),
    positions,
    indices: shape.indices,
  };
}

/** Shows every rigid body of a physics file in its own color. */
export const showHavok: Visualize = (scene) => {
  const list = scene.data.get('objects');
  const objects = findObjects(list);
  const bodies = Array.from(list.children, (object) => object.find('body')).filter((body) => body !== undefined);
  return showModel(scene, bodies.map((body) => readBody(body, objects)).filter((part) => part !== undefined));
};
