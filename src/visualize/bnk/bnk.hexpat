// DATA is left unexpanded, since its contents are the embedded .wem files that DIDX points into.

import std.mem;
import type.base;

struct BankHeader {
    u32 version;                 // 150
    type::Hex<u32> bankId;       // FNV32 of the bank's file name
    type::Hex<u32> languageId;   // FNV32 of "sfx" or "english(us)"
    u32 altValues;               // 0x10
    u32 projectId;               // 17341
    u32 zero;
    u8 hash[16];
    // zero padding to the end of the section
};

struct MediaEntry {
    type::Hex<u32> mediaId;
    u32 offset;                  // from the start of the DATA body
    u32 size;
};

struct Effect {
    u8 index;
    type::Hex<u32> effectId;
    u8 shareSet;
};

struct NodeBase {
    u8 overrideFx;
    u8 fxCount;
    if(fxCount > 0) {
        u8 bypass;
        Effect fx[fxCount];
    }
    u8 overrideMetadata;
    u8 metadataCount;
    u8 metadata[metadataCount * 6];
    type::Hex<u32> overrideBus;  // 0, or the id of a bus in Init.bnk
    type::Hex<u32> parentId;     // 0: no parent
};

struct Sound {
    type::Hex<u32> plugin;       // source plug-in, see Codecs
    u8 streamType;               // 0: embedded in DATA; 2: streamed from Media/
    type::Hex<u32> mediaId;
    u32 mediaSize;
    u8 sourceBits;
    NodeBase node;
};

struct Action {
    u16 actionType;              // 0x0403 play, 0x0103 stop
    type::Hex<u32> targetId;
};

struct Event {
    u8 actionCount;
    type::Hex<u32> actions[actionCount];
};

struct HircObject {
    u8 type;
    u32 size;                    // bytes after this field
    u32 bodyEnd = $ + size;
    type::Hex<u32> id;
    if(type == 2)
        Sound sound;
    else if(type == 3)
        Action action;
    else if(type == 4)
        Event event;
    else if(type == 5)
        NodeBase container;      // the rest of a container is unknown
    $ = bodyEnd;
};

struct Hirc {
    u32 objectCount;
    HircObject objects[objectCount];
};

struct Section {
    char id[4];
    u32 size;
    u32 bodyEnd = $ + size;
    if(id == "BKHD")
        BankHeader header;
    else if(id == "DIDX")
        MediaEntry media[size / 12];
    else if(id == "HIRC")
        Hirc hirc;
    $ = bodyEnd;
};

struct Bank {
    Section sections[while(std::mem::size() - $ >= 8)];
};

Bank bank @ 0x00;
