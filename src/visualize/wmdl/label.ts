import clsx from 'clsx';
import { readVertex } from './drawable';
import styles from './label.module.css';
import type { Target } from './target';

export interface Label {
  readonly show: (target: Target | undefined) => void;
  readonly remove: () => void;
}

const hint = 'Drag to turn · Right-drag to move · Scroll to zoom · Double-click to reset';

/** Adds a text in the corner of the canvas that describes the target, or else how to move the camera. */
export function createLabel(canvas: HTMLCanvasElement): Label {
  const element = document.createElement('div');
  canvas.parentElement?.classList.add(clsx(styles.container));
  canvas.after(element);
  return {
    show: (target) => {
      element.className = clsx(styles.label, target ? styles.info : styles.hint);
      element.textContent = target ? describe(target) : hint;
    },
    remove: () => element.remove(),
  };
}

function describe({ drawable, vertex }: Target): string {
  const { node, vertexCount, faces } = drawable;
  if (vertex === undefined) {
    const material = node.get('material.instance').displayValue;
    return [`Drawable ${node.index}`, `Material ${material}`, `${vertexCount} vertices, ${faces.length / 3} faces`].join('\n');
  }
  const values = readVertex(drawable, vertex).map(({ name, numbers }) => {
    return `${name.replace(/^k/, '')} ${numbers.map((number) => number.toFixed(3)).join(', ')}`;
  });
  return [`Vertex ${vertex} of drawable ${node.index}`, ...values].join('\n');
}
