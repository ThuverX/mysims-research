import type.base;

using FileType;

struct DBPFHeader {
    char magic[4];              // DBPF
    u32 majorVersion;           // 2
    u32 minorVersion;
    u32 userMajorVersion;
    u32 userMinorVersion;
    u32 flags;
    u32 dateCreated;
    u32 dateModified;
    u32 indexMajorVersion;
    u32 indexEntryCount;
    u32 firstIndexOffset;       // unused in version 2
    u32 indexSize;
    u32 holeEntryCount;
    u32 holeOffset;
    u32 holeSize;
    u32 indexMinorVersion;
    u32 indexOffset;
    padding[28];
};

struct DBPFIndexEntry<auto constantFlags, auto hasCompression> {
    if((constantFlags & 1) == 0)
        FileType fileType;
    if((constantFlags & 2) == 0)
        type::Hex<u32> group;
    if((constantFlags & 4) == 0)
        type::Hex<u32> instanceHi;
    type::Hex<u32> instanceLo;
    u32 offset;
    u32 size;                   // mask off bit 31 to get the length
    u32 memSize;
    if(hasCompression) {
        u16 compression;        // 0xFFFF: RefPack, 0: stored
        u16 committed;
    }
};

struct DBPFIndex<auto count, auto indexSize> {
    u32 constantFlags;
    if(constantFlags & 1)
        FileType constantType;
    if(constantFlags & 2)
        type::Hex<u32> constantGroup;
    if(constantFlags & 4)
        type::Hex<u32> constantInstanceHi;

    u32 constantCount = (constantFlags & 1) + ((constantFlags >> 1) & 1) + ((constantFlags >> 2) & 1);
    u32 variableFields = 3 - constantCount;
    bool hasCompression = count == 0 || (indexSize - 4 - 4 * constantCount) / count == 20 + 4 * variableFields;

    DBPFIndexEntry<constantFlags, hasCompression> entries[count];
};

struct DBPFFile {
    DBPFHeader header;
    DBPFIndex<header.indexEntryCount, header.indexSize> index @ header.indexOffset;
};

enum FileType: u32 {
    Model = 0x01661233,
    RevoModel = 0xf9e50586,
    WindowsModel = 0xb359c791,
    rig = 0x8eaf13de,
    clip = 0x6b20c4f3,
    KeyNameMap = 0x0166038c,
    Geometry = 0x015a1849,
    Material = 0x01d0e75d,
    MaterialSet = 0x02019972,
    OldSpeedTree = 0x00b552ea,
    SpeedTree = 0x021d7e8c,
    dds = 0x00b2d882,
    CompositeTexture = 0x8e342417,
    SimOutfit = 0x025ed6f4,
    LevelXml = 0x585ee310,
    LevelBin = 0x58969018,
    Physics = 0xd5988020,
    LuaScript = 0x474999b4,
    LightSetXml = 0x50182640,
    LightSetBin = 0x50002128,
    xml = 0xdc37e964,
    FootPrintSet = 0x2c81b60a,
    FootPrintSet2 = 0x8101a6ea,
    ObjectConstructionXml = 0xc876c85e,
    ObjectConstructionBin = 0xc08ec0ee,
    SlotXml = 0x4045d294,
    SlotBin = 0x487bf9e4,
    SnapBin = 0xb70f1cea,
    ObjectGridVolumeBin = 0xd00decf5,
    swm = 0xcf60795e,
    SwarmBin = 0x9752e396,
    XmlBin = 0xe0d83029,
    CABXml = 0xa6856948,
    CABBin = 0xc644f440,
    big = 0x5bca8c06,
    bnk = 0xb6b5c271,
    luo = 0x2b8e2411,
    LightBoxXml = 0xb61215e9,
    LightBoxBin = 0xd6215201,
    xmb = 0x1e1e6516,
    ttf = 0xfd72d418,
    ttc = 0x35ebb959
};

DBPFFile file @ 0x00;
