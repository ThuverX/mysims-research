// Reads the 32-bit packfile of a PC file. It uses the fixups to find every object, and shows the
// bodies and shapes with their fields. The pointers that are followed are shown as `shape` and
// `child`.

#pragma pattern_limit 4000000
#pragma array_limit 1000000

import std.core;
import std.mem;
import type.base;

struct Vector4 {
    float x, y, z, w;
};

struct SectionHeader {
    char tag[20];
    s32 dataStart;          // from the start of the packfile
    s32 localFixups;        // these are all from dataStart
    s32 globalFixups;
    s32 virtualFixups;
    s32 exports;
    s32 imports;
    s32 end;
};

struct PackfileHeader {
    type::Hex<u32> magic[2];
    s32 userTag;
    s32 version;
    type::Hex<u8> layoutRules[4];
    s32 sectionCount;
    s32 contentsSection;
    s32 contentsOffset;
    s32 contentsClassNameSection;
    s32 contentsClassNameOffset;
    char contentsVersion[16];
    padding[8];
    SectionHeader sections[sectionCount];
};

struct LocalFixup {
    type::Hex<u32> src;
    type::Hex<u32> dst;
};

struct GlobalFixup {
    type::Hex<u32> src;
    u32 section;
    type::Hex<u32> dst;
};

struct Container {
    char magic[4];          // PHYS
    u32 version;            // 4
    u32 tag;                // 2: 32-bit layout
    u32 size;
};

Container container @ 0x00;
u32 packfileStart = 0x10;
PackfileHeader packfile @ packfileStart;

u32 namesStart = packfileStart + packfile.sections[0].dataStart;
u32 dataStart = packfileStart + packfile.sections[1].dataStart;

LocalFixup localFixups[(packfile.sections[1].globalFixups - packfile.sections[1].localFixups) / 8]
    @ dataStart + packfile.sections[1].localFixups;
GlobalFixup globalFixups[(packfile.sections[1].virtualFixups - packfile.sections[1].globalFixups) / 12]
    @ dataStart + packfile.sections[1].globalFixups;

// Pointer slots are zero in the file; the fixups say where they point.
fn local(u32 slot) {
    for (u32 i = 0, i < std::core::member_count(localFixups), i += 1) {
        if (localFixups[i].src == slot - dataStart)
            return dataStart + localFixups[i].dst;
    }
    return 0;
};

fn global(u32 slot) {
    for (u32 i = 0, i < std::core::member_count(globalFixups), i += 1) {
        if (globalFixups[i].src == slot - dataStart)
            return dataStart + globalFixups[i].dst;
    }
    return 0;
};

fn name(u32 at) {
    str s = "";
    u32 i = at;
    while (std::mem::read_unsigned(i, 1) != 0) {
        s = s + char(std::mem::read_unsigned(i, 1));
        i += 1;
    }
    return s;
};

struct Property {
    type::Hex<u32> key;     // 0x2001 surface type, 0x2002 shape kind, 0x2003 Kingdom only
    padding[4];
    u64 value;
};

struct RigidBody {
    padding[0x1C];
    u32 shapeSlot;
    u32 shape = global(addressof(this) + 0x1C) [[export]];
    padding[0x38 - 0x20];
    u32 collisionFilterInfo;
    padding[0x4C - 0x3C];
    u32 propertiesSlot;
    u32 propertyCount;
    type::Hex<u32> propertyCapacity;
    Property properties[propertyCount] @ local(addressof(this) + 0x4C);
    padding[0x5C - 0x58];
    u8 responseType;        // 1 simple contact
    padding[3];
    float friction;
    float restitution;
    padding[0xA8 - 0x68];
    u8 motionType;          // 7 fixed
    padding[0xB0 - 0xA9];
    Vector4 rotation[3];    // columns
    Vector4 translation;
    padding[0x150 - 0xF0];
    float radius;
    float maxLinearVelocity;
    float maxAngularVelocity;
    float linearDamping;
    float angularDamping;
};

struct Triangle {
    u32 a, b, c;
};

struct SimpleMeshShape {
    padding[0x14];
    u32 verticesSlot;
    u32 vertexCount;
    type::Hex<u32> vertexCapacity;
    u32 trianglesSlot;
    u32 triangleCount;
    Vector4 vertices[vertexCount] @ local(addressof(this) + 0x14);
    Triangle triangles[triangleCount] @ local(addressof(this) + 0x20);
};

struct MoppBvTreeShape {
    padding[0x10];
    u32 childSlot;
    u32 child = global(addressof(this) + 0x10) [[export]];
};

struct BoxShape {
    padding[0x10];
    Vector4 halfExtents;
};

struct CylinderShape {
    padding[0x10];
    float radius;
    padding[0x0C];
    Vector4 pointA;
    Vector4 pointB;
};

struct SphereShape {
    padding[0x0C];
    float radius;
};

struct Object {
    type::Hex<u32> offset;  // from dataStart
    u32 section;
    u32 nameOffset;
    if (offset != 0xFFFFFFFF) {
        str className = name(namesStart + nameOffset) [[export]];
        if (className == "hkRigidBody")
            RigidBody body @ dataStart + offset;
        else if (className == "hkSimpleMeshShape")
            SimpleMeshShape mesh @ dataStart + offset;
        else if (className == "hkMoppBvTreeShape")
            MoppBvTreeShape mopp @ dataStart + offset;
        else if (className == "hkBoxShape")
            BoxShape box @ dataStart + offset;
        else if (className == "hkCylinderShape")
            CylinderShape cylinder @ dataStart + offset;
        else if (className == "hkSphereShape")
            SphereShape sphere @ dataStart + offset;
    }
};

Object objects[(packfile.sections[1].exports - packfile.sections[1].virtualFixups) / 12]
    @ dataStart + packfile.sections[1].virtualFixups;
