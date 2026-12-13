// Reads the header, the sections, the relocations and the marshalling records. ImHex can't
// decompress Oodle1, so there you can only read the data itself in Kingdom's PC clips. For the Wii
// files, add `#pragma endian big` at the top.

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
