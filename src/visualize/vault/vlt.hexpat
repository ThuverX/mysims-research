// The class trailers are found with the search described in Classes.

import std.core;
import std.mem;
import type.base;

struct VltHeader {
    u32 endian;
    char magic[4]; // TLAV
    u32 version;   // 3
    u32 size;
    u32 classCount;
    u32 typeCount;
    padding[16];
};

struct VltType {
    type::Hex<u32> typeHash;
    u16 size;
    u16 flags;
    u16 align;
    u16 memberCount;
    padding[28];
};

// The member arrays of one type. Empty for types without members.
struct VltMembers {
    u32 typeIndex = std::core::array_index();
    u16 m = std::mem::read_unsigned(0x28 + typeIndex * 40 + 0x0A, 2);
    type::Hex<u32> names[m];
    u16 typeIndices[m];
    u16 counts[m];
};

struct VltField {
    type::Hex<u32> field;
    type::Hex<u32> typeHash;
    u16 size;
    type::Hex<u16> flags;
    u16 count;
    u16 align;
    u16 typeIndex;
    padding[14];
};

fn is_known_type(u32 hash) {
    u32 typeCount = std::mem::read_unsigned(0x14, 4);
    for (u32 i = 0, i < typeCount, i = i + 1) {
        if (std::mem::read_unsigned(0x28 + i * 40, 4) == hash)
            return true;
    }
    return false;
};

fn is_class_start(u128 at) {
    if (at + 48 > std::mem::size()) return true; // stop at the end of the file
    if (std::mem::read_unsigned(at, 4) == 0) return false;
    if (std::mem::read_unsigned(at + 4, 2) != 0) return false;
    if (std::mem::read_unsigned(at + 12, 4) != 0) return false;
    if (std::mem::read_unsigned(at + 8, 2) == 0) return true;
    return is_known_type(std::mem::read_unsigned(at + 44, 4));
};

struct VltClass {
    u32 classIndex = std::core::array_index();
    type::Hex<u32> classKey;
    u32 unk0;
    u16 fieldCount;
    u16 unk1;
    padding[28];
    VltField fields[fieldCount];
    if (classIndex + 1 < std::mem::read_unsigned(0x10, 4))
        u64 trailer[while(!is_class_start($))];
    else
        u8 trailer[while(!std::mem::eof())];
};

struct VltFile {
    VltHeader header;
    VltType types[header.typeCount];
    VltMembers members[header.typeCount];
    u64 classPointers[header.classCount];
    VltClass classes[header.classCount];
};

VltFile file @ 0x00;
