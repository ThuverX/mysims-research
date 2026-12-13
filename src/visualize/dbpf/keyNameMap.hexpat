import type.base;

struct KeyNameEntry {
    type::Hex<u64> instance;
    u32 length;
    char name[length];      // not null terminated
};

struct KeyNameMap {
    u32 version;            // 1
    u32 count;
    KeyNameEntry names[count];
};

KeyNameMap map @ 0x00;
