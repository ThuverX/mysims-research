import type { PatternNode, Visualize } from 'imvisualizer';
import { showPage } from '../shared/flat/flatView';
import { countOf } from '../shared/flat/format';
import { drawSegments, type Segment } from '../shared/flat/segments';
import { targetOf } from '../shared/target';
import { paletteColor } from '../shared/theme';

const margin = 12;
const headerHeight = 40;
const barHeight = 72;

/** What each size means, and how many bytes it takes. */
const formats: ReadonlyMap<number, { readonly name: string; readonly bytes: number }> = new Map([
  [1, { name: '2 floats', bytes: 8 }],
  [2, { name: '3 floats', bytes: 12 }],
  [4, { name: '4 bytes', bytes: 4 }],
]);

const usages = ['Position', 'Normal', 'UV', 'Bone groups', 'Weights'] as const;

type Key = Omit<Segment, 'color'> & { readonly offset: number; readonly usage: number };

function readKey(node: PatternNode): Key {
  const [offset, usage, subIndex] = [node.get('offset').number, node.get('index').number, node.get('subIndex').number];
  const format = formats.get(node.get('size').number) ?? { name: 'Unknown format', bytes: 4 };
  const usageName = usages[usage] ?? `Usage ${usage}`;
  const name = subIndex === 0 ? usageName : `${usageName} ${subIndex}`;
  const label = `${name}\n${format.name}\nBytes ${offset} to ${offset + format.bytes - 1} of a vertex`;
  return { target: targetOf(node), offset, size: format.bytes, usage, name, detail: format.name, label };
}

/** Shows one vertex as a bar, divided in the parts that the keys describe. */
export const showVertexKeys: Visualize = (scene) => {
  const keys = Array.from(scene.data.get('keys').children, readKey).sort((a, b) => a.offset - b.offset);
  const size = Math.max(1, ...keys.map((key) => key.offset + key.size));

  return showPage(scene, (page) => {
    const { theme } = page;
    page.text(`One vertex · ${countOf(size, 'byte')}`, margin, headerHeight / 2 + 2, { bold: true });
    const width = page.width - margin * 2;
    for (const key of keys) {
      const x = margin + (key.offset / size) * width;
      drawSegments(page, [{ ...key, color: paletteColor(theme, key.usage) }], { x, y: headerHeight, width: (key.size / size) * width, height: barHeight });
      page.text(`${key.offset}`, x + 1, headerHeight + barHeight + 12, { size: 11, color: theme.muted });
    }
    page.text(`${size}`, margin + width, headerHeight + barHeight + 12, { size: 11, color: theme.muted, align: 'right' });
    return headerHeight + barHeight + 24;
  });
};
