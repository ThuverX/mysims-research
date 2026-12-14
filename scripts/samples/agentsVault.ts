import { ByteWriter } from './byteWriter.ts';
import { fnv32, fnv64 } from './hash.ts';

/**
 * Writes a small made-up vault in MySims Agents' layout: big-endian, with the Wii's shorter records and the three
 * name tables. The class, field and type names exist in the real vault, but every collection and value is invented.
 */

interface Type {
  readonly name: string;
  readonly size: number;
  readonly members?: readonly (readonly [name: string, type: string])[];
}

const types: readonly Type[] = [
  { name: 'EA.Reflection.UInt32', size: 4 },
  { name: 'EA.Reflection.UInt64', size: 8 },
  { name: 'EA.Reflection.Text', size: 4 },
  { name: 'MySims.CollectionKey', size: 4, members: [['mKey', 'EA.Reflection.UInt32']] },
  { name: 'MySims.RefSpec', size: 8, members: [['mClassKey', 'EA.Reflection.UInt32'], ['mCollectionKey', 'EA.Reflection.UInt32']] },
  { name: 'MySims.AssetSpec64', size: 8, members: [['mAssetKey', 'EA.Reflection.UInt64']] },
  { name: 'MySims.HALString', size: 4, members: [['mKey', 'EA.Reflection.UInt32']] },
];

const [text, key, asset, label] = ['EA.Reflection.Text', 'MySims.CollectionKey', 'MySims.AssetSpec64', 'MySims.HALString'] as const;

/** A value for a field: a text, the name of a collection, a resource name, or a text id. */
type Value = string | number;

interface Class {
  readonly name: string;
  readonly fields: readonly (readonly [name: string, type: string])[];
  readonly refersTo: readonly string[];
  /** Each collection, with the collection that it inherits from and the values that it sets. */
  readonly collections: readonly (readonly [name: string, parent: string | undefined, values: Readonly<Record<string, Value>>])[];
}

const classes: readonly Class[] = [
  {
    name: 'level',
    fields: [['PackageName', text], ['StartWorld', key]],
    refersTo: ['Location'],
    collections: [
      ['level_mainstreet', undefined, { PackageName: 'mainstreet', StartWorld: 'mainstreet_plaza' }],
      ['level_zoe', 'level_mainstreet', { PackageName: 'zoe', StartWorld: 'zoe_foyer' }],
    ],
  },
  {
    name: 'Location',
    fields: [['Model', asset], ['LocationName', label], ['ScriptName', text]],
    refersTo: ['level'],
    collections: [
      ['mainstreet_plaza', undefined, { Model: 'LVL-Example_Plaza', LocationName: 101, ScriptName: 'Location' }],
      ['zoe_foyer', 'mainstreet_plaza', { Model: 'LVL_Example_Foyer', LocationName: 102 }],
      ['zoe_kitchen', 'mainstreet_plaza', { Model: 'LVL_Example_Kitchen', LocationName: 103 }],
    ],
  },
  {
    name: 'Character',
    fields: [['HeadModel', asset], ['BodyModel', asset], ['Rig', asset], ['FullName', label], ['ScriptName', text]],
    refersTo: ['Location'],
    collections: [
      ['default', undefined, { HeadModel: 'example_head', BodyModel: 'example_body', Rig: 'example_rig', FullName: 200, ScriptName: 'Character' }],
      ['buddy', 'default', { HeadModel: 'example_head_buddy', FullName: 201 }],
      ['elmira', 'default', { HeadModel: 'example_head_elmira', BodyModel: 'example_body_elmira', FullName: 202 }],
    ],
  },
];

/** Lines of dialogue. Their real hash is unknown, so these get made-up ones. */
const lines = ['hello there!', 'where did i put my magnifying glass?', 'case closed.'] as const;

const typeIndex = (name: string): number => {
  const index = types.findIndex((type) => type.name === name);
  if (index < 0) throw new Error(`There is no type ${name}`);
  return index;
};
const sizeOf = (name: string): number => types[typeIndex(name)]?.size ?? 0;

/** The `.vlt` file. */
export function createAgentsSchema(): Uint8Array {
  const body = new ByteWriter(true);
  for (const { name, size, members = [] } of types) body.u32(fnv32(name)).u16(size, 0, Math.min(size, 4), members.length).zeros(12);
  for (const { members = [] } of types) {
    body.u32(...members.map(([name]) => fnv32(name)));
    body.u16(...members.map(([, type]) => typeIndex(type)));
    body.u16(...members.map(() => 1));
  }
  body.zeros(classes.length * 4);
  for (const { name, fields, refersTo } of classes) {
    body.u32(fnv32(name), 0).u16(fields.length, 0).zeros(20);
    for (const [fieldName, type] of fields) {
      // 0x0008 is INHERITABLE in Agents.
      body.u32(fnv32(fieldName), fnv32(type)).u16(sizeOf(type), 0x8, 1, typeIndex(type), 0).zeros(6);
    }
    for (const other of refersTo) body.u32(fnv32('AttribClass'), fnv32(other));
  }
  const bytes = body.finish();
  return new ByteWriter(true).u32(1).text('VALT').u32(3, bytes.length, classes.length, types.length).zeros(16).u8(...bytes).finish();
}

/** FNV-1 with 32 bits over the text as it is, which is how texts are found in the string table. */
const fnv32Exact = (value: string): number =>
  new TextEncoder().encode(value).reduce((hash, byte) => (Math.imul(hash, 0x01000193) ^ byte) >>> 0, 0x811c9dc5);

/** A table of NUL-terminated texts: the index, and the text that it points into. */
function textTable(entries: readonly (readonly [hash: number | bigint, text: string])[], wide: boolean): { index: ByteWriter; text: ByteWriter } {
  const index = new ByteWriter(true);
  const textWriter = new ByteWriter(true);
  for (const [hash, value] of entries) {
    if (wide) index.u64(hash, textWriter.length);
    else index.u32(Number(hash), textWriter.length);
    textWriter.text(value, value.length + 1);
  }
  return { index, text: textWriter };
}

/** The `.bin` file. */
export function createAgentsCollections(): Uint8Array {
  const collections = classes.flatMap((owner) => owner.collections.map((collection) => ({ owner, collection })));
  const texts = new Set<string>();
  const files = new Set<string>();
  const body = new ByteWriter(true);

  for (const { owner, collection: [name, parent, values] } of collections) {
    const entries = new ByteWriter(true);
    const data = new ByteWriter(true);
    let count = 0;
    for (const [fieldName, type] of owner.fields) {
      const value = values[fieldName];
      if (value === undefined) continue;
      count++;
      if (type === asset) {
        // Values over 4 bytes are in the data, and the entry holds their offset.
        files.add(String(value));
        entries.u32(fnv32(fieldName), data.length);
        data.u64(fnv64(String(value)));
      } else if (type === text) {
        texts.add(String(value));
        entries.u32(fnv32(fieldName), fnv32Exact(String(value)));
      } else if (type === key) {
        entries.u32(fnv32(fieldName), fnv32(String(value)));
      } else {
        entries.u32(fnv32(fieldName), Number(value));
      }
    }
    body.u32(fnv32(name), fnv32(owner.name), parent === undefined ? 0 : fnv32(parent)).u16(0, 0);
    body.u8(...new Array<number>(8).fill(0xff)).u16(count, count, data.length, data.length);
    body.u8(...entries.finish(), ...data.finish());
  }

  const names = [
    ...types.flatMap(({ name, members = [] }) => [name, ...members.map(([member]) => member)]),
    ...classes.flatMap(({ name, fields, collections: list }) => [name, ...fields.map(([field]) => field), ...list.map(([collection]) => collection)]),
  ];
  const strings = textTable([...texts].map((value) => [fnv32Exact(value), value]), false);
  const nameTable = textTable(['', ...new Set(names)].map((value) => [value === '' ? 0 : fnv32(value), value]), false);
  const lineTable = textTable(lines.map((value, index) => [0x10000000 + index, value]), false);
  const fileTable = textTable([...files].map((value) => [fnv64(value), value]), true);

  const header = new ByteWriter(true).u32(1).text('VBIN').u32(5, collections.length, strings.text.length, 0, nameTable.text.length, 0);
  header.u32(texts.size, 0, nameTable.index.length / 8, 0, fileTable.text.length, files.size, lineTable.text.length, lines.length).padTo(0x150);
  const parts = [header, body, strings.index, strings.text, nameTable.index, nameTable.text, lineTable.index, lineTable.text, fileTable.index, fileTable.text];
  return Uint8Array.from(parts.flatMap((part) => [...part.finish()]));
}
