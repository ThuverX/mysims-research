import type { Target } from '../target';
import type { Vector } from './matrix';
import { attributes } from './shaders';

/** A piece of a model that is drawn in its own color, and can be hovered and selected. */
export interface Part {
  readonly target: Target;
  /** Says what the part is, while the mouse is on it. */
  readonly label: string;
  /** x, y and z of each corner. */
  readonly positions: Float32Array;
  /** One for each position. Without them, every triangle is flat. */
  readonly normals?: Float32Array;
  /** Three corners for each triangle. */
  readonly indices: Uint32Array;
}

export interface LoadedPart extends Part {
  readonly vertexArray: WebGLVertexArrayObject | null;
}

export function loadPart(gl: WebGL2RenderingContext, part: Part): LoadedPart {
  const vertexArray = gl.createVertexArray();
  gl.bindVertexArray(vertexArray);
  const fill = (location: number, values: Float32Array): void => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, values, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 0, 0);
  };
  fill(attributes.position, part.positions);
  if (part.normals) fill(attributes.normal, part.normals);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, part.indices, gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return { ...part, vertexArray };
}

/** The middle of all parts, and the distance from there to the farthest corner. */
export function measureParts(parts: readonly Part[]): { readonly center: Vector; readonly radius: number } {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (const { positions } of parts) {
    positions.forEach((value, index) => {
      const axis = index % 3;
      low[axis] = Math.min(low[axis] ?? value, value);
      high[axis] = Math.max(high[axis] ?? value, value);
    });
  }
  const middle = (axis: number): number => ((low[axis] ?? 0) + (high[axis] ?? 0)) / 2;
  const size = (axis: number): number => (high[axis] ?? 0) - (low[axis] ?? 0);
  if (!Number.isFinite(middle(0))) return { center: [0, 0, 0], radius: 1 };
  return { center: [middle(0), middle(1), middle(2)], radius: Math.hypot(size(0), size(1), size(2)) / 2 || 1 };
}
