import type { Visualize } from 'imvisualizer';
import type { Box } from '../shared/flat/box';
import { showPage } from '../shared/flat/flatView';
import { inkOn, type Page } from '../shared/flat/page';
import { paletteColor } from '../shared/theme';
import { columns, readBank, type BankItem } from './bank';
import { readWaveform, type Waveform } from './media';

const margin = 12;
const headerHeight = 34;
const rowHeight = 42;
const boxHeight = 34;
const columnGap = 34;
/** Media gets more room, for its waveform. */
const shares = [1, 0.8, 1, 1, 1.5] as const;

/** Puts items that belong together at about the same height. Returns a row for each item. */
function arrangeItems(items: readonly BankItem[]): ReadonlyMap<BankItem, number> {
  const rows = new Map<BankItem, number>();
  const nextRow = columns.map(() => 0);
  const place = (item: BankItem, earliest: number): void => {
    if (rows.has(item)) return;
    const row = Math.max(nextRow[item.column] ?? 0, earliest);
    rows.set(item, row);
    nextRow[item.column] = row + 1;
    for (const next of item.next) place(next, row);
  };
  for (const item of [...items].sort((a, b) => a.column - b.column)) place(item, 0);
  return rows;
}

/** Shows how the events in a sound bank lead to sounds, and what those look like. */
export const showBank: Visualize = (scene) => {
  const items = readBank(scene.data);
  const rows = arrangeItems(items);
  const rowCount = Math.max(1, ...Array.from(rows.values(), (row) => row + 1));
  const waveforms = new Map<BankItem, Waveform>();

  const draw = (page: Page): number => {
    const { context, theme } = page;
    const used = columns.map((_, column) => items.some((item) => item.column === column));
    const total = shares.reduce<number>((sum, share, column) => sum + (used[column] ? share : 0), 0);
    const width = page.width - margin * 2 - columnGap * (used.filter(Boolean).length - 1);
    let left = margin;
    const places = columns.map((name, column) => {
      if (!used[column]) return { x: left, width: 0 };
      const place = { x: left, width: ((shares[column] ?? 1) / total) * width };
      page.text(name, place.x, headerHeight / 2, { size: 12, color: theme.muted, maxWidth: place.width });
      left += place.width + columnGap;
      return place;
    });
    const boxOf = (item: BankItem): Box => {
      const { x, width: boxWidth } = places[item.column] ?? { x: 0, width: 0 };
      return { x, y: headerHeight + (rows.get(item) ?? 0) * rowHeight, width: boxWidth, height: boxHeight };
    };

    for (const item of items) {
      const from = boxOf(item);
      for (const next of item.next) {
        const to = boxOf(next);
        const [startX, startY, endX, endY] = [from.x + from.width, from.y + boxHeight / 2, to.x, to.y + boxHeight / 2];
        const isActive = page.isActive(item.target) || page.isActive(next.target);
        // Links to the same column go around the side.
        const bend = endX > startX ? (endX - startX) / 2 : 24;
        context.beginPath();
        context.moveTo(startX, startY);
        context.bezierCurveTo(startX + bend, startY, endX - bend, endY, endX, endY);
        context.strokeStyle = isActive ? theme.text : paletteColor(theme, item.column);
        context.lineWidth = isActive ? 2 : 1.5;
        context.stroke();
      }
    }
    for (const item of items) drawItem(page, item, boxOf(item), waveforms.get(item));
    return headerHeight + rowCount * rowHeight + margin;
  };

  return showPage(scene, draw, (redraw) => {
    let isStopped = false;
    const readAll = async (): Promise<void> => {
      for (const item of items) {
        const waveform = item.media && (await readWaveform(item.media));
        if (isStopped) return;
        if (!waveform) continue;
        waveforms.set(item, waveform);
        redraw();
      }
    };
    readAll().catch(console.error);
    return () => {
      isStopped = true;
    };
  });
};

function drawItem(page: Page, item: BankItem, box: Box, waveform: Waveform | undefined): void {
  if (page.isVisible(box)) {
    const color = paletteColor(page.theme, item.column);
    const ink = inkOn(color);
    page.fill(box, color);
    if (waveform) drawWaveform(page, waveform, { x: box.x + 8, y: box.y + 4, width: box.width - 16, height: box.height - 8 }, ink);
    else {
      const name = item.media ? `${item.title} · ${item.media.codecName}` : item.title;
      page.text(name, box.x + 9, box.y + box.height / 2, { size: 12, color: ink, maxWidth: box.width - 16 });
    }
  }
  page.mark(item.target, box, item.label);
}

function drawWaveform(page: Page, waveform: Waveform, box: Box, color: string): void {
  const barWidth = 3;
  const count = Math.max(1, Math.floor(box.width / barWidth));
  const loudest = waveform.reduce((most, value) => Math.max(most, value), 0.01);
  for (let bar = 0; bar < count; bar++) {
    const part = waveform.subarray(Math.floor((bar / count) * waveform.length), Math.max(1, Math.ceil(((bar + 1) / count) * waveform.length)));
    const height = Math.max(1.5, (part.reduce((most, value) => Math.max(most, value), 0) / loudest) * box.height);
    page.fill({ x: box.x + bar * barWidth, y: box.y + (box.height - height) / 2, width: barWidth - 1, height }, color, 1);
  }
}
