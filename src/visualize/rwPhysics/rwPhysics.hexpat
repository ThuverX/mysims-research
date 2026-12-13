// Reads a MySims Agents physics file. Every object is placed by its offset and read by its type,
// and clustered meshes are read down to their triangles. Offsets in the objects are from the start
// of the data block.

#pragma endian big
#pragma pattern_limit 4000000
#pragma array_limit 1000000

import std.core;
import std.mem;
import type.base;

struct Vector3 {
    float x, y, z;
};

struct Header {
    u32 version;                // 2
    u32 bodyCount;
    u32 unknownCount;
    u32 unknownObjectCount;     // the number of 0x00040006 objects
    u32 objectCount;
    type::Hex<u32> dataOffset;
    padding[8];                 // 0xCC
    padding[8 * objectCount];   // object table, filled in by the game
};

struct DataHeader {
    type::Hex<u32> type;        // 0xB8EF44FE
    u32 unknown;                // 1
    u32 size;                   // to the end of the file
    u32 alignment;              // 0x10
    u32 sectionCount;           // objectCount + 1
    type::Hex<u32> typeListOffset;
};

struct TypeList {
    u32 count;
    u32 unknown;                // 8
    type::Hex<u32> types[count];
};

Header header @ 0x00;
u32 dataStart = header.dataOffset;
DataHeader data @ dataStart;
TypeList typeList @ dataStart + data.typeListOffset;

struct Volume {
    Vector3 rotation[3];        // rows: the volume's own axes
    Vector3 position;
    u32 kind;                   // 1 sphere, 2 capsule, 4 box, 5 cylinder, 6 aggregate
    if (kind == 1) {
        padding[12];
        float radius;
    } else if (kind == 2) {
        float halfHeight;       // along the volume's z axis
        padding[8];
        float radius;
    } else if (kind == 4) {
        Vector3 halfExtents;
        padding[4];
    } else if (kind == 5) {
        float halfHeight;       // along the volume's z axis
        float radius;
        padding[8];
    } else if (kind == 6) {
        type::Hex<u32> children; // a SimpleMappedArray or ClusteredMesh
        padding[12];
    } else {
        type::Hex<u32> data[4];
    }
    type::Hex<u32> unknownHash1; // 0x27456603 on nearly all
    type::Hex<u32> unknownHash2; // varies, perhaps the surface
    u32 flags;                  // 1
};

struct SimpleMappedArray {
    Vector3 boundsMin;
    Vector3 boundsMax;
    padding[4];
    u32 count;
    u32 capacity;
    padding[4];
    type::Hex<u32> volumesOffset; // from the array, 0x40
    padding[volumesOffset - 0x2C];
    Volume volumes[count];
    Volume unusedVolumes[capacity - count];
};

struct Unit {
    type::Hex<u8> flags;        // low nibble 1 triangle, 2 quad; 0x20 edge angles follow
    u8 corners = (flags & 0x0F) == 2 ? 4 : 3;
    u8 vertices[corners];
    if (flags & 0x20)
        u8 edgeAngles[corners];
};

struct Cluster {
    u16 unitCount;
    u16 unitSize;
    u16 unitStart;              // in 16-byte steps, from 0x10
    u16 normalStart;
    u16 size;
    u8 vertexCount;
    u8 normalCount;             // 0
    u8 compression;             // 0, vertices as three floats
    padding[3];
    Vector3 vertices[vertexCount];
    Unit units[unitCount] @ addressof(this) + 0x10 + unitStart * 16;
};

struct ClusterEntry {
    u32 tableStart = addressof(this) - std::core::array_index() * 4;
    type::Hex<u32> offset;      // from the table
    Cluster cluster @ tableStart + offset;
};

struct ClusteredMesh {
    Vector3 boundsMin;
    Vector3 boundsMax;
    padding[4];
    u32 unknown;
    padding[0x2C - 0x20];
    type::Hex<u32> clusterTable; // from the mesh
    padding[0x38 - 0x30];
    u32 clusterCount;
    ClusterEntry clusters[clusterCount] @ addressof(this) + clusterTable;
};

struct Body {
    padding[0x30];
    type::Hex<u32> rootVolume;
};

struct Object {
    u32 index = std::core::array_index();
    type::Hex<u32> offset;
    type::Hex<u32> type = typeList.types[index] [[export]];
    if (type == 0x00080001)
        Volume volume @ dataStart + offset;
    else if (type == 0x00080002)
        SimpleMappedArray array @ dataStart + offset;
    else if (type == 0x00080006)
        ClusteredMesh mesh @ dataStart + offset;
    else if (type == 0x00040007)
        Body body @ dataStart + offset;
};

Object objects[data.sectionCount - 1] @ dataStart + 0x18;
