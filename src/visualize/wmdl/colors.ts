import type { Vector } from './matrix';

const saturation = 0.9;
const lightness = 0.6;
const firstHue = 0.94;
/** Steps of the golden ratio keep the hues far apart, however many drawables there are. */
const hueStep = 0.618034;

/** A vibrant color that differs from the colors of the drawables before it. */
export function drawableColor(index: number): Vector {
  const hue = (firstHue + index * hueStep) % 1;
  const strength = saturation * Math.min(lightness, 1 - lightness);
  const channel = (shift: number): number => {
    const position = (shift + hue * 12) % 12;
    return lightness - strength * Math.max(-1, Math.min(position - 3, 9 - position, 1));
  };
  return [channel(0), channel(8), channel(4)];
}

/** The text color of an element, which stands out on both the light and the dark theme. */
export function textColorOf(element: Element): Vector {
  const [red = 0, green = 0, blue = 0] = (getComputedStyle(element).color.match(/[\d.]+/g) ?? []).map(Number);
  return [red / 255, green / 255, blue / 255];
}
