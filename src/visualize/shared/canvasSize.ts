/** Keeps the canvas as sharp as the screen, and calls `onResize` after each change of its size. */
export function followSize(canvas: HTMLCanvasElement, onResize: () => void): () => void {
  const observer = new ResizeObserver(() => {
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * devicePixelRatio));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * devicePixelRatio));
    onResize();
  });
  observer.observe(canvas);
  return () => observer.disconnect();
}

/** Combines all redraws that are asked for between two frames. */
export function createRedraw(draw: () => void): { readonly request: () => void; readonly cancel: () => void } {
  let frame = 0;
  return {
    request: () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    },
    cancel: () => cancelAnimationFrame(frame),
  };
}
