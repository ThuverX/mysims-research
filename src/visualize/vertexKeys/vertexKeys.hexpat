import std.mem;

enum VertexKeySize : u8 {
    kFloat2 = 1,            // used by uv's
    kFloat3 = 2,            // used by position, normal and weights
    kU32 = 4                // used by vertex groups
};

enum VertexKeyIndex : u8 {
    kPosition = 0,          // Vector3
    kNormal = 1,            // Vector3
    kUv = 2,                // Vector2
    kBoneGroups = 3,        // 4 u8's
    kWeight = 4,            // Vector3
};

struct VertexKey {
    u32 offset;
    VertexKeySize size;
    VertexKeyIndex index;
    u8 subIndex;
};

VertexKey keys[std::mem::size() / sizeof(VertexKey)] @ 0x00;
