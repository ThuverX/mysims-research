// Reads everything except the lengths of the attribute arrays, which it cannot know without
// replaying the display list. It shows the first element of each array instead. The zeros that pad
// a display list parse as a run of NOPs.

#pragma endian big

import std.mem;
import std.string;
import type.base;

struct Vector3 {
    float x;
    float y;
    float z;
};

struct Vector2 {
    float x;
    float y;
};

struct Colour {
    u8 r;
    u8 g;
    u8 b;
    u8 a;
};

struct ResourceKey {
    type::Hex<u64> instance;
    type::Hex<u32> type;
    type::Hex<u32> group;
};

enum Attribute : u8 {
    Position = 9,
    Normal = 10,
    Colour0 = 11,
    Colour1 = 12,
    Tex0 = 13,
    Tex1 = 14,
    Tex2 = 15,
    Tex3 = 16,
    Tex4 = 17,
    Tex5 = 18,
    Tex6 = 19,
    Tex7 = 20
};

struct Element<auto size> {
    if (size == 12)
        Vector3 value;
    else if (size == 8)
        Vector2 value;
    else if (size == 4)
        Colour value;
    else
        u8 bytes[size];
};

struct ArrayEntry {
    Attribute attribute;
    u8 elementSize;
    padding[2];
    Element<elementSize> *first : u32;   // as many as the display list indexes
};

struct Vertex<auto arrays, auto skinned> {
    if (skinned)
        u8 matrix;                      // PNMTXIDX: slot * 3
    u16 index[arrays];
};

struct Command<auto end, auto arrays, auto skinned> {
    u8 opcode;
    if (opcode == 0x00) {
        // A run of NOPs, and the zeros that pad the buffer.
        u8 nops[while($ < end && std::mem::read_unsigned($, 1) == 0x00)];
    } else if (opcode == 0x20 || opcode == 0x28 || opcode == 0x30 || opcode == 0x38) {
        u16 paletteIndex;
        type::Hex<u16> descriptor;
    } else {
        u16 vertexCount;
        Vertex<arrays, skinned> vertices[vertexCount];
    }
};

struct DisplayList<auto end, auto arrays, auto skinned> {
    Command<end, arrays, skinned> commands[while($ < end)];
};

struct PaletteEntry {
    float weights[4];
    u8 bones[4];                        // index the bone list; 0xFF unused
};

struct Scratch {
    float rows[12];                     // three (1, 0, 0, 0) rows in every file
};

struct Skin {
    u32 paletteOffset;
    u32 scratchOffset;
    u32 paletteCount;

    PaletteEntry palette[paletteCount] @ paletteOffset;
    Scratch scratch[paletteCount] @ scratchOffset;
};

struct BoneList {
    u32 count;
    type::Hex<u32> bones[count];        // FNV32 names
};

struct Mesh {
    u32 displayListSize;
    u32 displayListOffset;
    u32 arrayCount;
    u32 arrayTableOffset;
    ResourceKey material;
    Vector3 boundsMin;
    Vector3 boundsMax;
    type::Hex<u32> unknown[2];
    type::Hex<u32> name;                // FNV32, usually fnv32("none")
    padding[12];
    u32 skinOffset;
    u32 boneListOffset;
    u32 rigOffset;

    ArrayEntry arrays[arrayCount] @ arrayTableOffset;
    DisplayList<displayListOffset + displayListSize, arrayCount, skinOffset != 0>
        displayList @ displayListOffset;
    if (skinOffset != 0) {
        Skin skin @ skinOffset;
        BoneList boneList @ boneListOffset;
    }
};

struct MeshPointer {
    Mesh *mesh : u32;
};

struct Rig {
    u32 boneCount;
    u32 hashesOffset;
    u32 matricesOffset;

    type::Hex<u32> bones[boneCount] @ hashesOffset;
    float inverseBind[boneCount * 16] @ matricesOffset;
};

struct RigPointer {
    Rig *rig : u32;
};

struct RevoModel {
    char magic[4];                      // RMDL
    type::Hex<u32> version;             // 0x00000101
    Vector3 boundsMin;                  // FLT_MAX, unused
    Vector3 boundsMax;                  // -FLT_MAX, unused
    u32 meshCount;
    u32 meshTableOffset;                // always 0x58
    u32 extraCount;
    u32 extraKeysOffset;
    u32 extraValuesOffset;
    u32 rigTableOffset;                 // 0 when there are no rigs
    padding[32];

    MeshPointer meshes[meshCount] @ meshTableOffset;
    if (extraCount > 0) {
        type::Hex<u32> extraKeys[extraCount] @ extraKeysOffset;
        std::string::NullString extraValues[extraCount] @ extraValuesOffset;
    }
    if (rigTableOffset != 0)
        RigPointer rigs[while(std::mem::read_unsigned($, 4) != 0)] @ rigTableOffset;
};

RevoModel model @ 0x00;
