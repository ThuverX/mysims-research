import type { PatternNode, Visualize } from 'imvisualizer';
import { showPage } from '../shared/flat/flatView';
import type { Page } from '../shared/flat/page';
import { pathOf, type Target } from '../shared/target';
import { paletteColor } from '../shared/theme';

const margin = 12;
const rowHeight = 24;
const indent = 18;

interface Element {
  readonly target: Target;
  readonly name: string;
  readonly text: string;
  readonly depth: number;
}

/** An element without the ones below and after it, which the pattern stores inside it. */
function targetOfElement(node: PatternNode): Target {
  const path = pathOf(node);
  return { node, path, covers: (other) => pathOf(other).startsWith(path) && !/^\.(child|neighbour)(\.|$)/.test(pathOf(other).slice(path.length)) };
}

/** Lists the elements in the order of the document. */
function readElements(root: PatternNode): Element[] {
  const elements: Element[] = [];
  const read = (first: PatternNode, depth: number): void => {
    for (let node: PatternNode | undefined = first; node; node = node.find('neighbour')) {
      elements.push({
        target: targetOfElement(node),
        name: String(node.find('name')?.value ?? ''),
        text: String(node.find('text')?.value ?? ''),
        depth,
      });
      const child = node.find('child');
      if (child) read(child, depth + 1);
    }
  };
  read(root, 0);
  return elements;
}

/** Shows the elements as a tree, with a color for each level. */
export const showXmb: Visualize = (scene) => {
  const elements = readElements(scene.data.get('root'));
  return showPage(scene, (page) => {
    elements.forEach((element, index) => drawElement(page, element, margin / 2 + index * rowHeight));
    return margin + elements.length * rowHeight;
  });
};

function drawElement(page: Page, { target, name, text, depth }: Element, y: number): void {
  const { theme } = page;
  const row = { x: margin / 2, y, width: page.width - margin, height: rowHeight };
  if (page.isVisible(row)) {
    for (let level = 0; level < depth; level++) page.fill({ x: margin + level * indent + 6, y, width: 1.5, height: rowHeight }, `${paletteColor(theme, level)}80`, 0);
    const x = margin + depth * indent;
    const middle = y + rowHeight / 2;
    const nameWidth = page.text(name === '' ? '(no name)' : name, x + 2, middle, { size: 12, bold: true, code: true, color: paletteColor(theme, depth) });
    page.text(text, x + nameWidth + 14, middle, { size: 12, maxWidth: page.width - x - nameWidth - margin - 18 });
  }
  page.mark(target, row, text === '' ? name : `${name}\n${text}`, 4);
}
