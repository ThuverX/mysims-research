// MySims Agents' .vlt. The layout is Kingdom's, but big-endian, with 32-bit runtime pointers and
// the field records in a different order. The class trailers are found with the search described
// in Classes.

#pragma endian big

import std.core;
import std.mem;
import type.base;

struct VltHeader {
    u32 endian;
    char magic[4]; // VALT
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
    padding[12];
};

// The member arrays of one type. Empty for types without members.
struct VltMembers {
    u32 typeIndex = std::core::array_index();
    u16 m = std::mem::read_unsigned(0x28 + typeIndex * 24 + 0x0A, 2, std::mem::Endian::Big);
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
    u16 typeIndex;
    u16 unknown;   // 0 to 3
    padding[6];
};

fn is_known_type(u32 hash) {
    u32 typeCount = std::mem::read_unsigned(0x14, 4, std::mem::Endian::Big);
    for (u32 i = 0, i < typeCount, i = i + 1) {
        if (std::mem::read_unsigned(0x28 + i * 24, 4, std::mem::Endian::Big) == hash)
            return true;
    }
    return false;
};

fn is_class_start(u128 at) {
    if (at + 40 > std::mem::size()) return true; // stop at the end of the file
    if (std::mem::read_unsigned(at, 4, std::mem::Endian::Big) == 0) return false;
    if (std::mem::read_unsigned(at + 4, 2, std::mem::Endian::Big) != 0) return false;
    if (std::mem::read_unsigned(at + 12, 4, std::mem::Endian::Big) != 0) return false;
    if (std::mem::read_unsigned(at + 8, 2, std::mem::Endian::Big) == 0) return true;
    return is_known_type(std::mem::read_unsigned(at + 36, 4, std::mem::Endian::Big));
};

struct VltClass {
    u32 classIndex = std::core::array_index();
    type::Hex<u32> classKey;
    u32 unk0;
    u16 fieldCount;
    u16 unk1;
    padding[20];
    VltField fields[fieldCount];
    if (classIndex + 1 < std::mem::read_unsigned(0x10, 4, std::mem::Endian::Big))
        u64 trailer[while(!is_class_start($))];
    else
        u8 trailer[while(!std::mem::eof())];
};

struct VltFile {
    VltHeader header;
    VltType types[header.typeCount];
    VltMembers members[header.typeCount];
    u32 classPointers[header.classCount];
    VltClass classes[header.classCount];
};

VltFile file @ 0x00;
