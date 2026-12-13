import { hex, namesByHash } from '../shared/hash';

/** The names from the Vault page. The files hold only their hashes. */
const typeNames = [
  'EA.Reflection.Bool', 'EA.Reflection.Int8', 'EA.Reflection.Int16', 'EA.Reflection.Int32', 'EA.Reflection.Int64',
  'EA.Reflection.UInt8', 'EA.Reflection.UInt16', 'EA.Reflection.UInt32', 'EA.Reflection.UInt64', 'EA.Reflection.Float', 'EA.Reflection.Text',
  'Attrib.Types.Vector2', 'Attrib.Types.Vector3', 'Attrib.Types.Vector4', 'Attrib.Types.Quaternion', 'Attrib.Types.FloatColour',
  'Attrib.CollectionKey', 'Attrib.RefSpec', 'MySims.AssetSpec', 'MySims.HALString', 'MySims.PaintInfoEntry', 'MySims.CASAssetInfo',
  'GameObject.ComponentSet', 'AttribClass',
];

const classNames = [
  'world', 'buildable_region', 'portal', 'block', 'character', 'cas_asset', 'cas_context', 'locator_node', 'camera', 'reward',
  'fishingcursor', 'gesture', 'inventory', 'paint_kit', 'ui_inventory', 'island', 'resource',
];

const fieldNames = [
  'Model', 'ChildRefSpecs', 'GameObjects_ScriptOwned', 'CharacterMapName', 'CritterMapName', 'CameraAngle', 'SafeStartPosition', 'Camera',
  'InteriorWorld', 'Position', 'Orientation', 'MaterialAssignments', 'MotionPath', 'ScriptName', 'ConnectedWorld', 'ConnectedPortal',
  'HeadModel', 'BodyModel', 'AlternateHeadModel', 'AlternateBodyModel', 'AccessoryModel', 'Rig', 'FullName', 'ShortName', 'VoxGroup',
  'PlayerHeadModel', 'SkinToneIndex', 'AssetInfo', 'HairMaterials', 'HatMaterials', 'BodyMaterials', 'SkinMask', 'Assets', 'CASWorld',
  'InitialZoom', 'TargetHeight', 'TiltAngleMinZoom', 'TiltAngleMaxZoom', 'ZoomMinDistance', 'ZoomMaxDistance', 'FOV', 'default',
  'RelationshipCharacter', 'RelationshipPoints', 'RewardDialogTitle', 'RewardDialogMessage', 'Ambients', 'Item_List', 'paints',
];

const names = namesByHash([...typeNames, ...classNames, ...fieldNames]);

export const vaultName = (hash: number): string => names.get(hash) ?? hex(hash);

/** The last part of a type name, which is enough to recognize it. */
export const shortTypeName = (hash: number): string => vaultName(hash).split('.').at(-1) ?? '';
