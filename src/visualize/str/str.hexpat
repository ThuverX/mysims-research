import type.base;

struct String {
    type::Hex<u32> name;
    u32 len;
    char string[len];
    padding[1];
};

struct StrFile {
    u32 version;
    u32 count;
    String strings[count];
};

StrFile file @ $;
