// For the PC files (little-endian). On the Wii, add `#pragma endian big`; the magics then show
// reversed. For MySims Agents, also delete the two fields marked "not in Agents" and the last two
// lines, and place the chunk at the start instead: `FootPrint footprint @ 0x00;`.

import type.base;

struct Entry {
    type::Hex<u64> instance;
    type::Hex<u32> type;
    type::Hex<u32> group;
    u32 offset;
    u32 size;
};

struct BandRecord {
    type::Hex<u32> flags;   // 0x02 blocked
    u32 value;
};

struct MySimsArea {
    type::Hex<u32> flags;   // 0x02 blocked, 0x08 spot
    u32 surfaceType;
    u32 spotKind;           // 0 planting, 2 fishing, 3 prospecting
    type::Hex<u32> spotName; // FNV-1 32
    s32 barrierRegion;
    u32 district;
    s32 gateway;
    u32 walkValue;
};

struct District {
    u32 row;
    u32 column;
    u32 first;
    u32 count;
};

struct Gateway {
    u32 row;
    u32 column;
    u32 districtA;
    u32 districtB;
};

struct KingdomArea {
    type::Hex<u32> flags;   // 0x02 blocked, 0x08 fishing spot
    u32 surfaceType;
    padding[16];
    type::Hex<u32> end;     // 0xFFFFFFFF
};

struct WalkRecord {
    u16 cost;
    u8 unknown;
    u8 buildHeight;
    padding[8];
};

struct FootPrint {
    char magic[4];          // FPST
    u32 version;            // 5
    u32 footprintClass;     // 0 object, 1 level map (0.2), 2 level map (0.4)
    char magic2[4];         // FTPT
    u32 ftptVersion;        // 5 MySims, 10 Kingdom
    type::Hex<u32> flags;
    u32 width;
    u32 height;
    u32 bitsPerCell;
    float cornerX;
    float cornerZ;
    u32 gridBytes;
    u32 recordCount;

    if (footprintClass == 0) {
        u8 grid[gridBytes];
        BandRecord bands[recordCount];
    } else if (ftptVersion == 5) {
        u32 mixedWords;
        u32 districtCount;
        u32 gatewayCount;
        u32 gatewayListLength;
        u8 grid[gridBytes];
        MySimsArea areas[recordCount];
        type::Hex<u32> mixedBlocks[mixedWords];
        District districts[districtCount];
        Gateway gateways[gatewayCount];
        u32 gatewayLists[gatewayListLength];
    } else {
        u32 walkWidth;
        u32 walkHeight;
        float walkCornerX;
        float walkCornerZ;
        u32 coarseWords;
        u32 unknown[3];
        u32 walkCells;
        u32 recordHalfwords;
        u32 recordBitWords;
        u32 defaultSurface;
        u32 defaultWalkValue;
        u8 grid[gridBytes];
        KingdomArea areas[recordCount];
        type::Hex<u32> mixedCells[(walkCells - walkWidth * walkHeight + 31) / 32];
        u32 unknown2[2];    // not in Agents
        padding[8];         // not in Agents
        u16 cells[walkCells];
        WalkRecord records[recordHalfwords / 6];
        type::Hex<u32> recordCells[recordBitWords];
    }
};

struct FootPrintSet {
    u32 version;
    u32 unknown0;
    u32 unknown1;
    u32 unknown2;
    u32 entryCount;
    Entry entries[entryCount];
};

FootPrintSet file @ 0x00;
FootPrint footprint @ file.entries[0].offset;
