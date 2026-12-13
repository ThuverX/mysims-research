import type { PatternNode, Visualize } from 'imvisualizer';
import { showPage } from '../shared/flat/flatView';
import { drawTable, type Column, type TableRow } from '../shared/flat/table';
import { formatKey, instanceOf } from '../shared/flat/resourceKey';
import { hex } from '../shared/hash';
import { targetOf } from '../shared/target';
import { currentTheme, paletteColor } from '../shared/theme';

interface Material extends TableRow {
  readonly index: number;
  readonly instance: string;
  readonly group: string;
}

const indexColumn: Column<Material> = {
  title: 'Index',
  share: 0.5,
  text: ({ index }) => `${index}`,
  color: ({ index }) => paletteColor(currentTheme(), index),
};
const instanceColumn: Column<Material> = { title: 'Material', share: 1.5, text: ({ instance }) => instance, code: true };
const groupColumn: Column<Material> = { title: 'Group', share: 1, text: ({ group }) => group, code: true };

function readMaterials(set: PatternNode): { readonly rows: readonly Material[]; readonly columns: readonly Column<Material>[] } {
  const keys = set.find('materials');
  if (keys) {
    const rows = Array.from(keys.children, (key, index) => ({
      target: targetOf(key),
      index,
      instance: instanceOf(key),
      group: hex(key.get('group').number),
      label: formatKey(key),
    }));
    return { rows, columns: [indexColumn, instanceColumn, groupColumn] };
  }
  // Kingdom leaves out the type and the group.
  const rows = Array.from(set.get('instances').children, (node, index) => {
    const instance = node.displayValue;
    return { target: targetOf(node), index, instance, group: '', label: instance };
  });
  return { rows, columns: [indexColumn, instanceColumn] };
}

/** Lists the materials in a set. Works for the sets of both games. */
export const showMaterialSet: Visualize = (scene) => {
  const { rows, columns } = readMaterials(scene.data.get('materialSet'));
  return showPage(scene, (page) => drawTable(page, columns, rows, 4));
};
