import { addScaled, dot, lookFrom, perspective, subtract, type Matrix, type Vector } from './matrix';

/** A position on the canvas: -1 is left or bottom, 1 is right or top. */
export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

export interface Ray {
  readonly origin: Vector;
  readonly direction: Vector;
}

const fieldOfView = 0.8;
/** How far the edge of the view is from the middle, at a distance of 1. */
const halfHeight = Math.tan(fieldOfView / 2);
const steepestPitch = 1.55;
const start = { yaw: -0.7, pitch: 0.35 };
/** Models rarely fill the sphere around their bounds, so the camera can start closer than that needs. */
const startCloseness = 0.9;

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));

/** Looks at a target from a distance, and can turn around it, move it and come closer. */
export class Camera {
  /** Width divided by height of the canvas. */
  aspect = 1;

  private readonly center: Vector;
  private readonly radius: number;
  private target: Vector;
  private distance: number;
  private yaw = start.yaw;
  private pitch = start.pitch;

  /** Starts with a view of everything within `radius` around `center`. */
  constructor(center: Vector, radius: number) {
    this.center = center;
    this.radius = radius;
    this.target = center;
    this.distance = this.startDistance;
  }

  reset(): void {
    this.target = this.center;
    this.distance = this.startDistance;
    this.yaw = start.yaw;
    this.pitch = start.pitch;
  }

  turn(yaw: number, pitch: number): void {
    this.yaw += yaw;
    this.pitch = clamp(this.pitch + pitch, -steepestPitch, steepestPitch);
  }

  /** Moves the model over the screen, by a part of the height of the canvas. */
  pan(right: number, down: number): void {
    const scale = 2 * halfHeight * this.distance;
    this.target = addScaled(addScaled(this.target, this.right, -right * scale), this.up, down * scale);
  }

  /** Multiplies the distance to the model, while the spot at `focus` stays in place. */
  zoom(factor: number, focus: ScreenPoint): void {
    const distance = clamp(this.distance * factor, this.radius * 0.05, this.radius * 10);
    const shift = halfHeight * (this.distance - distance);
    this.target = addScaled(addScaled(this.target, this.right, focus.x * this.aspect * shift), this.up, focus.y * shift);
    this.distance = distance;
  }

  get view(): Matrix {
    return lookFrom(this.eye, this.right, this.up, this.back);
  }

  get projection(): Matrix {
    const distanceToCenter = Math.hypot(...subtract(this.eye, this.center));
    return perspective(fieldOfView, this.aspect, this.distance / 50, distanceToCenter + this.radius * 2);
  }

  /** The line of everything that is visible at one spot of the canvas. */
  rayAt({ x, y }: ScreenPoint): Ray {
    const forward = addScaled([0, 0, 0], this.back, -1);
    const sideways = addScaled(forward, this.right, x * this.aspect * halfHeight);
    return { origin: this.eye, direction: addScaled(sideways, this.up, y * halfHeight) };
  }

  /** Where a point of the model is on the canvas. */
  project(point: Vector): ScreenPoint {
    const offset = subtract(point, this.eye);
    const scale = -dot(offset, this.back) * halfHeight;
    return { x: dot(offset, this.right) / (scale * this.aspect), y: dot(offset, this.up) / scale };
  }

  private get startDistance(): number {
    return (this.radius / Math.sin(fieldOfView / 2)) * startCloseness;
  }

  private get eye(): Vector {
    return addScaled(this.target, this.back, this.distance);
  }

  private get right(): Vector {
    return [Math.cos(this.yaw), 0, Math.sin(this.yaw)];
  }

  private get up(): Vector {
    return [Math.sin(this.pitch) * Math.sin(this.yaw), Math.cos(this.pitch), -Math.sin(this.pitch) * Math.cos(this.yaw)];
  }

  /** Points from the target to the camera. */
  private get back(): Vector {
    return [-Math.cos(this.pitch) * Math.sin(this.yaw), Math.sin(this.pitch), Math.cos(this.pitch) * Math.cos(this.yaw)];
  }
}
