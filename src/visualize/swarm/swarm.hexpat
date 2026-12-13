import std.mem;

// Swarm stores commands and comments as plain text, one line at a time.
struct Line {
    char text[while(!std::mem::eof() && std::mem::read_unsigned($, 1) != 0x0A)];
    if (!std::mem::eof())
        padding[1];
};

Line lines[while(!std::mem::eof())] @ 0;
