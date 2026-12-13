import type { Visualize } from 'imvisualizer';
import { showPage } from '../shared/flat/flatView';
import { drawTable, type Column, type TableRow } from '../shared/flat/table';
import { targetOf } from '../shared/target';

interface Translation extends TableRow {
  readonly name: string;
  readonly text: string;
}

const columns: readonly Column<Translation>[] = [
  { title: 'Name', share: 1, text: ({ name }) => name, code: true },
  { title: 'Text', share: 4, text: ({ text }) => text },
];

/** Lists the texts with the hashes of their names. */
export const showStr: Visualize = (scene) => {
  const rows = Array.from(scene.data.get('file.strings').children, (node): Translation => {
    const text = String(node.find('string')?.value ?? '');
    return { target: targetOf(node), name: node.get('name').displayValue, text: text.replaceAll('\n', ' ↵ '), label: text };
  });
  return showPage(scene, (page) => drawTable(page, columns, rows, 4));
};
