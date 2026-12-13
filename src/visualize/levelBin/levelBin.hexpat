import type.base;

struct Vector3 {
    float x;
    float y;
    float z;
};

struct MaterialOverride {
    type::Hex<u64> original;    // material instance used by the model
    type::Hex<u64> replacement; // material instance to use instead
};

struct LevelObject {
    type::Hex<u64> model;   // Win32 Model instance
    Vector3 position;
    Vector3 rotation;       // Euler angles, in degrees
    Vector3 scale;
    u32 overrideCount;
    MaterialOverride overrides[overrideCount];
};

struct LevelBinFile {
    char magic[4];          // LLMF
    u32 version;            // 2
    float startPosX;
    float startPosZ;
    u32 cellSizeX;
    u32 cellSizeZ;
    u32 numCellsX;
    u32 numCellsZ;
    float unknown0;
    float unknown1;
    u32 modelCount;
    u32 objectCount;
    Vector3 boundsMin;
    Vector3 boundsMax;
    type::Hex<u64> models[modelCount];  // base models, drawn at the origin
    LevelObject objects[objectCount];
};

LevelBinFile level @ $;
