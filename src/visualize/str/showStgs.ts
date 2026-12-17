import type { Visualize } from 'imvisualizer';
import { showPage } from '../shared/flat/flatView';
import { drawTable, type Column, type TableRow } from '../shared/flat/table';
import { hex, namesByHash } from '../shared/hash';
import { targetOf } from '../shared/target';

interface Translation extends TableRow {
  readonly name: string;
  readonly text: string;
}

const columns: readonly Column<Translation>[] = [
  { title: 'Key', share: 2, text: ({ name }) => name, code: true },
  { title: 'Text', share: 3, text: ({ text }) => text },
];

/** Lists the texts, named by the file's own keys when it has them. */
export const showStgs: Visualize = (scene) => {
  const keys = Array.from(scene.data.find('file.keys')?.children ?? [], (node) => String(node.get('name').value));
  const names = namesByHash(keys);
  const rows = Array.from(scene.data.get('file.strings').children, (node): Translation => {
    const id = node.get('id').number;
    const text = String(node.find('text')?.value ?? '');
    return { target: targetOf(node), name: names.get(id) ?? hex(id), text: text.replaceAll('\n', ' ↵ '), label: text };
  });
  return showPage(scene, (page) => drawTable(page, columns, rows, 4));
};
