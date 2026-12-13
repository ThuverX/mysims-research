import type { Camera, Ray, ScreenPoint } from './camera';
import { positionOf, type Drawable } from './drawable';
import type { Target } from './target';

/** How close the mouse has to be to a vertex, in pixels. */
const reach = 10;

/** Finds what is visible at one spot of the canvas. */
export function pick(canvas: HTMLCanvasElement, camera: Camera, drawables: readonly Drawable[], point: ScreenPoint): Target | undefined {
  const ray = camera.rayAt(point);
  let closest = Infinity;
  let hit: { readonly drawable: Drawable; readonly face: number } | undefined;
  for (const drawable of drawables) {
    for (let face = 0; face < drawable.faces.length; face += 3) {
      const distance = distanceToFace(ray, drawable, face);
      if (distance >= closest) continue;
      closest = distance;
      hit = { drawable, face };
    }
  }
  if (!hit) return undefined;

  // Only corners of the face under the mouse count, so a vertex behind the surface is never picked.
  const { drawable, face } = hit;
  let vertex: number | undefined;
  let nearest = reach;
  for (const corner of drawable.faces.subarray(face, face + 3)) {
    const position = camera.project(positionOf(drawable, corner));
    const distance = Math.hypot(((position.x - point.x) * canvas.clientWidth) / 2, ((position.y - point.y) * canvas.clientHeight) / 2);
    if (distance >= nearest) continue;
    nearest = distance;
    vertex = corner;
  }
  return { drawable, vertex };
}

/**
 * How far along the ray a face is, or Infinity when the ray misses it (Möller–Trumbore).
 * Runs for every face on each move of the mouse, so the math is written out instead of creating vectors.
 */
function distanceToFace({ origin, direction }: Ray, { positions, faces }: Drawable, face: number): number {
  const a = (faces[face] ?? 0) * 3;
  const b = (faces[face + 1] ?? 0) * 3;
  const c = (faces[face + 2] ?? 0) * 3;
  const ax = positions[a] ?? NaN;
  const ay = positions[a + 1] ?? NaN;
  const az = positions[a + 2] ?? NaN;
  const abx = (positions[b] ?? NaN) - ax;
  const aby = (positions[b + 1] ?? NaN) - ay;
  const abz = (positions[b + 2] ?? NaN) - az;
  const acx = (positions[c] ?? NaN) - ax;
  const acy = (positions[c + 1] ?? NaN) - ay;
  const acz = (positions[c + 2] ?? NaN) - az;

  const px = direction[1] * acz - direction[2] * acy;
  const py = direction[2] * acx - direction[0] * acz;
  const pz = direction[0] * acy - direction[1] * acx;
  const determinant = abx * px + aby * py + abz * pz;

  const sx = origin[0] - ax;
  const sy = origin[1] - ay;
  const sz = origin[2] - az;
  const u = (sx * px + sy * py + sz * pz) / determinant;
  if (!(u >= 0 && u <= 1)) return Infinity; // Also when the face has no area, which makes `u` NaN.

  const qx = sy * abz - sz * aby;
  const qy = sz * abx - sx * abz;
  const qz = sx * aby - sy * abx;
  const v = (direction[0] * qx + direction[1] * qy + direction[2] * qz) / determinant;
  if (!(v >= 0 && u + v <= 1)) return Infinity;

  const distance = (acx * qx + acy * qy + acz * qz) / determinant;
  return distance > 0 ? distance : Infinity;
}
