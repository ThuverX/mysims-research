import type { Visualize } from 'imvisualizer';
import { GrannyFile } from './grannyFile';
import { showClip } from './showClip';
import { showSkeleton } from './showSkeleton';

/** Shows a rig as a skeleton, and a clip as a timeline. */
export const showGranny: Visualize = (scene) => {
  const file = new GrannyFile(scene.data);
  return file.root.list('Skeletons').length > 0 ? showSkeleton(scene, file) : showClip(scene, file);
};
