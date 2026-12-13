import type { Visualize } from 'imvisualizer';
import { showPage } from '../shared/flat/flatView';
import { countOf, formatSize } from '../shared/flat/format';
import { drawGroupedMap, groupItems } from '../shared/flat/groupedMap';
import { targetOf } from '../shared/target';

const headerHeight = 34;

/** Shows the files in an archive, as large as they are and grouped by extension. */
export const showBig: Visualize = (scene) => {
  const files = Array.from(scene.data.get('entries').children, (entry) => ({
    entry,
    path: String(entry.get('filename').value ?? ''),
    size: entry.get('fileSize').number,
  }));
  const groups = groupItems(
    files,
    ({ path }) => /\.[^./\\]+$/.exec(path)?.[0] ?? 'No extension',
    ({ entry, path, size }) => ({ target: targetOf(entry), size, name: path.split(/[/\\]/).at(-1) ?? path, label: `${path}\n${formatSize(size)}` }),
  );
  const summary = `${countOf(files.length, 'file')} · ${formatSize(files.reduce((sum, { size }) => sum + size, 0))}`;

  return showPage(scene, (page) => {
    page.text(summary, 12, headerHeight / 2 + 1, { bold: true });
    drawGroupedMap(page, groups, { x: 8, y: headerHeight, width: page.width - 16, height: page.height - headerHeight - 8 });
    return page.height;
  });
};
