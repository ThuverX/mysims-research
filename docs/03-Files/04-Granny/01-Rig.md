import useBaseUrl from '@docusaurus/useBaseUrl';
import { PatternVisualizer } from 'imvisualizer';
import pattern from '!!raw-loader!/src/visualize/granny/granny.hexpat';
import { showGranny } from '/src/visualize/granny/showGranny';

# Rig

Rigs are the skeletons used by models and animations. They are [Granny](./index.md) files, and
the [clips](./02-Clip.mdx) are the animations that move them.

| | |
|---|---|
| Type id | `0x8EAF13DE` in MySims and Kingdom, `0x4672E5BD` in Agents |
| Extension | `.rig` |
| Format | [Granny 2](./index.md), compressed with Oodle1 |

The biggest rig is the one used by all the MySims characters, `GameData/Characters/skeleton-rig.rig`,
with 40 bones. The biggest one in Kingdom has 39 bones, and the smallest rigs have just one.

## Skeletons

The root object contains a list of skeletons, and each skeleton has a list of bones:

```
Skeletons[]:
  Name
  Bones[]:
    Name
    ParentIndex             -1 for a root
    Transform               The rest pose, relative to the parent
    InverseWorldTransform   16 floats
```

A bone's parent always comes before the bone in the list, so you can go through the bones in
order and the parent will already be done.

`Transform` is a Granny [transform](./index.md#transform). To get the bone's position in the world,
combine it with its parent's: `world = local × parentWorld`. Granny uses row vectors, so if you use
column vectors you have to transpose the matrices.

Despite the name, `InverseWorldTransform` is the inverse of the bone's **local** transform, and not
of its world transform. Only 4 bones in all the MySims and Kingdom rigs don't follow this.

The rest pose is also the bind pose of the models that use the rig. See
[Win32 Model](../02-Model/01-Win32Model.mdx) and [RevoModel](../02-Model/02-RevoModel.md).

## Bone names

MySims stores the bone names as text. Kingdom and Agents store them as an [FNV32](../../05-FNV.md)
hash, like all their other strings.

Kingdom's rigs do also have their bone names as text, in their `ExtendedData`. It's a list of names
with a NUL after each. You can use them to name the bones, and also the tracks in the clips, since
those use the same hashes.

## Pattern & Preview

<PatternVisualizer pattern={pattern} file={useBaseUrl('/samples/skeleton-rig.rig')} visualize={showGranny} className="preview-tall" />

## Which rig does a clip use?

A clip doesn't say which rig it's for. Each track in a clip is for one bone, so look for the rig
that has a bone for every track. All the clips in both games have one. Most of them are for the
character skeleton.

Models can't really be matched by bone names, since names like `root` show up in lots of rigs.
Comparing the model's bind pose to each rig's rest pose works better.
