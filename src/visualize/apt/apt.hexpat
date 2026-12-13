import std.string;

using MovieCharacter;
using ShapeCharacter;
using SpriteCharacter;
using ImageCharacter;

enum CharacterType : u64 {
    SHAPE = 1,
    TEXT = 2,
    FONT = 3,
    BUTTON = 4,
    SPRITE = 5,
    SOUND = 6,
    IMAGE = 7,
    MORPH = 8,
    MOVIE = 9,
    STATIC_TEXT = 10,
    NONE = 11,
    VIDEO = 12
};

struct Character {
    CharacterType type;
    u64 sig;

    // prevent infinite loop
    /*if(type == 9) {
        MovieCharacter movie;
    }*/

    if(type == CharacterType::SHAPE) {
        ShapeCharacter shape;
    }
    if(type == CharacterType::SPRITE) {
        SpriteCharacter sprite;
    }
    if(type == CharacterType::IMAGE) {
        ImageCharacter image;
    }
};

struct Array<T> {
    u64 capacity;
    u64 offset;
    if(offset > 0) {
        u64 jump = $;

        $ = offset;
        T data[capacity];

        $ = jump;
    }
};

// The movie's exports and imports store the offset first, then the count.
struct OffsetArray<T> {
    u64 offset;
    u64 count;
    if(offset > 0 && count > 0) {
        u64 jump = $;

        $ = offset;
        T data[count];

        $ = jump;
    }
};

struct CharacterPtr {
    Character* character : u64;
};

enum FrameItemType : u64 {
    ACTION = 1,
    FRAME_LABEL = 2,
    PLACE_OBJECT = 3,
    REMOVE_OBJECT = 4,
    BACKGROUND_COLOR = 5,
    INIT_ACTION = 8
};

struct ActionFrameItem {
    u64 actionScriptOffset;
};

struct BackgroundFrameItem {
    u32 color;
    u32 pad;
};

struct InitActionFrameItem {
    u64 spriteId;
    u64 actionScriptOffset;
};

struct LabelFrameItem {
    std::string::NullString* label : u64;
    u32 flags;
    u32 frameId;
};

bitfield PlaceObjectFlags {
    Move              : 1; // 0x00000001
    HasCharacter      : 1; // 0x00000002
    HasMatrix         : 1; // 0x00000004
    HasColorTransform : 1; // 0x00000008
    HasRatio          : 1; // 0x00000010
    HasName           : 1; // 0x00000020
    HasClipDepth      : 1; // 0x00000040
    HasClipAction     : 1; // 0x00000080

    _reserved         : 24; // remaining bits
};

struct Matrix2x2 {
    float m[4];
};

struct Vector2 {
    float x;
    float y;
};

// Flash's onClipEvent handlers. Only MySims' transition_screen has any.
struct ClipAction {
    u32 events;
    u32 key;
    u64 actionScriptOffset;
};

struct RemoveObjectFrameItem {
    u64 depth;
};

struct PlaceObjectFrameItem {
    PlaceObjectFlags placeFlags;
    u32 depth;
    u32 characterId;
    Matrix2x2 rotScale;
    Vector2 translation;
    u32 tintColor;
    u32 additiveColor;
    float ratio;
    u64 nameOffset;
    if(nameOffset != 0) {
        u64 jump = $;

        $ = nameOffset;
        std::string::NullString name;

        $ = jump;
    }
    u32 clipDepth;
    u32 pad;
    // Not 0 exactly when flag 0x80 (HasClipAction) is set.
    u64 clipActionsOffset;
    if(clipActionsOffset != 0) {
        u64 clipJump = $;

        $ = clipActionsOffset;
        Array<ClipAction> clipActions;

        $ = clipJump;
    }
};

struct FrameItem {
    FrameItemType type;

    if(type == FrameItemType::BACKGROUND_COLOR) {
        BackgroundFrameItem background;
    }
    if(type == FrameItemType::ACTION) {
        ActionFrameItem action;
    }
    if(type == FrameItemType::FRAME_LABEL) {
        LabelFrameItem label;
    }
    if(type == FrameItemType::PLACE_OBJECT) {
        PlaceObjectFrameItem placeObject;
    }
    if(type == FrameItemType::REMOVE_OBJECT) {
        RemoveObjectFrameItem removeObject;
    }
    if(type == FrameItemType::INIT_ACTION) {
        InitActionFrameItem initAction;
    }
};

struct FrameItemPtr {
    FrameItem * item : u64;
};

struct Frame {
    Array<FrameItemPtr> frames;
};

struct PlayableCharacter {
    Array<Frame> frames;
};

// A library symbol that scripts attach with attachMovie, such as lib_tap.
struct Export {
    std::string::NullString* name : u64;
    u64 characterId;
};

struct MovieCharacter : PlayableCharacter {
    u64; // 0 in every file
    Array<CharacterPtr> characters;
    u32 screenWidth;
    u32 screenHeight;
    u32 msPerFrame;
    u32; // 0 in every file
    OffsetArray<Export> exports;
    OffsetArray<u64> imports; // no movie has any
};

struct Vector4 {
    float x;
    float y;
    float z;
    float w;
};

struct SpriteCharacter {
    Array<Frame> frames;
    u64;
};

struct ShapeCharacter {
    Vector4 bounds;
    u64 geometryId;
};

struct ImageCharacter {
    u64 textureId;
};

// The .const's aptOffset for this movie; see "Finding the root movie"
#define ROOT_OFFSET 0x160

// Skip the root movie's type and signature
MovieCharacter root @ ROOT_OFFSET + 16;
