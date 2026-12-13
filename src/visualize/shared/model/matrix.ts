/** 4x4 matrices in the column order that WebGL expects. */
export type Matrix = Float32Array;
export type Vector = readonly [number, number, number];

export const add = (a: Vector, b: Vector): Vector => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const subtract = (a: Vector, b: Vector): Vector => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: Vector, factor: number): Vector => [a[0] * factor, a[1] * factor, a[2] * factor];
export const cross = (a: Vector, b: Vector): Vector => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const length = (a: Vector): number => Math.hypot(a[0], a[1], a[2]);
export const normalize = (a: Vector): Vector => scale(a, 1 / (length(a) || 1));

export function multiply(a: Matrix, b: Matrix): Matrix {
  const result = new Float32Array(16);
  for (let column = 0; column < 4; column++) {
    for (let row = 0; row < 4; row++) {
      let sum = 0;
      for (let step = 0; step < 4; step++) sum += (a[step * 4 + row] ?? 0) * (b[column * 4 + step] ?? 0);
      result[column * 4 + row] = sum;
    }
  }
  return result;
}

export function transformPoint(matrix: Matrix, [x, y, z]: Vector): Vector {
  const row = (index: number): number =>
    (matrix[index] ?? 0) * x + (matrix[index + 4] ?? 0) * y + (matrix[index + 8] ?? 0) * z + (matrix[index + 12] ?? 0);
  return [row(0), row(1), row(2)];
}

export function perspective(fieldOfView: number, aspect: number, near: number, far: number): Matrix {
  const focus = 1 / Math.tan(fieldOfView / 2);
  const depth = 1 / (near - far);
  return new Float32Array([focus / aspect, 0, 0, 0, 0, focus, 0, 0, 0, 0, (near + far) * depth, -1, 0, 0, 2 * near * far * depth, 0]);
}
