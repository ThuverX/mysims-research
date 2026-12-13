import type { PatternNode, Visualize } from 'imvisualizer';
import { Camera } from './camera';
import { addCameraControls, toScreenPoint } from './cameraControls';
import { textColorOf } from './colors';
import { createDrawable } from './drawable';
import { createLabel } from './label';
import type { Vector } from './matrix';
import { createOutline } from './outline';
import { pick } from './picking';
import { createPoints } from './points';
import { createSurface } from './surface';
import { nodeOf, targetOf } from './target';

const white: Vector = [1, 1, 1];
const black: Vector = [0, 0, 0];
/** A press that moves further than this many pixels is a drag, not a click. */
const dragThreshold = 4;

/** Draws the model with WebGL, and marks the drawable and the vertex that are hovered or selected. */
export const renderModel: Visualize = ({ canvas, data, selection, onSelectionChange, select, hover }) => {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!gl) throw new Error('This browser has no WebGL 2');

  const model = data.get('file');
  const drawables = Array.from(model.get('drawables').children, (node, index) => createDrawable(gl, node, index));
  const camera = createCamera(model);
  const surface = createSurface(gl);
  const points = createPoints(gl);
  const outline = createOutline(gl);
  const label = createLabel(canvas);

  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const draw = (): void => {
    const target = targetOf(selection.hovered, drawables) ?? targetOf(selection.selected, drawables);
    label.show(target);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    surface.draw(drawables, camera);
    if (!target) return;

    const { drawable, vertex } = target;
    const pixelRatio = devicePixelRatio;
    outline.draw(drawable, camera, { width: 1.5 * pixelRatio, color: textColorOf(canvas), opacity: 0.75 });
    if (vertex !== undefined) {
      points.draw(drawable, vertex, camera, {
        size: 9 * pixelRatio,
        border: 1.5 * pixelRatio,
        color: white,
        borderColor: black,
      });
    }
  };

  let animationFrame = 0;
  const requestDraw = (): void => {
    cancelAnimationFrame(animationFrame);
    animationFrame = requestAnimationFrame(draw);
  };

  const sizeObserver = new ResizeObserver(() => {
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * devicePixelRatio));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * devicePixelRatio));
    camera.aspect = canvas.width / canvas.height;
    draw(); // A new size clears the canvas, so waiting for the next frame would flicker.
  });
  sizeObserver.observe(canvas);

  // The outline has the text color of the page, which changes with the theme.
  const themeObserver = new MutationObserver(requestDraw);
  themeObserver.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  onSelectionChange(requestDraw);
  addCameraControls(canvas, camera, requestDraw);

  const nodeAt = (event: MouseEvent): PatternNode | undefined =>
    nodeOf(pick(canvas, camera, drawables, toScreenPoint(canvas, { x: event.clientX, y: event.clientY })));

  let pressedAt = { x: 0, y: 0 };
  canvas.addEventListener('pointerdown', (event) => {
    pressedAt = { x: event.clientX, y: event.clientY };
  });
  canvas.addEventListener('pointermove', (event) => {
    if (event.buttons === 0) hover(nodeAt(event));
  });
  canvas.addEventListener('pointerleave', () => hover(undefined));
  canvas.addEventListener('click', (event) => {
    const distance = Math.hypot(event.clientX - pressedAt.x, event.clientY - pressedAt.y);
    if (distance <= dragThreshold) select(nodeAt(event));
  });

  return () => {
    cancelAnimationFrame(animationFrame);
    sizeObserver.disconnect();
    themeObserver.disconnect();
    label.remove();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  };
};

function createCamera(model: PatternNode): Camera {
  const min = readVector(model.get('bounds.min'));
  const max = readVector(model.get('bounds.max'));
  const center: Vector = [
    (min[0] + max[0]) / 2,
    (min[1] + max[1]) / 2,
    (min[2] + max[2]) / 2,
  ];
  const radius = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2;
  return new Camera(center, radius || 1);
}

function readVector(node: PatternNode): Vector {
  return [node.get('x').number, node.get('y').number, node.get('z').number];
}
