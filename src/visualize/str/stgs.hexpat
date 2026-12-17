// MySims Agents' .str (STGS). Big-endian. A table of ids sorted by id, then the text. The
// language files also have the keys after the text. Each entry shows the text it points at.

#pragma endian big

import std.mem;
import std.string;
import type.base;

u128 textStart = 0;

fn start_text(u128 at, u32 count) {
    textStart = at + count * 8;
};

struct Entry {
    type::Hex<u32> id;      // FNV32 of the key
    u32 offset;             // into the text
    std::string::NullString text @ textStart + offset;
};

struct Key {
    u32 offset;             // into the names
    type::Hex<u32> flags;
    std::string::NullString name @ textStart + offset;
};

struct StgsFile {
    char magic[4];          // STGS
    u32 version;            // 5
    u32 count;
    u32 textSize;           // 0 when there are no keys

    start_text($, count);
    Entry strings[count];

    if (textSize == 0) {
        u8 text[std::mem::size() - $];
    } else {
        u8 text[textSize];
        start_text($, count);
        Key keys[count];
        u8 names[std::mem::size() - $];
    }
};

StgsFile file @ $;
