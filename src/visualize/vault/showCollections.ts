import type { PatternNode, Visualize } from 'imvisualizer';
import { showPage } from '../shared/flat/flatView';
import { countOf, formatSize } from '../shared/flat/format';
import { drawGroupedMap, groupItems, type MapItem } from '../shared/flat/groupedMap';
import { drawTable, type Column, type TableRow } from '../shared/flat/table';
import { fnv32 } from '../shared/hash';
import { targetOf } from '../shared/target';
import { vaultName } from './names';

const headerHeight = 34;
const mapHeight = 300;

interface TextRow extends TableRow {
  readonly hash: string;
  readonly text: string;
}

const textColumns: readonly Column<TextRow>[] = [
  { title: 'Hash', share: 1, text: ({ hash }) => hash, code: true },
  { title: 'Text', share: 3, text: ({ text }) => text },
];

/** Shows the collections of a `.bin` file grouped by class, and the texts below them. */
export const showCollections: Visualize = (scene) => {
  const collections = Array.from(scene.data.get('file.collections').children);
  const texts = Array.from(scene.data.get('file.strings.index').children, (entry): TextRow => {
    const text = String(entry.get('text').value ?? '');
    return { target: targetOf(entry), hash: entry.get('hash').displayValue, text, label: text };
  });

  // Some collections are named by a text in the same file. Agents' vaults also have a table of names.
  const names = new Map(texts.map(({ text }) => [fnv32(text.toLowerCase()), text]));
  for (const entry of scene.data.find('file.names.index')?.children ?? []) {
    names.set(entry.get('hash').number, String(entry.get('text').value ?? ''));
  }
  const nameOf = (hash: number): string => names.get(hash) ?? vaultName(hash);

  const readItem = (node: PatternNode): MapItem => {
    const name = nameOf(node.get('key').number);
    const parent = node.get('parentKey').number;
    const details = `${countOf(node.get('entryCount').number, 'field')} · ${countOf(node.get('dataUsed').number, 'byte')} of data`;
    return { target: targetOf(node), size: node.size, name, label: `${name}\n${parent === 0 ? 'No parent' : `Inherits from ${nameOf(parent)}`}\n${details}` };
  };
  const groups = groupItems(collections, (node) => nameOf(node.get('classKey').number), readItem);
  const size = groups.reduce((sum, group) => sum + group.size, 0);
  const summary = `${countOf(collections.length, 'collection')} of ${countOf(groups.length, 'class', 'classes')} · ${formatSize(size)}`;

  return showPage(scene, (page) => {
    page.text(summary, 12, headerHeight / 2 + 1, { bold: true });
    drawGroupedMap(page, groups, { x: 8, y: headerHeight, width: page.width - 22, height: mapHeight });
    const top = headerHeight + mapHeight + 14;
    if (texts.length === 0) return top;
    page.text(countOf(texts.length, 'text'), 12, top + 8, { bold: true });
    return drawTable(page, textColumns, texts, top + 18);
  });
};
