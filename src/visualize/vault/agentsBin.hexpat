// MySims Agents' .bin. Like Kingdom's, but big-endian, with shorter collection headers and up to
// three name tables after the strings. Each table entry shows the text it points at.

#pragma endian big
#pragma pattern_limit 4000000
#pragma array_limit 1000000

import std.mem;
import std.string;
import type.base;

struct BinHeader {
    u32 endian;
    char magic[4]; // VBIN
    u32 version;   // 5
    u32 collectionCount;
    u32 stringTextSize;
    u32;
    u32 nameTextSize;
    u32;
    u32 stringCount;
    u32;
    u32 nameCount;
    u32;
    u32 fileNameTextSize;
    u32 fileNameCount;
    u32 lineTextSize;
    u32 lineCount;
    padding[0x150 - 0x40];
};

struct Entry {
    type::Hex<u32> field;
    u8 value[4];
};

struct Collection {
    type::Hex<u32> key;
    type::Hex<u32> classKey;
    type::Hex<u32> parentKey;
    type::Hex<u16> flags;
    u16 unk0;
    padding[8]; // 0xFF, filled in by the game
    u16 entryCount;
    u16 entryCapacity;
    u16 dataUsed;
    u16 dataCapacity;
    Entry entries[entryCapacity];
    u8 data[dataCapacity];
};

// The offsets of all tables are from the start of their text, which follows the index.
struct TextEntry<HashType> {
    HashType hash;
    HashType offset;
    std::string::NullString text @ textStart + offset;
};

u128 textStart = 0;

struct StringTable {
    TextEntry<type::Hex<u32>> index[parent.header.stringCount];
    u8 text[parent.header.stringTextSize];
};

struct NameTable {
    TextEntry<type::Hex<u32>> index[parent.header.nameCount];
    u8 text[parent.header.nameTextSize];
};

// Lines of dialogue. Their hash is not FNV.
struct LineTable {
    TextEntry<type::Hex<u32>> index[parent.header.lineCount];
    u8 text[parent.header.lineTextSize];
};

// Resource names, under the FNV64 hash of the lowercased name.
struct FileNameTable {
    TextEntry<type::Hex<u64>> index[parent.header.fileNameCount];
    u8 text[parent.header.fileNameTextSize];
};

fn start_text(u128 at, u32 count, u32 entrySize) {
    textStart = at + count * entrySize;
};

struct BinFile {
    BinHeader header;
    Collection collections[header.collectionCount];
    start_text($, header.stringCount, 8);
    StringTable strings;
    if (header.nameCount > 0) {
        start_text($, header.nameCount, 8);
        NameTable names;
    }
    if (header.lineCount > 0) {
        start_text($, header.lineCount, 8);
        LineTable lines;
    }
    if (header.fileNameCount > 0) {
        start_text($, header.fileNameCount, 16);
        FileNameTable fileNames;
    }
};

BinFile file @ 0x00;
