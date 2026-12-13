import type.base;

struct Point {
    float x;
    float y;
};

struct Triangle {
    Point p[3];
};

struct Segment {
    Point p[2];
};

struct TextureFill {
    float matrix[16];       // row-major, row vectors: (x, y, 0, 1) * M = texel
    u32 image;              // Image character id in the .apt
    u32 unknown[2];
};

struct Batch {
    u64 type;               // 1 solid, 4 and 5 textured, 6 lines
    u64 count;              // triangles, or segments for type 6
    u64 vertexOffset;
    type::Hex<u32> colour;  // ARGB
    if(type == 1)
        float unknown;
    else if(type == 6)
        float width;        // 0: hairline
    else if(type == 4 || type == 5)
        TextureFill fill;

    if(type == 6)
        Segment segments[count] @ vertexOffset;
    else
        Triangle triangles[count] @ vertexOffset;
};

struct BatchPointer {
    Batch *batch : u64;
};

struct GeoObject {
    u32 id;                 // the id a shape character names
    u32 batchCount;
    u64 tableOffset;

    BatchPointer batches[batchCount] @ tableOffset;
};

struct GeoFile {
    char magic[24];         // Apt PCGL geometry file
    u64 objectCount;
    u64 indexOffset;

    GeoObject objects[objectCount] @ indexOffset;
};

GeoFile geo @ 0x00;
