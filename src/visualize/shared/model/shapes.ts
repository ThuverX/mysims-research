import { add, cross, length, normalize, scale, subtract, type Vector } from './matrix';

/** Collects triangles. Corners are not shared, so every triangle is flat unless it gets normals. */
export class ShapeBuilder {
  private readonly positions: number[] = [];

  triangle(a: Vector, b: Vector, c: Vector): this {
    this.positions.push(...a, ...b, ...c);
    return this;
  }

  quad(a: Vector, b: Vector, c: Vector, d: Vector): this {
    return this.triangle(a, b, c).triangle(a, c, d);
  }

  /** A long diamond, which is thickest near `from`. */
  spike(from: Vector, to: Vector, thickness: number): this {
    const [side, up] = directionsAround(subtract(to, from));
    const middle = add(from, scale(subtract(to, from), 0.15));
    const ring = [side, up, scale(side, -1), scale(up, -1)].map((direction) => add(middle, scale(direction, thickness)));
    ring.forEach((corner, index) => {
      const next = ring[(index + 1) % ring.length] ?? corner;
      this.triangle(from, next, corner).triangle(to, corner, next);
    });
    return this;
  }

  box(center: Vector, half: Vector): this {
    const corner = (x: number, y: number, z: number): Vector => add(center, [x * half[0], y * half[1], z * half[2]]);
    return this.quad(corner(-1, -1, 1), corner(1, -1, 1), corner(1, 1, 1), corner(-1, 1, 1))
      .quad(corner(1, -1, -1), corner(-1, -1, -1), corner(-1, 1, -1), corner(1, 1, -1))
      .quad(corner(1, -1, 1), corner(1, -1, -1), corner(1, 1, -1), corner(1, 1, 1))
      .quad(corner(-1, -1, -1), corner(-1, -1, 1), corner(-1, 1, 1), corner(-1, 1, -1))
      .quad(corner(-1, 1, 1), corner(1, 1, 1), corner(1, 1, -1), corner(-1, 1, -1))
      .quad(corner(-1, -1, -1), corner(1, -1, -1), corner(1, -1, 1), corner(-1, -1, 1));
  }

  cylinder(from: Vector, to: Vector, radius: number, sides = 32): this {
    const [side, up] = directionsAround(subtract(to, from));
    const around = (center: Vector, index: number): Vector => {
      const angle = (index / sides) * Math.PI * 2;
      return add(center, add(scale(side, Math.cos(angle) * radius), scale(up, Math.sin(angle) * radius)));
    };
    for (let index = 0; index < sides; index++) {
      this.quad(around(from, index), around(from, index + 1), around(to, index + 1), around(to, index))
        .triangle(from, around(from, index + 1), around(from, index))
        .triangle(to, around(to, index), around(to, index + 1));
    }
    return this;
  }

  sphere(center: Vector, radius: number, rings = 12, sides = 24): this {
    const place = (ring: number, side: number): Vector => {
      const [down, around] = [(ring / rings) * Math.PI, (side / sides) * Math.PI * 2];
      const direction: Vector = [Math.sin(down) * Math.cos(around), Math.cos(down), Math.sin(down) * Math.sin(around)];
      return add(center, scale(direction, radius));
    };
    for (let ring = 0; ring < rings; ring++) {
      for (let side = 0; side < sides; side++) {
        this.quad(place(ring, side), place(ring, side + 1), place(ring + 1, side + 1), place(ring + 1, side));
      }
    }
    return this;
  }

  finish(): { readonly positions: Float32Array; readonly indices: Uint32Array } {
    const positions = Float32Array.from(this.positions);
    return { positions, indices: Uint32Array.from({ length: positions.length / 3 }, (_, index) => index) };
  }
}

/** Two directions that are at right angles to each other and to `direction`. */
function directionsAround(direction: Vector): [Vector, Vector] {
  const forward = length(direction) > 0 ? normalize(direction) : ([0, 1, 0] as const);
  const other: Vector = Math.abs(forward[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const side = normalize(cross(forward, other));
  return [side, cross(forward, side)];
}
