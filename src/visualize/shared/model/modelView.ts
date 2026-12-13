import type { Scene } from 'imvisualizer';
import { Camera } from '../../wmdl/camera';
import { addCameraControls } from '../../wmdl/cameraControls';
import { drawableColor, textColorOf } from '../../wmdl/colors';
import { createRedraw, followSize } from '../canvasSize';
import { createCaption } from '../caption';
import { isHovered, isSelected } from '../target';
import { onThemeChange } from '../theme';
import { ModelRenderer } from './modelRenderer';
import { measureParts, type Part } from './part';

const hint = 'Drag to turn · Right-drag to move · Scroll to zoom · Double-click to reset';
/** A press that moves further than this many pixels is a drag, not a click. */
const clickReach = 4;

/** Shows parts in 3D. The reader can turn, move and zoom, and point at a part to see what it is. */
export function showModel(scene: Scene, parts: readonly Part[]): () => void {
  const { canvas, selection } = scene;
  if (parts.length === 0) throw new Error('This file has no shapes to show');
  const gl = canvas.getContext('webgl2', { antialias: true });
  if (!gl) throw new Error('This browser has no WebGL 2');

  const { center, radius } = measureParts(parts);
  const camera = new Camera(center, radius);
  const renderer = new ModelRenderer(gl, camera, parts);
  const caption = createCaption(canvas, hint);

  /** What the mouse did last. This tells apart parts that stand for the same bytes. */
  let pointed: Part | undefined;
  let clicked: Part | undefined;
  const redraw = createRedraw(() => {
    const stillClicked = clicked?.target.node.isSame(selection.selected) ? clicked : undefined;
    const hovered = pointed ?? parts.find((part) => isHovered(part.target, selection));
    const selected = stillClicked ?? parts.find((part) => isSelected(part.target, selection));
    renderer.draw({ hovered, selected, outline: textColorOf(canvas), colorOf: drawableColor });
    caption.show((hovered ?? selected)?.label);
  });

  addCameraControls(canvas, camera, () => {
    renderer.moved();
    redraw.request();
  });

  const partAt = (event: MouseEvent): Part | undefined => {
    const x = Math.floor(event.offsetX * devicePixelRatio);
    const y = canvas.height - 1 - Math.floor(event.offsetY * devicePixelRatio);
    const index = renderer.partAt(x, y);
    return index === undefined ? undefined : parts[index];
  };
  const point = (part: Part | undefined): void => {
    if (part === pointed) return;
    pointed = part;
    scene.hover(part?.target.node);
    redraw.request();
  };
  let pressedAt = { x: 0, y: 0 };
  canvas.addEventListener('pointerdown', (event) => {
    pressedAt = { x: event.clientX, y: event.clientY };
  });
  canvas.addEventListener('pointermove', (event) => {
    if (event.buttons === 0) point(partAt(event));
  });
  canvas.addEventListener('pointerleave', () => point(undefined));
  canvas.addEventListener('click', (event) => {
    const moved = Math.hypot(event.clientX - pressedAt.x, event.clientY - pressedAt.y);
    if (moved > clickReach) return;
    clicked = partAt(event);
    scene.select(clicked?.target.node);
    redraw.request();
  });

  const stops = [
    followSize(canvas, () => {
      camera.aspect = canvas.width / canvas.height;
      renderer.resize();
      redraw.request();
    }),
    onThemeChange(redraw.request),
    scene.onSelectionChange(redraw.request),
    redraw.cancel,
    caption.remove,
    () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
  ];
  return () => stops.forEach((stop) => stop());
}
