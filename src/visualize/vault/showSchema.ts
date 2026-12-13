import type { PatternNode, Visualize } from 'imvisualizer';
import { showPage } from '../shared/flat/flatView';
import { countOf } from '../shared/flat/format';
import type { Page } from '../shared/flat/page';
import { drawSegments, type Segment } from '../shared/flat/segments';
import { targetOf, type Target } from '../shared/target';
import { paletteColor } from '../shared/theme';
import { shortTypeName, vaultName } from './names';

const margin = 12;
const rowHeight = 32;
const barHeight = 24;
const otherColor = '#8a8f98';

type Member = Omit<Segment, 'color'> & { readonly typeHash: number };

interface Row {
  readonly target: Target;
  readonly name: string;
  readonly label: string;
  readonly members: readonly Member[];
}

function readClass(node: PatternNode): Row {
  const name = vaultName(node.get('classKey').number);
  const members = Array.from(node.get('fields').children, (field): Member => {
    const [fieldName, typeHash, size] = [vaultName(field.get('field').number), field.get('typeHash').number, field.get('size').number];
    const flags = field.get('flags').displayValue;
    const label = `${fieldName}\n${vaultName(typeHash)}\n${countOf(size, 'byte')} · flags ${flags}`;
    return { target: targetOf(field), size: Math.max(4, Math.min(size, 24)), name: fieldName, label, typeHash };
  });
  return { target: targetOf(node), name, label: `${name}\n${countOf(members.length, 'field')}`, members };
}

/** Only types that are made of other types have members. */
function readTypes(types: readonly PatternNode[], memberLists: Iterable<PatternNode>): Row[] {
  return Array.from(memberLists, (list, index): Row | undefined => {
    const type = types[index];
    if (!type || type.get('memberCount').number === 0) return undefined;
    const name = vaultName(type.get('typeHash').number);
    const typeIndices = Array.from(list.get('typeIndices').children);
    const members = Array.from(list.get('names').children, (node, position): Member => {
      const memberType = types[typeIndices[position]?.number ?? -1];
      const typeHash = memberType?.get('typeHash').number ?? 0;
      const size = memberType?.get('size').number ?? 0;
      const memberName = vaultName(node.number);
      const label = `${memberName}\n${vaultName(typeHash)}\n${countOf(size, 'byte')}`;
      return { target: targetOf(node), size: Math.max(4, Math.min(size, 24)), name: memberName, label, typeHash };
    });
    const size = type.get('size').number;
    return { target: targetOf(type), name, label: `${name}\n${countOf(size, 'byte')} · ${countOf(members.length, 'member')}`, members };
  }).filter((row) => row !== undefined);
}

/** Gives the types that are used most their own color. */
function rankTypes(rows: readonly Row[]): readonly number[] {
  const counts = new Map<number, number>();
  for (const { typeHash } of rows.flatMap(({ members }) => members)) counts.set(typeHash, (counts.get(typeHash) ?? 0) + 1);
  return Array.from(counts.keys()).sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0));
}

/** Shows the classes and types of a `.vlt` file, each as a bar with its members. */
export const showSchema: Visualize = (scene) => {
  const file = scene.data.get('file');
  const classes = Array.from(file.get('classes').children, readClass);
  const types = readTypes(Array.from(file.get('types').children), file.get('members').children);
  const ranking = rankTypes([...classes, ...types]);

  return showPage(scene, (page) => {
    const colors = new Map(ranking.slice(0, page.theme.palette.length).map((hash, index) => [hash, paletteColor(page.theme, index)]));
    let y = drawLegend(page, colors, 8);
    for (const [title, rows] of [['Classes', classes], ['Types with members', types]] as const) {
      if (rows.length === 0) continue;
      page.text(`${title} (${rows.length})`, margin, y + 14, { bold: true });
      y += 28;
      for (const row of rows) {
        drawRow(page, row, colors, y);
        y += rowHeight;
      }
      y += 8;
    }
    return y;
  });
};

function drawLegend(page: Page, colors: ReadonlyMap<number, string>, top: number): number {
  let [x, y] = [margin, top];
  for (const [hash, color] of colors) {
    const name = shortTypeName(hash);
    const width = page.measure(name, { size: 12 }) + 30;
    if (x + width > page.width - margin && x > margin) [x, y] = [margin, y + 20];
    page.fill({ x, y: y + 6, width: 8, height: 8 }, color, 2);
    page.text(name, x + 13, y + 10, { size: 12, color: page.theme.muted });
    x += width;
  }
  return y + 24;
}

function drawRow(page: Page, { target, name, label, members }: Row, colors: ReadonlyMap<number, string>, y: number): void {
  const nameWidth = Math.min(180, page.width * 0.3);
  const row = { x: margin - 4, y, width: page.width - margin * 2 + 4, height: rowHeight - 2 };
  if (page.isVisible(row)) page.text(name, margin, y + rowHeight / 2 - 1, { size: 12, maxWidth: nameWidth - 10 });
  page.mark(target, row, label);
  const bar = { x: margin + nameWidth, y: y + 3, width: page.width - margin * 2 - nameWidth - 4, height: barHeight };
  drawSegments(page, members.map((member) => ({ ...member, color: colors.get(member.typeHash) ?? otherColor })), bar);
}
