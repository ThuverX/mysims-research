/** 4x4 matrices in the column order that WebGL expects. */
export type Matrix = Float32Array;
export type Vector = readonly [number, number, number];

export const dot = (a: Vector, b: Vector): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export const subtract = (a: Vector, b: Vector): Vector => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** Returns `start + direction * amount`. */
export const addScaled = (start: Vector, direction: Vector, amount: number): Vector => [
  start[0] + direction[0] * amount,
  start[1] + direction[1] * amount,
  start[2] + direction[2] * amount,
];

export function perspective(fieldOfView: number, aspect: number, near: number, far: number): Matrix {
  const scale = 1 / Math.tan(fieldOfView / 2);
  const depth = 1 / (near - far);
  return new Float32Array([scale / aspect, 0, 0, 0, 0, scale, 0, 0, 0, 0, (near + far) * depth, -1, 0, 0, 2 * near * far * depth, 0]);
}

/** Moves the world in front of a camera at `eye`, of which the axes are given in world space. */
export function lookFrom(eye: Vector, right: Vector, up: Vector, back: Vector): Matrix {
  return new Float32Array([
    right[0], up[0], back[0], 0,
    right[1], up[1], back[1], 0,
    right[2], up[2], back[2], 0,
    -dot(right, eye), -dot(up, eye), -dot(back, eye), 1,
  ]);
}
