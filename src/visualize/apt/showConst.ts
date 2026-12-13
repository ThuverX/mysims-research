import type { Visualize } from 'imvisualizer';
import { showPage } from '../shared/flat/flatView';
import { drawTable, type Column, type TableRow } from '../shared/flat/table';
import { targetOf } from '../shared/target';
import { currentTheme, paletteColor } from '../shared/theme';

interface Constant extends TableRow {
  readonly index: number;
  readonly isText: boolean;
  readonly value: string;
}

const columns: readonly Column<Constant>[] = [
  { title: 'Index', share: 0.6, text: ({ index }) => `${index}` },
  { title: 'Type', share: 1, text: ({ isText }) => (isText ? 'Text' : 'Number'), color: ({ isText }) => paletteColor(currentTheme(), isText ? 2 : 1) },
  { title: 'Value', share: 4, text: ({ value }) => value, code: true },
];

/** Lists the constants that the scripts of an Apt file refer to by number. */
export const showConst: Visualize = (scene) => {
  const rows = Array.from(scene.data.get('header.entries').children, (entry, index): Constant => {
    const text = entry.find('stringvalue.*');
    const value = text ? String(text.value ?? '') : entry.get('value').displayValue;
    return { target: targetOf(entry), index, isText: text !== undefined, value, label: value };
  });
  return showPage(scene, (page) => drawTable(page, columns, rows, 4));
};
