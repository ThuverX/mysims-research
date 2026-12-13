import type { PatternData, PatternNode } from 'imvisualizer';
import { fnv32 } from '../shared/hash';
import { unpackOodle1 } from './oodle1';

/** The member types that are used here, see the Types part of the Granny page. */
const memberType = {
  inline: 1,
  reference: 2,
  arrayOfStructs: 3,
  arrayOfReferences: 4,
  variant: 5,
  variantArray: 7,
  text: 8,
  transform: 9,
} as const;

/** The size in bytes of each member type that always has the same size. */
const memberSizes: Readonly<Record<number, number>> = {
  2: 4,
  3: 8,
  4: 8,
  5: 8,
  7: 12,
  8: 4,
  9: 68,
  10: 4,
  11: 1,
  12: 1,
  13: 1,
  14: 1,
  15: 2,
  16: 2,
  17: 2,
  18: 2,
  19: 4,
  20: 4,
  21: 2,
  22: 0,
};

const memberRecordSize = 32;
const compression = { none: 0, oodle1: 2 } as const;

interface Member {
  readonly type: number;
  readonly nameAt: number;
  readonly definition: number | undefined;
  readonly count: number;
  /** From the start of the struct. */
  readonly offset: number;
}

/** The data of a Granny file. It describes its own structure, so everything is found by name. */
export class GrannyFile {
  readonly root: GrannyObject;
  /** The unpacked data of the only section. */
  readonly bytes: Uint8Array;
  /** The bytes in the file, when they are not compressed. Each one is an entry of this array. */
  readonly storedBytes: PatternNode | undefined;
  /** Where each pointer points. Pointers that are not in here are null. */
  private readonly targets = new Map<number, number>();
  private readonly layouts = new Map<number, { readonly members: readonly Member[]; readonly size: number }>();
  private readonly view: DataView;

  constructor(data: PatternData) {
    if (data.get('header.sectionCount').number !== 1) throw new Error('Only files with one section can be shown');

    const section = data.get('sections[0]');
    const stored = section.get('data');
    const storedBytes = data.bytes.subarray(stored.offset, stored.offset + stored.size);
    const compressionKind = section.get('compression').number;

    if (compressionKind === compression.none) {
      this.bytes = storedBytes;
      this.storedBytes = stored;
    } else if (compressionKind === compression.oodle1) {
      const unpackedSize = section.get('unpackedSize').number;
      this.bytes = unpackOodle1(
        storedBytes,
        [section.get('firstStop').number, section.get('secondStop').number, unpackedSize],
        unpackedSize,
      );
    } else {
      throw new Error('This kind of compression is not supported');
    }

    this.view = new DataView(this.bytes.buffer, this.bytes.byteOffset, this.bytes.byteLength);
    for (const relocation of section.get('relocations').children) {
      this.targets.set(relocation.get('offset').number, relocation.get('target.offset').number);
    }
    this.root = new GrannyObject(
      this,
      data.get('header.rootType.offset').number,
      data.get('header.rootObject.offset').number,
    );
  }

  pointer(offset: number): number | undefined {
    return this.targets.get(offset);
  }

  uint32 = (offset: number): number => this.view.getUint32(offset, true);

  /** Reads one value of a number type. */
  number(type: number, offset: number): number {
    switch (type) {
      case 10:
        return this.view.getFloat32(offset, true);
      case 11:
      case 13:
        return this.view.getInt8(offset);
      case 12:
      case 14:
        return this.view.getUint8(offset);
      case 15:
      case 17:
        return this.view.getInt16(offset, true);
      case 16:
      case 18:
        return this.view.getUint16(offset, true);
      case 19:
        return this.view.getInt32(offset, true);
      case 20:
        return this.view.getUint32(offset, true);
      default:
        throw new Error(`A member of type ${type} is not a number`);
    }
  }

  /** Text up to the next NUL. */
  text(offset: number): string {
    const end = this.bytes.indexOf(0, offset);
    return new TextDecoder().decode(this.bytes.subarray(offset, end < 0 ? undefined : end));
  }

  /** A string, or its hash in the files that only store that. */
  textOrHash(offset: number): string | number | undefined {
    const target = this.pointer(offset);
    if (target !== undefined) return this.text(target);
    return this.uint32(offset) || undefined;
  }

  layout(definition: number): { readonly members: readonly Member[]; readonly size: number } {
    const cachedLayout = this.layouts.get(definition);
    if (cachedLayout) return cachedLayout;

    const members: Member[] = [];
    let size = 0;
    for (let recordOffset = definition; this.uint32(recordOffset) !== 0; recordOffset += memberRecordSize) {
      const type = this.uint32(recordOffset);
      const memberDefinition = this.pointer(recordOffset + 8);
      const count = this.uint32(recordOffset + 12) || 1;
      members.push({ type, nameAt: recordOffset + 4, definition: memberDefinition, count, offset: size });

      const elementSize = type === memberType.inline && memberDefinition !== undefined
        ? this.layout(memberDefinition).size
        : memberSizes[type];
      if (elementSize === undefined) throw new Error('The types in this file could not be read');
      size += elementSize * count;
    }

    const layout = { members, size };
    this.layouts.set(definition, layout);
    return layout;
  }
}

/** A struct in a Granny file. */
export class GrannyObject {
  constructor(
    private readonly file: GrannyFile,
    private readonly definition: number,
    readonly offset: number,
  ) {}

  get size(): number {
    return this.file.layout(this.definition).size;
  }

  get members(): readonly Member[] {
    return this.file.layout(this.definition).members;
  }

  /** The struct that a member holds or points at. */
  object(name: string): GrannyObject | undefined {
    const member = this.find(name);
    return member && this.objectOf(member);
  }

  objectOf({ type, definition, offset }: Member): GrannyObject | undefined {
    const memberOffset = this.offset + offset;
    if (type === memberType.inline) return this.create(definition, memberOffset);
    if (type === memberType.reference) return this.create(definition, this.file.pointer(memberOffset));
    if (type === memberType.variant) return this.create(this.file.pointer(memberOffset), this.file.pointer(memberOffset + 4));
    return undefined;
  }

  /** All structs in an array. */
  list(name: string): GrannyObject[] {
    const member = this.find(name);
    return member ? this.entriesOf(member) : [];
  }

  entriesOf({ type, definition, offset }: Member): GrannyObject[] {
    const memberOffset = this.offset + offset;
    const isVariant = type === memberType.variantArray;
    if (!isVariant && type !== memberType.arrayOfStructs && type !== memberType.arrayOfReferences) return [];

    const countOffset = isVariant ? memberOffset + 4 : memberOffset;
    const entryDefinition = isVariant ? this.file.pointer(memberOffset) : definition;
    const arrayOffset = this.file.pointer(countOffset + 4);
    if (arrayOffset === undefined || entryDefinition === undefined) return [];

    const { size } = this.file.layout(entryDefinition);
    const entries = Array.from({ length: this.file.uint32(countOffset) }, (_, index) =>
      type === memberType.arrayOfReferences
        ? this.create(entryDefinition, this.file.pointer(arrayOffset + index * 4))
        : this.create(entryDefinition, arrayOffset + index * size),
    );
    return entries.filter((entry) => entry !== undefined);
  }

  /** The numbers of a member, or of an array with one number per entry. */
  numbers(name: string): number[] {
    const member = this.find(name);
    if (!member) return [];
    if (member.type === memberType.arrayOfStructs) return this.entriesOf(member).map((entry) => entry.firstNumber);
    return Array.from({ length: member.count }, (_, index) => {
      const size = memberSizes[member.type] ?? 0;
      return this.file.number(member.type, this.offset + member.offset + index * size);
    });
  }

  /** The text of a string member, or its hash. */
  text(name: string): string | number | undefined {
    const member = this.find(name);
    return member?.type === memberType.text ? this.file.textOrHash(this.offset + member.offset) : undefined;
  }

  /** Where a transform member starts. */
  transformAt(name: string): number | undefined {
    const member = this.find(name);
    return member?.type === memberType.transform ? this.offset + member.offset : undefined;
  }

  private get firstNumber(): number {
    const first = this.members[0];
    return first ? this.file.number(first.type, this.offset + first.offset) : 0;
  }

  private create(definition: number | undefined, offset: number | undefined): GrannyObject | undefined {
    return definition === undefined || offset === undefined ? undefined : new GrannyObject(this.file, definition, offset);
  }

  private find(name: string): Member | undefined {
    const hash = fnv32(name.toLowerCase());
    return this.members.find(({ nameAt }) => {
      const found = this.file.textOrHash(nameAt);
      return found === name || found === hash;
    });
  }
}
