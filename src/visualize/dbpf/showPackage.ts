import type { PatternNode, Visualize } from 'imvisualizer';
import { showPage } from '../shared/flat/flatView';
import { countOf, formatSize } from '../shared/flat/format';
import { drawGroupedMap, groupItems, type MapItem } from '../shared/flat/groupedMap';
import { hex } from '../shared/hash';
import { targetOf } from '../shared/target';

const headerHeight = 34;
/** Bit 31 of the size is a flag. */
const sizeMask = 0x7fffffff;

const typeName = (type: PatternNode): string => type.enumName ?? hex(type.number);

/** Shows all files in a package, as large as they are and grouped by type. */
export const showPackage: Visualize = (scene) => {
  const index = scene.data.get('file.index');
  // A part of the key that is the same for every entry is stored only once.
  const constantType = index.find('constantType');
  const partOf = (entry: PatternNode, name: string, constantName: string): number => (entry.find(name) ?? index.get(constantName)).number;

  const readItem = (entry: PatternNode): MapItem => {
    const size = entry.get('size').number & sizeMask;
    const unpackedSize = entry.get('memSize').number;
    const instance = hex(partOf(entry, 'instanceHi', 'constantInstanceHi')) + hex(entry.get('instanceLo').number).slice(2);
    const group = hex(partOf(entry, 'group', 'constantGroup'));
    const sizes = size === unpackedSize ? formatSize(size) : `${formatSize(size)}, ${formatSize(unpackedSize)} unpacked`;
    return { target: targetOf(entry), size, name: instance, label: `Instance ${instance}\nGroup ${group}\n${sizes}` };
  };
  const groups = groupItems(index.get('entries').children, (entry) => typeName(constantType ?? entry.get('fileType')), readItem);
  const count = groups.reduce((sum, { items }) => sum + items.length, 0);
  const size = groups.reduce((sum, group) => sum + group.size, 0);
  const summary = `${countOf(count, 'file')} of ${countOf(groups.length, 'type')} · ${formatSize(size)}`;

  return showPage(scene, (page) => {
    page.text(summary, 12, headerHeight / 2 + 1, { bold: true });
    drawGroupedMap(page, groups, { x: 8, y: headerHeight, width: page.width - 16, height: page.height - headerHeight - 8 });
    return page.height;
  });
};
