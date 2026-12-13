import type.base;
import std.string;

struct ResourceKey {
    type::Hex<u64> instance;
    type::Hex<u32> type;
    type::Hex<u32> group;
};

struct Vector3 {
    float x;
    float y;
    float z;
};

struct Vector2 {
    float x;
    float y;
};

struct Bounds {
    Vector3 min;
    Vector3 max;
};

enum VertexKeySize : u8 {
    kFloat2 = 1,
    kFloat3 = 2,
    kU32 = 4
};

enum VertexKeyIndex : u8 {
    kPosition = 0,
    kNormal = 1,
    kUv = 2,
    kBoneGroups = 3,
    kWeight = 4,
};

struct VertexKey {
    u32 offset;
    VertexKeySize size;
    VertexKeyIndex index;
    u8 subIndex;
};

struct Vertex<auto size> {
    padding [size];
};

struct Face {
    u16 a;
    u16 b;
    u16 c;
};

struct Bone {
    float transform[16]; // 4x4 matrix
};


struct Rig {
    u32 numBones;
    u32 boneHashes[numBones];
    Bone bones[numBones];
};

struct Drawable {
    ResourceKey material;
    Bounds bounds;
    padding [8];
    type::Hex<u32> name;
    padding [16];
    u32 numVerts;
    u32 numFaces;
    u32 numVertexKeys;
    VertexKey vertexKeys[numVertexKeys];
    u32 vertexArraySize;
    u32 vertexSize = vertexArraySize / numVerts;
    Vertex<vertexSize> vertices[numVerts];
    u32 facesArraySize;
    Face faces[numFaces];
    s32 rigIndex;
};

struct WindowsModel {
    padding [1];
    char magic[4];
    u8 minorVersion;
    u8 majorVersion;
    padding [2];
    Bounds bounds;
    u32 numExtraParams;
    if(numExtraParams > 0) {
        u32 extraParamKeys[numExtraParams];
        u32 extraParamValueSize;
        std::string::NullString extraParamsValues[numExtraParams];
    } else {
        padding[1];
    }
    
    u32 numRigs;
    Rig rigs[numRigs];
    u32 numDrawables;
    Drawable drawables[numDrawables];
};

WindowsModel file @ $;
