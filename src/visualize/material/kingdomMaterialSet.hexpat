import type.base;

struct MaterialSet {
    char magic[4];
    u32 one;
    u32 zero;
    u32 materialCount;
    type::Hex<u64> instances[materialCount];
    type::Hex<u64> self; // I think?
};

MaterialSet materialSet @ $;
