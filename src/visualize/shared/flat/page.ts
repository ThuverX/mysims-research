import type { Selection } from 'imvisualizer';
import { isHovered, isSelected, type Target } from '../target';
import type { Theme } from '../theme';
import { inset, type Box } from './box';

/** A place on the canvas that can be hovered and selected. */
export interface Area {
  readonly target: Target;
  readonly box: Box;
  readonly label: string | undefined;
}

export interface TextStyle {
  readonly size?: number;
  readonly bold?: boolean;
  readonly code?: boolean;
  readonly color?: string;
  readonly align?: CanvasTextAlign;
  /** Longer text ends in an ellipsis. */
  readonly maxWidth?: number;
}

export interface Fonts {
  readonly text: string;
  readonly code: string;
}

/** Draws on a 2D canvas, and remembers which place stands for which part of the file. */
export class Page {
  /** In the order in which they were drawn. */
  readonly areas: Area[] = [];

  constructor(
    readonly context: CanvasRenderingContext2D,
    readonly width: number,
    /** The visible height. What is drawn may be higher. */
    readonly height: number,
    readonly theme: Theme,
    private readonly selection: Selection,
    private readonly fonts: Fonts,
    private readonly top: number,
    /** What the mouse is on. */
    private readonly pointed: Target | undefined,
  ) {}

  /** Whether any of this is in view. Skipping the rest keeps long lists fast. */
  isVisible(box: Box): boolean {
    return box.y < this.top + this.height && box.y + box.height > this.top;
  }

  /**
   * Makes a box stand for a part of the file, and draws an outline when it is hovered or selected.
   * The label is shown while the mouse is on it. Call this after drawing what is in the box.
   */
  mark(target: Target, box: Box, label?: string, radius = 6): void {
    this.areas.push({ target, box, label });
    if (!this.isVisible(box)) return;
    const selected = isSelected(target, this.selection);
    if (!selected && target !== this.pointed && !isHovered(target, this.selection)) return;
    this.outline(inset(box, 1), radius, this.theme.text, selected ? 2.5 : 1.5);
  }

  isActive(target: Target): boolean {
    return target === this.pointed || isHovered(target, this.selection) || isSelected(target, this.selection);
  }

  fill(box: Box, color: string, radius = 6): void {
    const { context } = this;
    context.fillStyle = color;
    context.beginPath();
    context.roundRect(box.x, box.y, box.width, box.height, Math.min(radius, box.width / 2, box.height / 2));
    context.fill();
  }

  outline(box: Box, radius: number, color: string, lineWidth = 1): void {
    const { context } = this;
    context.strokeStyle = color;
    context.lineWidth = lineWidth;
    context.beginPath();
    context.roundRect(box.x, box.y, box.width, box.height, Math.min(radius, box.width / 2, box.height / 2));
    context.stroke();
  }

  /** Draws one line of text, with `y` as its middle. Returns its width. */
  text(text: string, x: number, y: number, style: TextStyle = {}): number {
    const { context } = this;
    const { align = 'left', maxWidth = Infinity } = style;
    this.useFont(style);
    context.fillStyle = style.color ?? this.theme.text;
    context.textAlign = align;
    context.textBaseline = 'middle';
    const shown = this.shorten(text, maxWidth);
    context.fillText(shown, x, y);
    return context.measureText(shown).width;
  }

  measure(text: string, style: TextStyle = {}): number {
    this.useFont(style);
    return this.context.measureText(text).width;
  }

  private useFont({ size = 13, bold = false, code = false }: TextStyle): void {
    this.context.font = `${bold ? '600 ' : ''}${size}px ${code ? this.fonts.code : this.fonts.text}`;
  }

  private shorten(text: string, maxWidth: number): string {
    const { context } = this;
    if (context.measureText(text).width <= maxWidth) return text;
    let [fits, tooLong] = [0, text.length];
    while (tooLong - fits > 1) {
      const middle = (fits + tooLong) >> 1;
      if (context.measureText(`${text.slice(0, middle)}…`).width <= maxWidth) fits = middle;
      else tooLong = middle;
    }
    return fits > 0 ? `${text.slice(0, fits)}…` : '';
  }
}

/** Black or white, whichever is easier to read on a color. */
export function inkOn(color: string): string {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => parseInt(color.slice(start, start + 2), 16));
  return red * 0.299 + green * 0.587 + blue * 0.114 > 165 ? '#0b0b0b' : '#ffffff';
}
