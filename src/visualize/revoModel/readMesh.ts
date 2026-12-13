import type { PatternNode } from 'imvisualizer';
import { hex } from '../shared/hash';
import type { Part } from '../shared/model/part';
import { targetOf } from '../shared/target';
import { readTriangles } from './displayList';

const noName = 0x2ca33bdb; // fnv32('none')

/** One of the arrays that a display list picks its vertices from. */
interface AttributeArray {
  /** Its place in the table, which is also the place of its index in a vertex. */
  readonly index: number;
  readonly offset: number;
}

function findArray(mesh: PatternNode, attribute: string): AttributeArray | undefined {
  for (const entry of mesh.get('arrays').children) {
    if (entry.get('attribute').enumName === attribute) return { index: entry.index, offset: entry.get('first').number };
  }
  return undefined;
}

/** Follows the index of each corner to its three floats. */
function readVectors(
  file: DataView,
  cornerOffsets: readonly number[],
  array: AttributeArray,
  indexStart: number,
): Float32Array {
  const vectors = new Float32Array(cornerOffsets.length * 3);
  cornerOffsets.forEach((cornerOffset, cornerIndex) => {
    const vectorOffset = array.offset + file.getUint16(cornerOffset + indexStart + array.index * 2) * 12;
    for (let axis = 0; axis < 3; axis++) {
      vectors[cornerIndex * 3 + axis] = file.getFloat32(vectorOffset + axis * 4);
    }
  });
  return vectors;
}

export function readMesh(pointer: PatternNode): Part {
  const mesh = pointer.get('mesh.*');
  const positionArray = findArray(mesh, 'Position');
  if (!positionArray) throw new Error(`'${pointer.path}' has no positions`);
  const normalArray = findArray(mesh, 'Normal');

  const { bytes } = mesh;
  const file = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const cornerOffsets = readTriangles(mesh.get('displayList'));
  // The vertices of a skinned mesh start with one byte that picks a matrix.
  const indexStart = mesh.get('skinOffset').number === 0 ? 0 : 1;

  const normals = normalArray && readVectors(file, cornerOffsets, normalArray, indexStart);
  const name = mesh.get('name').number;
  const material = mesh.get('material.instance').displayValue;
  return {
    target: targetOf(mesh, pointer.path),
    label: `Mesh ${pointer.index}${name === noName ? '' : ` ${hex(name)}`}\n${cornerOffsets.length / 3} triangles\nMaterial ${material}`,
    positions: readVectors(file, cornerOffsets, positionArray, indexStart),
    // Some of Kingdom's meshes have normals that are not numbers.
    ...(normals?.every(Number.isFinite) && { normals }),
    indices: Uint32Array.from(cornerOffsets, (_, index) => index),
  };
}
