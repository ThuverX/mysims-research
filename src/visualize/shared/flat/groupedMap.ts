import type { Target } from '../target';
import { paletteColor, type Theme } from '../theme';
import { inset, type Box } from './box';
import { inkOn, type Page } from './page';
import { divide } from './treemap';

export interface MapItem {
  readonly target: Target;
  readonly size: number;
  readonly name: string;
  /** Shown while the mouse is on it. */
  readonly label: string;
}

export interface MapGroup {
  readonly name: string;
  readonly items: readonly MapItem[];
  /** The sizes of all items together. */
  readonly size: number;
}

const headerHeight = 20;

/** Puts items in groups by name, with the largest group first. */
export function groupItems<Source>(sources: Iterable<Source>, nameOf: (source: Source) => string, itemOf: (source: Source) => MapItem): MapGroup[] {
  const groups = new Map<string, MapItem[]>();
  for (const source of sources) {
    const name = nameOf(source);
    const items = groups.get(name) ?? [];
    items.push(itemOf(source));
    groups.set(name, items);
  }
  return Array.from(groups, ([name, items]) => ({ name, items, size: items.reduce((sum, { size }) => sum + size, 0) })).sort((a, b) => b.size - a.size);
}

/** The largest groups each get their own color. The rest share a gray one, so that no two groups look like one. */
const groupColor = (theme: Theme, index: number): string => (index < theme.palette.length ? paletteColor(theme, index) : '#8a8f98');

/** Draws each item as large as its size, together with the others of its group. */
export function drawGroupedMap(page: Page, groups: readonly MapGroup[], box: Box): void {
  const { theme } = page;
  // Small items stay large enough to see and to point at.
  const total = groups.reduce((sum, { size }) => sum + size, 0);
  const atLeast = total / 4000;
  const groupSizes = groups.map(({ items }) => items.reduce((sum, { size }) => sum + Math.max(size, atLeast), 0) + total / 60);

  divide(groupSizes, box).forEach((outer, index) => {
    const group = groups[index];
    if (!group) return;
    const color = groupColor(theme, index);
    const area = inset(outer, 1.5);
    page.fill(area, `${color}2e`, 6);
    const hasHeader = area.height > headerHeight * 2 && area.width > 50;
    if (hasHeader) {
      const count = `${group.items.length}`;
      const countWidth = page.text(count, area.x + area.width - 7, area.y + 11, { size: 11, color: theme.muted, align: 'right' });
      page.text(group.name, area.x + 7, area.y + 11, { size: 12, bold: true, maxWidth: area.width - countWidth - 20 });
    }
    const top = hasHeader ? headerHeight : 3;
    const inner = { x: area.x + 3, y: area.y + top, width: area.width - 6, height: area.height - top - 3 };
    divide(group.items.map(({ size }) => Math.max(size, atLeast)), inner).forEach((tile, itemIndex) => {
      const item = group.items[itemIndex];
      if (item) drawTile(page, item, tile, color, group.name);
    });
  });
}

function drawTile(page: Page, { target, name, label }: MapItem, tile: Box, color: string, groupName: string): void {
  const gap = Math.min(1, tile.width / 6, tile.height / 6);
  const box = inset(tile, gap);
  page.fill(box, color, 4);
  if (box.width > 44 && box.height > 16) {
    page.text(name, box.x + 6, box.y + Math.min(box.height / 2, 11), { size: 11, color: inkOn(color), maxWidth: box.width - 10 });
  }
  page.mark(target, box, `${groupName}\n${label}`, 4);
}
