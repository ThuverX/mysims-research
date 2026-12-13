import type { PatternData, PatternNode } from 'imvisualizer';
import { hex } from '../shared/hash';
import { targetOf, type Target } from '../shared/target';
import { readMedia, type Media } from './media';

/** The columns of the preview, from what the game asks for to what is heard. */
export const columns = ['Events', 'Actions', 'Containers', 'Sounds', 'Media'] as const;
type ColumnName = (typeof columns)[number];

export interface BankItem {
  readonly target: Target;
  readonly column: number;
  readonly id: number;
  readonly title: string;
  readonly label: string;
  readonly media: Media | undefined;
  /** The items that it leads to, one or more columns to the right. */
  readonly next: BankItem[];
}

const typeColumns: Readonly<Record<number, ColumnName>> = { 2: 'Sounds', 3: 'Actions', 4: 'Events', 5: 'Containers' };
const actionNames: ReadonlyMap<number, string> = new Map([[0x0403, 'Play'], [0x0103, 'Stop']]);

const createItem = (node: PatternNode, column: ColumnName, id: number, title: string, details: string, media?: Media): BankItem => ({
  target: targetOf(node),
  column: columns.indexOf(column),
  id,
  title,
  label: `${column.replace(/s$/, '')} ${hex(id)}\n${details}`,
  media,
  next: [],
});

function readMediaItems(sections: readonly PatternNode[], bytes: Uint8Array): BankItem[] {
  const data = sections.find((section) => section.get('id').value === 'DATA');
  const entries = sections.flatMap((section) => Array.from(section.find('media')?.children ?? []));
  return entries.map((entry) => {
    const [id, offset, size] = [entry.get('mediaId').number, entry.get('offset').number, entry.get('size').number];
    const start = (data?.get('size').offset ?? 0) + 4 + offset;
    const media = data && readMedia(bytes.subarray(start, start + size));
    const details = media ? `${media.codecName} · ${media.channels === 1 ? 'mono' : `${media.channels} channels`} · ${media.sampleRate} Hz` : 'Not a sound file';
    return createItem(entry, 'Media', id, hex(id), `${details}\n${size.toLocaleString('en')} bytes`, media);
  });
}

function readObjects(sections: readonly PatternNode[]): { readonly node: PatternNode; readonly item: BankItem }[] {
  const objects = sections.flatMap((section) => Array.from(section.find('hirc.objects')?.children ?? []));
  return objects.flatMap((node) => {
    const column = typeColumns[node.get('type').number];
    if (!column) return [];
    const id = node.get('id').number;
    const action = node.find('action.actionType')?.number;
    const name = action === undefined ? hex(id) : (actionNames.get(action) ?? hex(action, 4));
    const isStreamed = node.find('sound.streamType')?.number === 2;
    const details = isStreamed ? `Plays media ${node.get('sound.mediaId').displayValue} from a separate file` : `${node.size} bytes`;
    return [{ node, item: createItem(node, column, id, name, details) }];
  });
}

/** Reads everything in a bank, with the links from events to the sounds that they play. */
export function readBank(data: PatternData): BankItem[] {
  const sections = Array.from(data.get('bank.sections').children);
  const media = readMediaItems(sections, data.bytes);
  const objects = readObjects(sections);
  const itemsById = new Map(objects.map(({ item }) => [item.id, item]));
  const mediaById = new Map(media.map((item) => [item.id, item]));

  const link = (from: BankItem | undefined, to: BankItem | undefined): void => {
    if (from && to && !from.next.includes(to)) from.next.push(to);
  };
  for (const { node, item } of objects) {
    for (const action of node.find('event.actions')?.children ?? []) link(item, itemsById.get(action.number));
    link(item, itemsById.get(node.find('action.targetId')?.number ?? 0));
    link(itemsById.get(node.find('sound.node.parentId')?.number ?? 0), item);
    link(itemsById.get(node.find('container.parentId')?.number ?? 0), item);
    link(item, mediaById.get(node.find('sound.mediaId')?.number ?? 0));
  }
  return [...objects.map(({ item }) => item), ...media];
}
