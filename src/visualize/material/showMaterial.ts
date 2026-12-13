import type { PatternNode, Visualize } from 'imvisualizer';
import type { Box } from '../shared/flat/box';
import { showPage } from '../shared/flat/flatView';
import { countOf } from '../shared/flat/format';
import { inkOn, type Page } from '../shared/flat/page';
import { formatKey, instanceOf, resourceTypeName } from '../shared/flat/resourceKey';
import { hex } from '../shared/hash';
import { targetOf, type Target } from '../shared/target';
import { paletteColor } from '../shared/theme';
import { parameterNames } from './names';

const margin = 12;
const headerHeight = 34;
const cardWidth = 180;
const cardHeight = 64;
const gap = 8;

type Value =
  | { readonly kind: 'color'; readonly color: string; readonly numbers: readonly number[] }
  | { readonly kind: 'numbers'; readonly numbers: readonly number[] }
  | { readonly kind: 'integer'; readonly integer: number }
  | { readonly kind: 'file'; readonly instance: string; readonly type: string; readonly key: string }
  | { readonly kind: 'unknown' };

interface Parameter {
  readonly target: Target;
  readonly name: string;
  readonly value: Value;
}

const kinds: readonly Value['kind'][] = ['color', 'numbers', 'integer', 'file', 'unknown'];
const kindNames: Readonly<Record<Value['kind'], string>> = {
  color: 'Colour',
  numbers: 'Numbers',
  integer: 'Integer',
  file: 'File',
  unknown: 'Unknown',
};

const formatNumber = (value: number): string => `${Number(value.toFixed(3))}`;

function toColor(numbers: readonly number[]): string {
  const channels = numbers.slice(0, 3).map((value) => Math.round(Math.max(0, Math.min(1, value)) * 255));
  return `#${channels.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

function readValue(node: PatternNode): Value {
  const key = node.find('mapKey');
  if (key) {
    return {
      kind: 'file',
      instance: instanceOf(key),
      type: resourceTypeName(key.get('type').number),
      key: formatKey(key),
    };
  }

  const color = node.find('color');
  if (color) {
    const numbers = Array.from(color.toNumbers());
    return numbers.length >= 3 ? { kind: 'color', color: toColor(numbers), numbers } : { kind: 'numbers', numbers };
  }

  const integer = node.find('value');
  return integer ? { kind: 'integer', integer: integer.number } : { kind: 'unknown' };
}

function describe(value: Value): string {
  switch (value.kind) {
    case 'color':
    case 'numbers':
      return value.numbers.map(formatNumber).join(', ');
    case 'integer':
      return `${value.integer}`;
    case 'file':
      return value.key;
    case 'unknown':
      return 'Unknown type of value';
  }
}

/** Shows each parameter of a material on a card. Works for the materials of both games. */
export const showMaterial: Visualize = (scene) => {
  const root = scene.data.get('material');
  const list = root.find('params') ?? root.get('ltrmData.params');
  const parameters = Array.from(list.children, (node): Parameter => {
    const type = node.get('type').number;
    return { target: targetOf(node), name: parameterNames.get(type) ?? hex(type), value: readValue(node) };
  });
  const shader = root.find('shaderHash');
  const title = countOf(parameters.length, 'parameter') + (shader ? ` · shader ${shader.displayValue}` : '');

  return showPage(scene, (page) => {
    page.text(title, margin, headerHeight / 2 + 1, { bold: true });
    const columns = Math.max(1, Math.floor((page.width - margin * 2 + gap) / (cardWidth + gap)));
    const columnWidth = (page.width - margin * 2 + gap) / columns;
    parameters.forEach((parameter, index) => {
      const row = Math.floor(index / columns);
      drawCard(page, parameter, {
        x: margin + (index % columns) * columnWidth,
        y: headerHeight + row * (cardHeight + gap),
        width: columnWidth - gap,
        height: cardHeight,
      });
    });
    return headerHeight + Math.ceil(parameters.length / columns) * (cardHeight + gap) + margin;
  });
};

function drawCard(page: Page, { target, name, value }: Parameter, box: Box): void {
  const { theme } = page;
  if (page.isVisible(box)) {
    const fill = value.kind === 'color' ? value.color : paletteColor(theme, kinds.indexOf(value.kind));
    page.fill(box, fill, 8);
    // A color close to that of the page still needs an edge.
    if (value.kind === 'color') page.outline(box, 8, theme.line);
    const ink = inkOn(fill);
    const textWidth = box.width - 20;
    page.text(name, box.x + 10, box.y + 18, { size: 12, color: ink, maxWidth: textWidth });
    const text = value.kind === 'file' ? value.instance : describe(value);
    const isLong = value.kind === 'file' || value.kind === 'color';
    page.text(text, box.x + 10, box.y + 43, {
      size: isLong ? 12 : 17,
      bold: true,
      color: ink,
      code: value.kind === 'file',
      maxWidth: textWidth,
    });
  }
  page.mark(target, box, `${name}\n${kindNames[value.kind]}\n${describe(value)}`, 8);
}
