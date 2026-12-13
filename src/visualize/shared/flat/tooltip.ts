import clsx from 'clsx';
import styles from './tooltip.module.css';

const distance = 14;

export interface Tooltip {
  /** Shows a text next to a place on the canvas, or nothing when there is no text. */
  readonly show: (text: string | undefined, x: number, y: number) => void;
  readonly remove: () => void;
}

export function createTooltip(canvas: HTMLCanvasElement): Tooltip {
  const element = document.createElement('div');
  element.className = clsx(styles.tooltip);
  element.hidden = true;
  canvas.parentElement?.classList.add(clsx(styles.container));
  canvas.after(element);
  return {
    show: (text, x, y) => {
      element.hidden = text === undefined;
      element.textContent = text ?? '';
      // Goes to the side with the most room, so that it stays on the canvas.
      const isRight = x > canvas.clientWidth / 2;
      const isLow = y > canvas.clientHeight / 2;
      element.style.left = isRight ? '' : `${x + distance}px`;
      element.style.right = isRight ? `${canvas.clientWidth - x + distance}px` : '';
      element.style.top = isLow ? '' : `${y + distance}px`;
      element.style.bottom = isLow ? `${canvas.clientHeight - y + distance}px` : '';
    },
    remove: () => element.remove(),
  };
}
