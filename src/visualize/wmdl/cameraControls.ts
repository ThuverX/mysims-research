import type { Camera, ScreenPoint } from './camera';

const turnSpeed = 0.01;
const wheelSpeed = 0.0015;
/** The height of a line in pixels, for mice that scroll by lines. */
const lineHeight = 16;
/** The right and middle button in `event.buttons`. */
const panButtons = 2 | 4;

interface Position {
  readonly x: number;
  readonly y: number;
}

export function toScreenPoint(canvas: HTMLCanvasElement, position: Position): ScreenPoint {
  const box = canvas.getBoundingClientRect();
  return { x: ((position.x - box.left) / box.width) * 2 - 1, y: 1 - ((position.y - box.top) / box.height) * 2 };
}

const positionOf = (event: MouseEvent): Position => ({ x: event.clientX, y: event.clientY });
const middleOf = (a: Position, b: Position): Position => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const distanceOf = (a: Position, b: Position): number => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Drag to turn, drag with the right or middle button (or shift) to pan, scroll to zoom, double-click to reset.
 * On a touch screen, two fingers pan and zoom.
 */
export function addCameraControls(canvas: HTMLCanvasElement, camera: Camera, onChange: () => void): void {
  const pressed = new Map<number, Position>();
  // Someone who scrolls down the page should not get stuck here, so the wheel waits until the mouse itself moves.
  let canZoom = false;

  const pan = (from: Position, to: Position): void => {
    camera.pan((to.x - from.x) / canvas.clientHeight, (to.y - from.y) / canvas.clientHeight);
  };

  canvas.style.cursor = 'grab';
  canvas.style.touchAction = 'pan-y';

  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    pressed.set(event.pointerId, positionOf(event));
    canvas.style.cursor = 'grabbing';
  });

  canvas.addEventListener('pointermove', (event) => {
    if (event.movementX !== 0 || event.movementY !== 0) canZoom = true;
    const from = pressed.get(event.pointerId);
    if (!from) return;
    const to = positionOf(event);
    const otherFinger = [...pressed].find(([id]) => id !== event.pointerId)?.[1];
    if (otherFinger) {
      const middle = middleOf(to, otherFinger);
      pan(middleOf(from, otherFinger), middle);
      camera.zoom(distanceOf(from, otherFinger) / Math.max(1, distanceOf(to, otherFinger)), toScreenPoint(canvas, middle));
    } else if (event.shiftKey || (event.buttons & panButtons) !== 0) {
      pan(from, to);
    } else {
      camera.turn((to.x - from.x) * turnSpeed, (to.y - from.y) * turnSpeed);
    }
    pressed.set(event.pointerId, to);
    onChange();
  });

  canvas.addEventListener('lostpointercapture', (event) => {
    pressed.delete(event.pointerId);
    if (pressed.size === 0) canvas.style.cursor = 'grab';
  });

  canvas.addEventListener('pointerleave', () => {
    canZoom = false;
  });

  canvas.addEventListener('wheel', (event) => {
    if (!canZoom && !event.ctrlKey) return;
    event.preventDefault();
    const pixels = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * lineHeight : event.deltaY;
    camera.zoom(Math.exp(pixels * wheelSpeed), toScreenPoint(canvas, positionOf(event)));
    onChange();
  }, { passive: false });

  canvas.addEventListener('mousedown', (event) => {
    if (event.button === 1) event.preventDefault(); // The middle button would start to scroll the page.
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  canvas.addEventListener('dblclick', () => {
    camera.reset();
    onChange();
  });
}
