import type { Scene } from 'imvisualizer';
import { createRedraw, followSize } from '../canvasSize';
import { isActive, type Target } from '../target';
import { currentTheme, onThemeChange } from '../theme';
import { isInside } from './box';
import { Page, type Area } from './page';
import { createTooltip } from './tooltip';

/** Draws the content, and returns its height. */
export type DrawPage = (page: Page) => number;

/** Starts something that takes a while, and calls `redraw` when there is more to show. May return a function that stops it. */
export type LoadMore = (redraw: () => void) => () => void;

const pixelsPerWheelLine = 16;
/** A press that moves further than this many pixels is a drag, not a click. */
const dragThreshold = 4;

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));

/** Shows a flat drawing that links to the file. Scrolls when the drawing is higher than the canvas. */
export function showPage(scene: Scene, draw: DrawPage, loadMore?: LoadMore): () => void {
  const { canvas, selection } = scene;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot draw on a canvas');
  const tooltip = createTooltip(canvas);

  let areas: readonly Area[] = [];
  let scrollOffset = 0;
  let contentHeight = 0;
  let hoveredTarget: Target | undefined;
  let pointerPosition: { readonly x: number; readonly y: number } | undefined;
  let pointerHasMoved = false;
  let pressedAt: { readonly y: number; readonly scrollOffset: number } | undefined;
  let isDrag = false;

  const areaAt = (x: number, y: number): Area | undefined =>
    areas.findLast(({ box }) => isInside(box, x, y + scrollOffset));
  const maxScrollOffset = (): number => Math.max(0, contentHeight - canvas.clientHeight);

  const drawOnce = (): void => {
    const style = getComputedStyle(canvas);
    const fonts = {
      text: style.fontFamily,
      code: style.getPropertyValue('--ifm-font-family-monospace') || 'monospace',
    };
    const [width, height] = [canvas.clientWidth, canvas.clientHeight];

    context.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    context.clearRect(0, 0, width, height);
    context.translate(0, -scrollOffset);
    const page = new Page(context, width, height, currentTheme(), selection, fonts, scrollOffset, hoveredTarget);
    contentHeight = draw(page);
    areas = page.areas;

    if (contentHeight > height) {
      const thumbHeight = Math.max(24, (height * height) / contentHeight);
      const thumbOffset = (scrollOffset / maxScrollOffset()) * (height - thumbHeight - 4);
      page.fill({ x: width - 7, y: scrollOffset + thumbOffset + 2, width: 4, height: thumbHeight }, page.theme.muted);
    }
  };

  const redraw = createRedraw(() => {
    drawOnce();
    if (scrollOffset > maxScrollOffset()) {
      scrollOffset = maxScrollOffset();
      drawOnce();
    }
  });

  const scrollTo = (position: number): void => {
    scrollOffset = clamp(position, 0, maxScrollOffset());
    tooltip.show(undefined, 0, 0);
    redraw.request();
  };

  /** Scrolls to what was selected in the table or the bytes. */
  const followSelection = (): void => {
    redraw.request();
    const node = selection.hovered ?? selection.selected;
    if (pointerPosition || !node) return;
    const area = areas.findLast(({ target }) => isActive(target, selection));
    if (!area) return;
    const { y, height } = area.box;
    if (y < scrollOffset || y + height > scrollOffset + canvas.clientHeight) {
      scrollTo(y + height / 2 - canvas.clientHeight / 2);
    }
  };

  const updateHover = (area: Area | undefined): void => {
    canvas.style.cursor = area ? 'pointer' : '';
    tooltip.show(area?.label, pointerPosition?.x ?? 0, pointerPosition?.y ?? 0);
    if (area?.target === hoveredTarget) return;
    hoveredTarget = area?.target;
    scene.hover(area?.target.node);
    redraw.request();
  };

  canvas.addEventListener('pointerdown', (event) => {
    pressedAt = { y: event.clientY, scrollOffset };
    isDrag = false;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (event.movementX !== 0 || event.movementY !== 0) pointerHasMoved = true;
    pointerPosition = { x: event.offsetX, y: event.offsetY };
    if (event.buttons !== 0 && pressedAt) {
      const distance = event.clientY - pressedAt.y;
      if (Math.abs(distance) > dragThreshold) isDrag = true;
      if (isDrag) scrollTo(pressedAt.scrollOffset - distance);
      return;
    }
    updateHover(areaAt(pointerPosition.x, pointerPosition.y));
  });
  canvas.addEventListener('pointerleave', () => {
    pointerPosition = undefined;
    pointerHasMoved = false;
    updateHover(undefined);
  });
  canvas.addEventListener('click', (event) => {
    if (!isDrag) scene.select(areaAt(event.offsetX, event.offsetY)?.target.node);
  });
  canvas.addEventListener(
    'wheel',
    (event) => {
      // Someone who scrolls down the page should not get stuck here, so the wheel waits until the mouse itself moves.
      if (!pointerHasMoved || event.ctrlKey) return;
      const distance = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * pixelsPerWheelLine : event.deltaY;
      if (clamp(scrollOffset + distance, 0, maxScrollOffset()) === scrollOffset) return;
      event.preventDefault();
      scrollTo(scrollOffset + distance);
    },
    { passive: false },
  );

  const stops = [
    followSize(canvas, redraw.request),
    onThemeChange(redraw.request),
    scene.onSelectionChange(followSelection),
    redraw.cancel,
    tooltip.remove,
    ...(loadMore ? [loadMore(redraw.request)] : []),
  ];
  return () => stops.forEach((stop) => stop());
}
