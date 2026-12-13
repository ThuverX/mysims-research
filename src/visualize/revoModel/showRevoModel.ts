import type { Visualize } from 'imvisualizer';
import { showModel } from '../shared/model/modelView';
import { readMesh } from './readMesh';

/** Shows each mesh of a RevoModel in its own color. */
export const showRevoModel: Visualize = (scene) => {
  const meshes = scene.data.get('model.meshes').children;
  return showModel(scene, Array.from(meshes, readMesh));
};
