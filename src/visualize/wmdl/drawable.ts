import type { PatternNode } from 'imvisualizer';
import { drawableColor } from './colors';
import type { Vector } from './matrix';
import { attributes } from './shader';

/** One drawable of the model, ready to be drawn. */
export interface Drawable {
  readonly node: PatternNode;
  readonly color: Vector;
  readonly vertexArray: WebGLVertexArrayObject;
  readonly vertexCount: number;
  /** Three numbers for each vertex. */
  readonly positions: Float32Array;
  /** Three vertices for each triangle. */
  readonly faces: Uint16Array;
}

/** A vertex key of the file: where each vertex holds one of its values. */
interface FloatField {
  readonly name: string;
  readonly offset: number;
  readonly count: number;
}

/** The names of `VertexKeyIndex` in the pattern, with the attributes that they fill. */
const attributeOfKey = new Map([['kPosition', attributes.position], ['kNormal', attributes.normal]]);
/** The names of `VertexKeySize` that are made of floats, with the number of floats. */
const floatCounts = new Map([['kFloat2', 2], ['kFloat3', 3]]);

export function createDrawable(gl: WebGL2RenderingContext, node: PatternNode, index: number): Drawable {
  const vertexArray = gl.createVertexArray();
  if (!vertexArray) throw new Error('The vertex array could not be created');
  gl.bindVertexArray(vertexArray);

  // The file already holds the vertices the way WebGL wants them, so they are copied as they are.
  const vertices = node.get('vertices');
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, vertices.bytes.slice(vertices.offset, vertices.offset + vertices.size), gl.STATIC_DRAW);

  const stride = node.get('vertexSize').number;
  const fields = readFloatFields(node);
  for (const { name, offset, count } of fields) {
    const location = attributeOfKey.get(name);
    if (location === undefined) continue;
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, count, gl.FLOAT, false, stride, offset);
  }

  const faces = Uint16Array.from(node.get('faces').toNumbers());
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, faces, gl.STATIC_DRAW);
  gl.bindVertexArray(null);

  const vertexCount = node.get('numVerts').number;
  const positions = new Float32Array(vertexCount * 3);
  const position = fields.find(({ name }) => name === 'kPosition');
  if (position) {
    for (let vertex = 0; vertex < vertexCount; vertex++) {
      positions.set(readFloats(vertices, vertex * stride + position.offset, 3), vertex * 3);
    }
  }
  return { node, color: drawableColor(index), vertexArray, vertexCount, positions, faces };
}

/** Reads the values of one vertex that are made of floats, with the names of their vertex keys. */
export function readVertex({ node }: Drawable, vertex: number): { readonly name: string; readonly numbers: readonly number[] }[] {
  const start = vertex * node.get('vertexSize').number;
  return readFloatFields(node).map(({ name, offset, count }) => ({ name, numbers: readFloats(node.get('vertices'), start + offset, count) }));
}

export function positionOf({ positions }: Drawable, vertex: number): Vector {
  const start = vertex * 3;
  return [positions[start] ?? 0, positions[start + 1] ?? 0, positions[start + 2] ?? 0];
}

function readFloatFields(drawable: PatternNode): FloatField[] {
  return Array.from(drawable.get('vertexKeys').children, (key) => ({
    name: key.get('index').enumName ?? 'unknown',
    offset: key.get('offset').number,
    count: floatCounts.get(key.get('size').enumName ?? '') ?? 0,
  })).filter(({ count }) => count > 0);
}

function readFloats({ bytes, offset }: PatternNode, start: number, count: number): number[] {
  const file = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return Array.from({ length: count }, (_, index) => file.getFloat32(offset + start + index * 4, true));
}
