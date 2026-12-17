import useBaseUrl from '@docusaurus/useBaseUrl';
import { PatternVisualizer } from 'imvisualizer';
import pattern from '!!raw-loader!/src/visualize/str/stgs.hexpat';
import { showStgs } from '/src/visualize/str/showStgs';

# STGS

<AgentsSpecific />

STGS is MySims Agents' format for string files. It's not the same as the [Str](./Str) format of MySims and Kingdom, but the files are also in `Text/` and also use the `.str` extension. Everything is big-endian.

There are two kinds of files:

- **Language files**, like `eng_us.str` and `jpn_jp.str`. There are 11, each with all 12,222 of the game's strings and their keys.
- **Level files**, like `boardwalk_eng_us.str`, one per level, transition and create-a-Sim stage, in each language. They only have the strings that level uses, and no keys. 11 of the 396 are empty.

Each string has an id, the [FNV](../FNV) 32 hash of its key, like Kingdom's. Every id in a level file is also in its language file, so the keys there name the level's strings too. Agents' [vault](./Vault) refers to strings by this id as well.

## Format

| Offset | Type | Name | Notes |
|---|---|---|---|
| 0x00 | char[4] | magic | `STGS` |
| 0x04 | u32 | version | `5` |
| 0x08 | u32 | count | |
| 0x0C | u32 | textSize | `0` in the level files, whose text runs to the end of the file |
| 0x10 | Entry[count] | strings | Sorted by id |
| | char[] | text | |

Entry (8 bytes):

| Offset | Type | Name | Notes |
|---|---|---|---|
| 0x00 | u32 | id | FNV32 of the key |
| 0x04 | u32 | offset | Into the text |

The text is null-terminated UTF-8 strings, back to back in the same order as the entries. Much of the English text is lowercase, and some of it has fields like `$playername$`.

## Keys

In the language files, `count` keys follow the text, and then the key names:

| Offset | Type | Name | Notes |
|---|---|---|---|
| 0x00 | u32 | offset | Into the names |
| 0x04 | u32 | flags | `0`, `2`, `4`, `8`, `16` or `32` |

The key names are null-terminated ASCII, like `BALL_NAME`, back to back in the same order as the keys. That order is not the entries' order. It's alphabetical, ignoring case, with `_` before any digit or letter. One key with `::` in its name is out of that order in every language.

## Pattern & Preview

The sample is a small made-up language file in Agents' layout.

<PatternVisualizer pattern={pattern} file={useBaseUrl('/samples/agents-example.str')} visualize={showStgs} />

## Unknowns

- What the key flags mean. In `eng_us.str`, 11,039 of the keys have `0`.
