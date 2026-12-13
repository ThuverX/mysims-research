import type { Visualize } from 'imvisualizer';
import { showPage } from '../shared/flat/flatView';
import { drawTable, type Column, type TableRow } from '../shared/flat/table';
import { targetOf } from '../shared/target';

interface KeyName extends TableRow {
  readonly instance: string;
  readonly name: string;
}

const columns: readonly Column<KeyName>[] = [
  { title: 'Instance', share: 1, text: ({ instance }) => instance, code: true },
  { title: 'Name', share: 1.4, text: ({ name }) => name },
];

/** Lists which name belongs to which instance. */
export const showKeyNames: Visualize = (scene) => {
  const rows = Array.from(scene.data.get('map.names').children, (entry): KeyName => {
    const name = String(entry.get('name').value ?? '');
    return { target: targetOf(entry), instance: entry.get('instance').displayValue, name, label: name };
  });
  return showPage(scene, (page) => drawTable(page, columns, rows, 4));
};
