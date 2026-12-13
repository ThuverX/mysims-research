import { ByteWriter } from './byteWriter.ts';
import { fnv32, fnv64 } from './hash.ts';

/** Writes a made-up package. The files in it have the right sizes, but are empty. */

const types = {
  WindowsModel: 0xb359c791, Material: 0x01d0e75d, MaterialSet: 0x02019972, dds: 0x00b2d882, rig: 0x8eaf13de, clip: 0x6b20c4f3,
  LuaScript: 0x474999b4, xml: 0xdc37e964, FootPrintSet: 0x2c81b60a, Physics: 0xd5988020, KeyNameMap: 0x0166038c,
} as const;

interface PackedFile {
  readonly type: number;
  readonly name: string;
  readonly size: number;
  readonly unpackedSize: number;
}

const objects = ['bench', 'ticketmachine', 'fountain', 'lamppost', 'stove', 'bookcase', 'arcade', 'piano', 'sofa', 'mailbox'] as const;
const headerSize = 96;

function listFiles(): PackedFile[] {
  const files = objects.flatMap((name, index): PackedFile[] => {
    const scale = 1 + ((index * 7) % 5) * 0.6;
    const packed = (type: number, size: number, ratio: number): PackedFile => {
      const unpackedSize = Math.round(size * scale);
      return { type, name, size: Math.round(unpackedSize * ratio), unpackedSize };
    };
    return [
      packed(types.WindowsModel, 1500, 1),
      packed(types.dds, 2800, 0.6),
      packed(types.Material, 220, 1),
      packed(types.MaterialSet, 60, 1),
      ...(index % 2 === 0 ? [packed(types.FootPrintSet, 90, 1), packed(types.Physics, 420, 1)] : []),
      ...(index % 3 === 0 ? [packed(types.rig, 700, 1), packed(types.clip, 900, 1), packed(types.LuaScript, 350, 1)] : [packed(types.xml, 260, 0.7)]),
    ];
  });
  return [...files, { type: types.KeyNameMap, name: 'names', size: 360, unpackedSize: 360 }];
}

export function createPackage(): Uint8Array {
  const files = listFiles();
  const indexOffset = headerSize + files.reduce((sum, { size }) => sum + size, 0);
  const entrySize = 32;
  const writer = new ByteWriter();
  writer.text('DBPF').u32(2, 0).zeros(20);
  // Index version 0.3 has a compression field in every entry.
  writer.u32(0, files.length, 0, 4 + files.length * entrySize).zeros(12).u32(3, indexOffset).padTo(indexOffset);
  writer.u32(0);
  let offset = headerSize;
  for (const { type, name, size, unpackedSize } of files) {
    const instance = fnv64(name);
    writer.u32(type, fnv32(name), Number(instance >> 32n), Number(instance & 0xffffffffn));
    writer.u32(offset, (size | 0x80000000) >>> 0, unpackedSize).u16(size === unpackedSize ? 0 : 0xffff, 1);
    offset += size;
  }
  return writer.finish();
}

export function createKeyNameMap(): Uint8Array {
  const writer = new ByteWriter().u32(1, objects.length);
  for (const name of objects) writer.u64(fnv64(name)).u32(name.length).text(name);
  return writer.finish();
}
