import { ByteWriter } from './byteWriter.ts';
import { fnv32 } from './hash.ts';

/** Writes a small made-up vault, with names that also exist in the real one. */

interface Type {
  readonly name: string;
  readonly size: number;
  readonly members?: readonly (readonly [name: string, type: string])[];
}

const types: readonly Type[] = [
  { name: 'EA.Reflection.Bool', size: 1 },
  { name: 'EA.Reflection.Int32', size: 4 },
  { name: 'EA.Reflection.UInt32', size: 4 },
  { name: 'EA.Reflection.Float', size: 4 },
  { name: 'EA.Reflection.Text', size: 8 },
  { name: 'Attrib.Types.Vector3', size: 12, members: [['X', 'EA.Reflection.Float'], ['Y', 'EA.Reflection.Float'], ['Z', 'EA.Reflection.Float']] },
  { name: 'Attrib.CollectionKey', size: 4, members: [['Hash', 'EA.Reflection.UInt32']] },
  { name: 'MySims.AssetSpec', size: 8, members: [['Name', 'EA.Reflection.UInt32'], ['Group', 'EA.Reflection.UInt32']] },
  {
    name: 'MySims.PaintInfoEntry',
    size: 24,
    members: [['Material', 'MySims.AssetSpec'], ['PreviewMaterial', 'MySims.AssetSpec'], ['Paint', 'Attrib.CollectionKey'], ['MeshIndex', 'EA.Reflection.UInt32']],
  },
];

type Field = readonly [name: string, type: string];

interface Class {
  readonly name: string;
  readonly fields: readonly Field[];
  readonly refersTo: readonly string[];
  /** Each collection, with the collection that it inherits from and how many of the fields it sets. */
  readonly collections: readonly (readonly [name: string, parent: string | undefined, fieldCount: number])[];
}

const [vector, real, text, asset, key] = ['Attrib.Types.Vector3', 'EA.Reflection.Float', 'EA.Reflection.Text', 'MySims.AssetSpec', 'Attrib.CollectionKey'] as const;

const classes: readonly Class[] = [
  {
    name: 'character',
    fields: [['FullName', text], ['ShortName', text], ['VoxGroup', text], ['HeadModel', asset], ['BodyModel', asset], ['Rig', asset], ['ScriptName', text]],
    refersTo: ['cas_asset', 'reward'],
    collections: [['default', undefined, 7], ['buddy', 'default', 5], ['lyndsay', 'default', 5], ['king_roland', 'default', 4], ['princess_butter', 'default', 4], ['dr_f', 'default', 3]],
  },
  {
    name: 'world',
    fields: [['Model', asset], ['Position', vector], ['Orientation', vector], ['CharacterMapName', text], ['SafeStartPosition', vector], ['Camera', key], ['InteriorWorld', 'EA.Reflection.Bool']],
    refersTo: ['camera', 'portal'],
    collections: [['island_capital', undefined, 7], ['island_cowboy', 'island_capital', 5], ['island_academy', 'island_capital', 6]],
  },
  {
    name: 'camera',
    fields: [['FOV', real], ['InitialZoom', real], ['TargetHeight', real], ['ZoomMinDistance', real], ['ZoomMaxDistance', real], ['TiltAngleMinZoom', real], ['TiltAngleMaxZoom', real]],
    refersTo: ['world'],
    collections: [['camera_default', undefined, 7], ['camera_indoor', 'camera_default', 3]],
  },
  {
    name: 'portal',
    fields: [['Position', vector], ['ConnectedWorld', key], ['ConnectedPortal', key]],
    refersTo: ['world'],
    collections: [['portal_dock', undefined, 3], ['portal_castle', 'portal_dock', 2], ['portal_saloon', 'portal_dock', 2], ['portal_lab', 'portal_dock', 2]],
  },
  {
    name: 'reward',
    fields: [['RewardDialogTitle', text], ['RewardDialogMessage', text], ['RelationshipCharacter', key], ['RelationshipPoints', 'EA.Reflection.Int32']],
    refersTo: ['character'],
    collections: [['reward_fishing', undefined, 4], ['reward_mining', 'reward_fishing', 2], ['reward_dance', 'reward_fishing', 3]],
  },
];

const texts = ['Buddy', 'Lyndsay', 'King Roland', 'Princess Butter', 'A shiny new fishing rod!', 'scripts/characters/buddy.lua', 'island_map_capital'] as const;

function findType(name: string): { readonly index: number; readonly size: number } {
  const index = types.findIndex((type) => type.name === name);
  const type = types[index];
  if (!type) throw new Error(`There is no type ${name}`);
  return { index, size: type.size };
}

/** The `.vlt` file. */
export function createSchema(): Uint8Array {
  const body = new ByteWriter();
  for (const { name, size, members = [] } of types) {
    body.u32(fnv32(name)).u16(size, 0, Math.min(size, 4), members.length).zeros(28);
  }
  for (const { members = [] } of types) {
    body.u32(...members.map(([name]) => fnv32(name)));
    body.u16(...members.map(([, type]) => findType(type).index));
    body.u16(...members.map(() => 1));
  }
  body.zeros(classes.length * 8);
  for (const { name, fields, refersTo } of classes) {
    body.u32(fnv32(name), 0).u16(fields.length, 0).zeros(28);
    for (const [fieldName, type] of fields) {
      const { index, size } = findType(type);
      body.u32(fnv32(fieldName), fnv32(type)).u16(size, size > 4 ? 0x204 : 0x4, 1, 4, index).zeros(14);
    }
    for (const other of refersTo) body.u32(fnv32('AttribClass'), fnv32(other));
  }
  const bytes = body.finish();
  return new ByteWriter().u32(1).text('TLAV').u32(3, bytes.length, classes.length, types.length).zeros(16).u8(...bytes).finish();
}

/** The `.bin` file. */
export function createCollections(): Uint8Array {
  const collections = classes.flatMap((owner) => owner.collections.map((collection) => ({ owner, collection })));
  const strings = [...collections.map(({ collection: [name] }) => name), ...texts];
  const writer = new ByteWriter().u32(1).text('NIBV').u32(5, collections.length, 0, 0, 0, 0, strings.length).padTo(0x144);

  for (const { owner, collection: [name, parent, fieldCount] } of collections) {
    const fields = owner.fields.slice(0, fieldCount);
    const data = new ByteWriter();
    const entries = new ByteWriter();
    for (const [fieldName, type] of fields) {
      const { size } = findType(type);
      // Small values are in the entry itself. Larger ones are in the data, and the entry says where.
      if (size <= 4) entries.u32(fnv32(fieldName), 1);
      else {
        entries.u32(fnv32(fieldName), data.length);
        data.u8(...Array.from({ length: size }, (_, index) => (index * 37 + fieldName.length * 11) & 0xff));
      }
    }
    writer.u32(fnv32(name), fnv32('attribdb'), fnv32(owner.name), parent === undefined ? 0 : fnv32(parent));
    writer.u16(0, 0).u32(0).u16(0, 0, fields.length, fields.length, data.length, data.length);
    writer.u8(...entries.finish(), ...data.finish());
  }

  let offset = 0;
  for (const string of strings) {
    writer.u32(fnv32(string), offset);
    offset += string.length + 1;
  }
  for (const string of strings) writer.text(string, string.length + 1);
  return writer.finish();
}

