import clsx from 'clsx';
import styles from '../wmdl/label.module.css';

export interface Caption {
  /** Shows the text, or the hint when there is none. */
  readonly show: (text: string | undefined) => void;
  readonly remove: () => void;
}

/** A line of text in the corner of the canvas, which says what is under the mouse. */
export function createCaption(canvas: HTMLCanvasElement, hint: string): Caption {
  const element = document.createElement('div');
  canvas.parentElement?.classList.add(clsx(styles.container));
  canvas.after(element);
  const show = (text: string | undefined): void => {
    element.className = clsx(styles.label, text === undefined ? styles.hint : styles.info);
    element.textContent = text ?? hint;
  };
  show(undefined);
  return {
    show,
    remove: () => element.remove(),
  };
}
