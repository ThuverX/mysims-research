import type { Scene } from 'imvisualizer';
import { add, length, scale, subtract, type Vector } from '../shared/model/matrix';
import { showModel } from '../shared/model/modelView';
import type { Part } from '../shared/model/part';
import { ShapeBuilder } from '../shared/model/shapes';
import { targetOfBytes, type Target } from '../shared/target';
import type { GrannyFile } from './grannyFile';
import { readSkeletons, type Bone } from './skeleton';

/** Bones are drawn this thick, as a part of the size of the skeleton. */
const thickness = 0.012;

function createPart(bone: Bone, bones: readonly Bone[], size: number, target: Target): Part {
  const shape = new ShapeBuilder();
  const joint = scale([1, 1, 1], size * thickness * 0.9);
  const [x, y, z] = bone.position;
  const tips: Vector[] = [[joint[0], 0, 0], [0, 0, joint[2]], [-joint[0], 0, 0], [0, 0, -joint[2]]];
  tips.forEach((tip, index) => {
    const next = tips[(index + 1) % tips.length] ?? tip;
    shape.triangle(add(bone.position, tip), [x, y + joint[1], z], add(bone.position, next));
    shape.triangle(add(bone.position, next), [x, y - joint[1], z], add(bone.position, tip));
  });
  const children = bones.filter((other) => bones[other.parent] === bone);
  for (const child of children) {
    const distance = length(subtract(child.position, bone.position));
    if (distance > 0) shape.spike(bone.position, child.position, Math.min(size * thickness, distance * 0.2));
  }
  const parent = bones[bone.parent];
  const place = bone.position.map((value) => value.toFixed(2)).join(', ');
  return {
    target,
    label: `${bone.name}\n${parent ? `Child of ${parent.name}` : 'Root bone'}\nPosition ${place}`,
    ...shape.finish(),
  };
}

/** Shows the rest pose of a rig, with every bone in its own color. */
export function showSkeleton(scene: Scene, file: GrannyFile): () => void {
  const storedData = scene.data.get('sections[0].data');
  const parts = readSkeletons(file).flatMap((bones) => {
    const size = Math.max(...bones.flatMap(({ position }) => bones.map((other) => length(subtract(position, other.position)))), 0) || 1;
    return bones.map((bone) => createPart(bone, bones, size, targetOfBytes(file.storedBytes, bone.offset, bone.size, storedData)));
  });
  return showModel(scene, parts);
}
