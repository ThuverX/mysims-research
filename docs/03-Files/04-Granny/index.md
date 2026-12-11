# Granny

All three games use [Granny 2](https://www.radgametools.com/granny.html) for their skeletons and
animations. Granny is a middleware by RAD Game Tools, and its files normally use the `.gr2`
extension. The games give them their own extensions instead:

- [Rig](./01-Rig.md) (`.rig`) is a skeleton.
- [Clip](./02-Clip.mdx) (`.clip`) is an animation. Clips also hold events, like changing the face
  or playing a sound.

| | Rig | Clip |
|---|---|---|
| Type id | `0x8EAF13DE` (`0x4672E5BD` in Agents) | `0x6B20C4F3` (`0xD6BEDA43` in Agents) |
| MySims, PC | 78 | 1,104 |
| Kingdom, PC | 49 | 1,344 |
| MySims, Wii | 276 | 1,045 |
| Kingdom, Wii | 290 | 8,556 |
| Agents, Wii | 130 | 4,083 |

On PC these are loose files in `GameData`, for example `GameData/Characters/skeleton-rig.rig`. On
the Wii they are stored inside the [packages](../01-DBPF.mdx).

| | MySims | Kingdom and Agents |
|---|---|---|
| Granny version | 6 | 7 |
| Compression | Oodle1 on every file | Oodle1 on rigs, none on Kingdom's PC clips |
| Strings | Pointers to text | [FNV](../../05-FNV.md) hashes, the text isn't in the file |
| Byte order | Little-endian, also on the Wii | Little-endian on the PC, big-endian on the Wii |

Granny isn't specific to these games, so a lot of this page also applies to other games that use
it. The layout here is based on [LSLib](https://github.com/Norbyte/lslib)'s GR2 reader
(`LSLib/Granny/GR2`). All the files in these games use 32-bit pointers.

## File

A file starts with a header and a table of sections. After that comes the data of each section,
and a list of relocations for each section.

Granny files describe themselves. Besides the data, the file also contains the types of that data:
the header points at a root type and a root object, and the root object is read using the root
type. Every struct you find from there also has its type in the file. This means you can read the
whole file without knowing what a skeleton or an animation looks like.

Every file in these games has just one section. The order of the parts is different per game:

- MySims: header, relocations, marshalling, data.
- Kingdom: header, data, relocations (padded to 4 bytes), marshalling.

### Magic

| Bytes | Meaning |
|---|---|
| `b8 67 b0 ca f8 6d b1 0f 84 72 8c 7e 5e 19 00 1e` | Little-endian, version 6 (MySims) |
| `29 de 6c c0 ba a4 53 2b 25 f5 b7 a5 f6 66 e2 ee` | Little-endian, version 7 (Kingdom) |
| `b5 95 11 0e 4b b5 a5 6a 50 28 28 eb 04 b3 78 25` | Big-endian, version 7 (Kingdom and Agents on the Wii) |

Every word after the magic is in the file's byte order.

### Header

| Offset | Type | Name | Notes |
|---|---|---|---|
| 0x00 | u8[16] | magic | See [Magic](#magic) |
| 0x10 | u32 | headerSize | The header and the section table: 132 in version 6, 148 in version 7 |
| 0x14 | u32 | format | `0` |
| 0x18 | u32[2] | reserved | `0` |
| 0x20 | u32 | version | `6` or `7` |
| 0x24 | u32 | fileSize | The file's size |
| 0x28 | u32 | crc | Not a plain CRC-32 of the data |
| 0x2C | u32 | sectionTableOffset | From 0x20 |
| 0x30 | u32 | sectionCount | `1` |
| 0x34 | Reference | rootType | The root type's member definitions |
| 0x3C | Reference | rootObject | The root struct, at the start of section 0 |
| 0x44 | u32 | typeTag | `0x80000015` in MySims, `0x80000026` in Kingdom |
| 0x48 | u32[4] | extraTags | `0` |
| 0x58 | u32[4] | | Version 7 only, `0` |

A `Reference` is two u32s: a section number, and an offset into that section after it has been
unpacked.

### Section (44 bytes)

| Offset | Type | Name | Notes |
|---|---|---|---|
| 0x00 | u32 | compression | `0` none, `1` Oodle0 (never used), `2` [Oodle1](#oodle1) |
| 0x04 | u32 | dataOffset | From the start of the file |
| 0x08 | u32 | dataSize | As stored |
| 0x0C | u32 | unpackedSize | |
| 0x10 | u32 | alignment | `4` |
| 0x14 | u32 | firstStop | Oodle1: the output size where its first stream ends |
| 0x18 | u32 | secondStop | Oodle1: where its second stream ends |
| 0x1C | u32 | relocationOffset | From the start of the file |
| 0x20 | u32 | relocationCount | |
| 0x24 | u32 | marshallingOffset | From the start of the file |
| 0x28 | u32 | marshallingCount | |

Relocations and marshalling records are never compressed.

### Relocation (12 bytes)

| Offset | Type | Name | Notes |
|---|---|---|---|
| 0x00 | u32 | offset | A pointer slot in this section |
| 0x04 | Reference | target | What the pointer points at |

Relocations are how pointers work in Granny. If there's no relocation for a pointer, it's null,
even when it isn't zero. The exporter left old memory addresses in a lot of these, so don't trust
a pointer without a relocation.

### Marshalling (16 bytes)

| Offset | Type | Name | Notes |
|---|---|---|---|
| 0x00 | u32 | count | How many objects |
| 0x04 | u32 | offset | Where they start in this section |
| 0x08 | Reference | type | Their type |

Marshalling records point out objects that also have 1- or 2-byte values in them. This is needed
when swapping the byte order, since those values can't be swapped as 4-byte words. All PC clips
have some, but the rigs and the Wii files don't have any.

## Types

A type is a list of member definitions, which ends with a member of type 0.

| Offset | Type | Name | Notes |
|---|---|---|---|
| 0x00 | u32 | type | See below. `0` ends the list |
| 0x04 | ptr | name | A string, see [Strings](#strings) |
| 0x08 | ptr | definition | The member's own type, for references and inline structs |
| 0x0C | u32 | arraySize | `0` for one value, else an inline array of that many |
| 0x10 | u32[3] | extra | |
| 0x1C | u32 | | |

| Type | Name | Size | Stored as |
|---|---|---|---|
| 1 | Inline | the struct's | The struct, in place |
| 2 | Reference | 4 | A pointer to a struct of the member's type |
| 3 | ReferenceToArray | 8 | u32 count, a pointer to `count` structs back to back |
| 4 | ArrayOfReferences | 8 | u32 count, a pointer to `count` pointers to structs |
| 5 | VariantReference | 8 | A pointer to a type, a pointer to a struct of that type |
| 7 | ReferenceToVariantArray | 12 | A pointer to a type, u32 count, a pointer to `count` structs |
| 8 | String | 4 | See [Strings](#strings) |
| 9 | Transform | 68 | See [Transform](#transform) |
| 10 | Real32 | 4 | f32 |
| 11 | Int8 | 1 | s8 |
| 12 | UInt8 | 1 | u8 |
| 13 | BinormalInt8 | 1 | s8 |
| 14 | NormalUInt8 | 1 | u8 |
| 15 | Int16 | 2 | s16 |
| 16 | UInt16 | 2 | u16 |
| 17 | BinormalInt16 | 2 | s16 |
| 18 | NormalUInt16 | 2 | u16 |
| 19 | Int32 | 4 | s32 |
| 20 | UInt32 | 4 | u32 |
| 21 | Real16 | 2 | An IEEE half float |
| 22 | EmptyReference | 0 | Nothing |

Type 6 isn't used by any of the games. The sizes are for one value, so a member with an
`arraySize` takes up that many times the size.

### Transform

| Offset | Type | Name | Notes |
|---|---|---|---|
| 0x00 | u32 | flags | `0x01` position, `0x02` orientation, `0x04` scale/shear |
| 0x04 | f32[3] | position | |
| 0x10 | f32[4] | orientation | A quaternion: x, y, z, w |
| 0x20 | f32[9] | scaleShear | A 3 × 3 matrix, row by row |

If a part's flag isn't set, ignore its values and use the identity instead.

Granny uses row vectors, so a bone's transforms are combined as
`local = scaleShear × rotation × translation` and `world = local × parentWorld`. If you use column
vectors, that becomes `world = parentWorld × T × R × S`.

### Strings

In MySims (version 6) a string is a pointer to the text, ending with a NUL.

Kingdom and Agents (version 7) store most strings as an [FNV32](../../05-FNV.md) hash instead, of
the lowercased text. You can tell because there's no relocation for it. A `0` means there is no
string. The member names in the types are hashed too, so the files don't contain any names at all.
Luckily these are Granny's standard names, so they can be found by hashing the names in MySims'
files and in LSLib.
Bone names can be found in the rigs, see [Rig](./01-Rig.md#bone-names).

## Wii

The MySims Wii files are exactly the same as on PC. Kingdom and Agents use big-endian files on the
Wii, which have their own magic. Their sections are compressed with Oodle1 as well, and the stream
headers are big-endian too.

These files don't have marshalling records, even though their 1- and 2-byte values are stored
big-endian. To convert one to little-endian:

1. Reverse every 4-byte word of the unpacked data. This already fixes all the 4-byte values and
   the types.
2. Go through every object, starting at the root and using its type, and copy its 1- and 2-byte
   members back from the original data. Single bytes stay as they are, and 2-byte values get
   their two bytes swapped.

Kingdom's skeletons and animations are the same on Wii and PC. Some Wii curves use a smaller
format (`D4nK8uC7u` instead of `D4nK16uC15u`), and one rig has an extra bone on PC.

## Oodle1

Oodle1 is the compression Granny uses (compression `2`). Despite the name it has nothing to do with
RAD's newer Oodle library. [liboodle](https://github.com/LunaticInAHat/liboodle) is an open source
decoder for it.

A compressed section starts with three stream headers of 12 bytes each, followed by the compressed
data. The data holds up to three streams after each other. The first one stops once the output
reaches `firstStop`, the second at `secondStop` and the last at `unpackedSize`. Each stream starts
over with fresh models.

A stream header is three u32s:

| Word | Meaning |
|---|---|
| 0 | The window size `<< 9`, then the size of the literal alphabet (9 bits) |
| 1 | The largest 1 KB offset `<< 19`, then the number of distinct literals (low 9 bits) |
| 2 | Four bytes, top byte first: the number of distinct length codes in each group of 16 length contexts |

The compressed data is LZ compression on top of an adaptive arithmetic coder. Each step starts
with a length code (65 symbols), decoded with the model that belongs to the previous length code:

- Code 0 is a literal byte. It's decoded with one of four literal models, picked by the output
  position modulo 4.
- Every other code is a repeat of earlier output. The code gives the length (2 to 61, then 128,
  192, 256 or 512). The offset is `1024 × n + 4 × m + (1 to 4)`, where `n` comes from the 1 KB
  model and `m` from one of 256 models picked by `n`.

liboodle has a small bug that breaks two MySims clips, `a-react-angry` and
`o-televisionSmall-floatingBalloon`. It decays a model's weights once the total weight reaches the
decay threshold, but it should wait until the model's renormalisation point reaches it. That's
what [nwn2mdk](https://github.com/Arbos/nwn2mdk)'s decoder does, and with that change every file
in the games decodes.

## Pattern

This [ImHex](https://imhex.werwolv.net/) pattern reads the header, the sections, the relocations and
the marshalling records. ImHex can't decompress Oodle1, so you can only read the data itself in
Kingdom's PC clips. For the Wii files, add `#pragma endian big` at the top.

```cpp
import type.base;

struct Reference {
    u32 section;
    u32 offset;
};

struct Relocation {
    u32 offset;             // the pointer slot, in this section
    Reference target;
};

struct Marshalling {
    u32 count;
    u32 offset;             // in this section
    Reference type;
};

struct Section {
    u32 compression;        // 0 none, 1 Oodle0, 2 Oodle1
    u32 dataOffset;
    u32 dataSize;
    u32 unpackedSize;
    u32 alignment;
    u32 firstStop;
    u32 secondStop;
    u32 relocationOffset;
    u32 relocationCount;
    u32 marshallingOffset;
    u32 marshallingCount;

    u8 data[dataSize] @ dataOffset;
    Relocation relocations[relocationCount] @ relocationOffset;
    Marshalling marshalling[marshallingCount] @ marshallingOffset;
};

struct Header {
    type::Hex<u8> magic[16];
    u32 headerSize;         // the header and the section table
    u32 format;
    u32 reserved[2];
    u32 version;            // 6 MySims, 7 Kingdom
    u32 fileSize;
    type::Hex<u32> crc;
    u32 sectionTableOffset; // from 0x20
    u32 sectionCount;
    Reference rootType;
    Reference rootObject;
    type::Hex<u32> typeTag;
    u32 extraTags[4];
    if (version >= 7)
        u32 reserved2[4];
};

Header header @ 0x00;
Section sections[header.sectionCount] @ 0x20 + header.sectionTableOffset;
```

## Unknowns

- How the CRC in the header is calculated.
- What the last 16 bytes of a member definition are for.
- The length model after a 512-byte repeat in Oodle1. liboodle and nwn2mdk set it up
  differently, but none of the game files decode differently with either one, so we don't know
  which is right.
