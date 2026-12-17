import { ByteWriter } from './byteWriter.ts';
import { fnv32 } from './hash.ts';

/** Writes made-up examples of the formats that are only a few structures. */

/** The vertex keys of a model that moves with a rig. */
export const createVertexKeys = (): Uint8Array =>
  new ByteWriter().u32(0).u8(2, 0, 0).u32(12).u8(2, 1, 0).u32(24).u8(1, 2, 0).u32(32).u8(4, 3, 0).u32(36).u8(2, 4, 0).finish();

/** The first key from the Examples table. */
export const createResourceKey = (): Uint8Array => new ByteWriter().u64(1).u32(0xb359c791, 0x2c593b57).finish();

const texts: Readonly<Record<string, string>> = {
  UI_PLAY: 'Play',
  UI_OPTIONS: 'Options',
  UI_QUIT: 'Quit to desktop',
  BENCH_NAME: 'Park Bench',
  BENCH_DESCRIPTION: 'A comfy place to sit and watch the town go by.',
  FISH_CAUGHT: 'You caught something shiny!',
  GREETING: 'Welcome to town!\nTake a look around.',
  SAVE_WARNING: 'Please do not turn off the power while saving.',
};

export function createStr(): Uint8Array {
  const entries = Object.entries(texts);
  const writer = new ByteWriter().u32(1, entries.length);
  for (const [name, text] of entries) writer.u32(fnv32(name), text.length).text(text).u8(0);
  return writer.finish();
}

interface Element {
  readonly name: string;
  readonly text?: string;
  readonly children?: readonly Element[];
}

const xmlDocument: Element = {
  name: 'Object',
  children: [
    { name: 'Name', text: 'bench' },
    { name: 'Model', text: 'forest_bench' },
    { name: 'Slots', children: [
      { name: 'Slot', children: [{ name: 'Name', text: 'Sit' }, { name: 'Position', text: '-0.5, 0.4, 0' }] },
      { name: 'Slot', children: [{ name: 'Name', text: 'Sit' }, { name: 'Position', text: '0.5, 0.4, 0' }] },
    ] },
    { name: 'Script', text: 'Bench.lua' },
  ],
};

export function createXmb(): Uint8Array {
  const names = new ByteWriter();
  const known = new Map<string, number>();
  const textOffset = (text: string | undefined): number => {
    if (text === undefined) return 0xffffffff;
    const offset = known.get(text) ?? names.length;
    if (!known.has(text)) names.text(text, text.length + 1);
    known.set(text, offset);
    return offset;
  };
  const nodes = new ByteWriter();
  /** Writes elements next to each other from the last to the first, so that each one can point at the next. */
  const write = (elements: readonly Element[]): number =>
    elements.reduceRight((neighbour, { name, text, children = [] }) => {
      const child = write(children);
      const offset = nodes.length;
      nodes.u32(textOffset(name), textOffset(text), neighbour, child).zeros(4);
      return offset;
    }, 0xffffffff);
  const root = write([xmlDocument]);
  return new ByteWriter().text('XMB\0').u32(names.length, nodes.length, root).u8(...names.finish(), ...nodes.finish()).finish();
}

const agentsTexts: readonly (readonly [key: string, text: string, flags: number])[] = [
  ['CASE_SOLVED_TITLE', 'case solved!', 0],
  ['CASE_NEW_TITLE', 'a new case', 0],
  ['CLUE_BENCH_EXAMINE', 'someone carved $playername$ into this bench.', 8],
  ['CLUE_CAFE_EXAMINE', 'the café is closed. the door is still warm.', 8],
  ['HQ_WELCOME', 'welcome back to headquarters, agent.', 32],
  ['HQ_MAP_NAME', 'city map', 0],
];

/** Sorts names the way Agents' key tables are sorted: ignoring case, with `_` before anything else. */
const byKeyName = (left: string, right: string): number => {
  const key = (name: string): string => name.toLowerCase().replaceAll('_', '\u0001');
  return key(left) < key(right) ? -1 : key(left) > key(right) ? 1 : 0;
};

/** A made-up Agents language file (STGS), big-endian, with its keys. */
export function createStgs(): Uint8Array {
  const encoder = new TextEncoder();
  const byId = agentsTexts.map(([key, text]) => ({ id: fnv32(key), text })).sort((left, right) => left.id - right.id);
  const table = new ByteWriter(true);
  const text = new ByteWriter(true);
  for (const { id, text: string } of byId) {
    table.u32(id, text.length);
    text.u8(...encoder.encode(string), 0);
  }
  const keys = new ByteWriter(true);
  const names = new ByteWriter(true);
  for (const [key, , flags] of [...agentsTexts].sort(([left], [right]) => byKeyName(left, right))) {
    keys.u32(names.length, flags);
    names.text(key, key.length + 1);
  }
  return new ByteWriter(true)
    .text('STGS').u32(5, byId.length, text.length)
    .u8(...table.finish(), ...text.finish(), ...keys.finish(), ...names.finish())
    .finish();
}
