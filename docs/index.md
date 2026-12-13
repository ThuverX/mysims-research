---
sidebar_position: 1
title: "Home"
---

# Welcome!
These files try to document MySims and MySims Kingdom to the best of our ability.

### Modding

Interested in making mods? Check out the modding section [here](Modding/).


### Patterns

This documentation uses [ImHex's](https://imhex.werwolv.net/) HexPattern files, which are an easy way to program and display how binary file formats are defined.

## Versions
MySims was released multiple times on different platforms.

| Name                         | Release Date | Language                         | Notes                                                                    |
|------------------------------|--------------|----------------------------------|--------------------------------------------------------------------------|
| Nintendo Wii                 | 2007 / 2008  | 32-bit PowerPC Big Endian (Broadway) | MySims (2007) and MySims Kingdom (2008). Contains debug symbols.        |
| Nintendo DS                  | 2007 / 2008  | 32-bit ARM Little Endian         | MySims (2007) and MySims Kingdom (2008). Separate handheld versions.      |
| Windows                      | 2008         | x86 Little Endian                | MySims only.                                                             |
| Java ME (J2ME)                | 2008         | Java bytecode                    | MySims only. Separate 2D feature-phone game developed by Babaroga.       |
| BlackBerry                   | 2009         |                                  | MySims only. Relationship to the Java ME build is unverified.            |
| Taco Bell[^1]                | 2010         | x86 Little Endian                | MySims only. Contains unpacked Lua and RTTI.                              |
| Origin                       | 2011         | x86 Little Endian                | MySims only.                                                             |
| Cozy Bundle Nintendo Switch  | 2024         | AArch64 Little Endian            | Both games. Has updated maximum values.                                  |
| Cozy Bundle PC               | 2025         | x64 Little Endian                | Both games. Nearly all files unpacked, new skin tone system, RTTI included. |
| Apple Arcade                 | 2025         |                                  | Both games. Available on iPhone, iPad, and Mac.                           |
| Cozy Bundle PlayStation 5    | 2025         | x64 Little Endian                | Both games.                                                              |
| Cozy Bundle Xbox Series X\|S  | 2025         | x64 Little Endian                | Both games.                                                              |

## Formats

> Any time a "hash" or "id" is mentioned we are talking about an [FNV](./FNV) hash.

Some of these formats are based on the research done by [Morcutool](https://github.com/Olivercomet/MorcuTool).

| Name                                                    | Game                                                    | ID[^2]       | Notes                                                |
|---------------------------------------------------------|---------------------------------------------------------|--------------|------------------------------------------------------|
| [DBPF](Files/DBPF)                                      | MySims/Kingdom                                          |              | EA's DataBase Packed File, found as `.package` files |
| [Win32Model](Files/Model/Win32Model)                          | MySims/Kingdom                                          | `0xB359C791` | Only used on all windows versions                    |
| [RevoModel](Files/Model/RevoModel)                            | MySims/Kingdom/Agents                                   | `0xF9E50586` | Only used on the Wii versions; `0x2954E734` in Agents |
| [Material](Files/Material/MySims)                       | MySims/Kingdom                                          | `0x01D0E75D` | Material information                                 |
| [Clip](Files/Granny/Clip)                               | MySims/Kingdom                                          | `0x6B20C4F3` | Granny3D animation                                   |
| [Rig](Files/Granny/Rig)                                 | MySims/Kingdom                                          | `0x8eaf13de` | Granny3D Model rig                                   |
| [Str](Files/Str)                                        | MySims/Kingdom                                          |              | String file                                          |
| [Save](Files/Save)                                      | MySims/Kingdom                                          |              | Savedata file                                        |
| Xml                                                     | MySims/Kingdom                                          | `0xDC37E964` | Generic Xml                                          |
| [Physics](Files/Physics/Havok)                          | MySims/Kingdom                                          | `0xD5988020` | Havok baked physics                                  |
| [Physics](Files/Physics/RenderWare)                     | Agents                                                  | `0x1A8FEB14` | RenderWare collision                                 |
| [Big](Files/Apt/Big)                                    | MySims/Kingdom                                          | `0x5BCA8C06` | EA's big file format                                 |
| [Bnk](Files/Bnk)                                        | MySims/Kingdom                                          | `0xB6B5C271` | Audio bank                                           |
| Lua                                                     | [MySims](Files/Lua/MySims)/[Kingdom](Files/Lua/Kingdom) | `0x474999B4` | Scripts                                              |
| [Fx](Files/Shader)                                      | MySims/Kingdom                                          | `0x6B772503` | Shader file                                          |
| [Swarm](Files/Swarm)                                    | MySims/Kingdom                                          | `0xCF60795E` | Particle effects                                     |
| [FootprintSet](Files/FootprintSet)                      | MySims                                                  | `0x2C81B60A` | Pathfinding information                              |
| [MaterialSet](Files/Material/MySims#material-set)       | MySims/Kingdom                                          | `0x02019972` | List of materials                                    |
| [DDS](https://en.wikipedia.org/wiki/DirectDraw_Surface) | MySims/Kingdom                                          | `0x00B2D882` | Texture file                                         |
| [TTF](https://en.wikipedia.org/wiki/TrueType)           | MySims/Kingdom                                          | `0xFD72D418` | TrueType font file                                   |
| [TTC](https://en.wikipedia.org/wiki/TrueType)           | MySims/Kingdom                                          | `0x35EBB959` | TrueType collection File                             |
| [CompositeTexture](https://en.wikipedia.org/wiki/DirectDraw_Surface) | MySims/Kingdom                                          | `0x8E342417` | Same as DDS, used for face textures                  |
| RuntimeSettings                                         | MySims/Kingdom                                          | `0x6D3E3FB4` | Audio Setting Definition                             |
| Download                                                | MySims[^3]                                              | `0xD86F5E67` | Files downloaded for online play                     |
| Luo                                                     | MySims[^3]                                              | `0x2B8E2411` | Compiled lua                                         |
| [Xmb](Files/Xmb)                                        | MySims[^3]                                              | `0x1E1E6516` | Binary Xml                                           |
| ShaderParameters                                        | MySims[^3]                                              |              | Shader artist parameters                             |
| CAB XML                                                 | MySims                                                  | `0xA6856948` | Create A Build (Building Information)                |
| LightSet XML                                            | MySims                                                  | `0x50182640` | List of light information                            |
| LightBox XML                                            | MySims                                                  | `0xB61215E9` | List of light boxes                                  |
| Slot XML                                                | MySims                                                  | `0x4045d294` | Object slot information                              |
| [Level XML](Files/Level/LevelXml)                       | MySims                                                  | `0x585EE310` | Level definition                                     |
| World XML                                               | MySims                                                  |              | World definition                                     |
| Slot Binary                                             | Kingdom                                                 | `0x487bf9e4` | Object slot information                              |
| Snap Binary                                             | Kingdom                                                 | `0xb70f1cea` |                                                      |
| [Level Binary](Files/Level/LevelBin)                    | Kingdom                                                 | `0x58969018` | Level definition                                     |
| [FootprintSet2](Files/FootprintSet)                     | Kingdom                                                 | `0x8101a6ea` | Pathfinding information                              |
| LightSet Binary                                         | Kingdom                                                 | `0x50002128` | List of light information                            |
| Object Grid Volume Binary                               | Kingdom                                                 | `0xd00decf5` |                                                      |
| Buildable Region Binary                                 | Kingdom                                                 | `0xc84acd30` | Building information                                 |
| Voxel Grid Heightmap Binary                             | Kingdom                                                 | `0x614ed283` | Heightmap information                                |

## Contributors
This project was started by:
- [ThuverX](https://github.com/ThuverX)
- [Lyralei1](https://github.com/Lyralei1)
- [asteriddle](https://github.com/asteriddle)
- [Click here for an updated list of contributors](https://github.com/ThuverX/mysims-research/graphs/contributors)

## Disclaimer

:::info[Unofficial fan project]

MySims Research is a non-commercial research project made by fans. It is **not affiliated with, endorsed by or sponsored by Electronic Arts Inc.** (EA).

- **Ownership:** MySims, its file formats, and all related names, trademarks and game assets belong to EA or their respective owners. We claim no ownership of them.
- **Preview files:** The sample game files used in the interactive previews are EA's. They are included solely for illustration, research and interoperability purposes.
- **What we don't provide:** We share only the few sample files the previews need. We do not provide the games or the rest of their files. To play the games, please buy an official copy.
- **Your own files:** Files you drag into a preview stay in your browser and are never uploaded.

**For rights holders:** We want to respect your work. If you represent EA and would like something changed or removed, please [open an issue on GitHub](https://github.com/ThuverX/mysims-research/issues) and we will gladly cooperate.

:::

[^1]: In 2010 you could get a MySims disc with your Taco Bell Order.
[^2]: If a file doesn't have an Id it means its not found inside any Package.
[^3]: Cozy bundle does not use these.
