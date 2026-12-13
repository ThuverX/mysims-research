import type { Visualize } from 'imvisualizer';
import { showPage } from '../shared/flat/flatView';
import { formatKey, instanceOf, resourceTypeName } from '../shared/flat/resourceKey';
import { drawSegments, type Segment } from '../shared/flat/segments';
import { hex } from '../shared/hash';
import { targetOf } from '../shared/target';
import { paletteColor } from '../shared/theme';

const margin = 12;
const headerHeight = 40;
const barHeight = 72;

/** Shows the three parts of a resource key, and how the key is written. */
export const showResourceKey: Visualize = (scene) => {
  const key = scene.data.get('key');
  const [type, group] = [key.get('type').number, key.get('group').number];
  const parts: readonly Omit<Segment, 'color'>[] = [
    { target: targetOf(key.get('instance')), size: 8, name: 'Instance', detail: instanceOf(key), label: `Instance\nThe FNV64 hash of the file name\n${instanceOf(key)}` },
    { target: targetOf(key.get('type')), size: 4, name: 'Type', detail: resourceTypeName(type), label: `Type\n${resourceTypeName(type)}\n${hex(type)}` },
    { target: targetOf(key.get('group')), size: 4, name: 'Group', detail: hex(group), label: `Group\nThe FNV32 hash of the folder\n${hex(group)}` },
  ];
  return showPage(scene, (page) => {
    page.text(formatKey(key), margin, headerHeight / 2 + 2, { code: true, bold: true, maxWidth: page.width - margin * 2 });
    const segments = parts.map((part, index) => ({ ...part, color: paletteColor(page.theme, index) }));
    drawSegments(page, segments, { x: margin, y: headerHeight, width: page.width - margin * 2, height: barHeight });
    return headerHeight + barHeight + margin;
  });
};
