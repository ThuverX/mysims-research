import { findNames, nameOf } from './boneNames';
import { namesByHash } from '../shared/hash';
import type { GrannyFile, GrannyObject } from './grannyFile';

/** The moments at which a curve has a key, in seconds. */
export type KeyTimes = readonly number[];

export interface Track {
  readonly bone: string;
  readonly position: KeyTimes;
  readonly orientation: KeyTimes;
  readonly scale: KeyTimes;
  readonly source: GrannyObject;
}

export interface ClipEvent {
  readonly time: number;
  readonly text: string;
  readonly source: GrannyObject;
}

export interface EventTrack {
  readonly name: string;
  readonly events: readonly ClipEvent[];
}

export interface Clip {
  readonly name: string;
  readonly duration: number;
  readonly tracks: readonly Track[];
  readonly eventTracks: readonly EventTrack[];
}

/** How many numbers of `KnotsControls` belong to each key, for the formats where that is always the same. */
const numbersPerKey: Readonly<Record<number, number>> = { 8: 4, 9: 4, 10: 4, 11: 4, 12: 2, 13: 4, 14: 2, 15: 4, 16: 2, 17: 2, 18: 2 };

/** Only the upper half of the scale is stored. */
function floatFromUpperHalf(half: number): number {
  const view = new DataView(new ArrayBuffer(4));
  view.setUint16(0, half);
  return view.getFloat32(0);
}

/** Reads the times of the keys. Curves that stay the same the whole time have none. */
function readKeyTimes(curve: GrannyObject | undefined): KeyTimes {
  const data = curve?.object('CurveData');
  const header = data?.members[0];
  if (!data || !header) return [];
  // The name of the header differs for each format, but it always comes first.
  const [format = 0] = data.objectOf(header)?.numbers('Format') ?? [];
  if (format === 1) return data.numbers('Knots');

  const numbers = data.numbers('KnotsControls');
  const dimension = data.numbers('ControlScaleOffsets').length / 2;
  const perKey = format === 6 || format === 7 ? dimension + 1 : numbersPerKey[format];
  if (!perKey) return [];
  const [fullScale] = data.numbers('OneOverKnotScale');
  const [halfScale] = data.numbers('OneOverKnotScaleTrunc');
  const scale = fullScale ?? (halfScale === undefined ? 1 : floatFromUpperHalf(halfScale));
  return numbers.slice(0, Math.floor(numbers.length / perKey)).map((knot) => knot / scale);
}

/** Kingdom stores its events as bytes. Most of those are text too. */
function readEventText(entry: GrannyObject, names: ReadonlyMap<number, string>): string {
  const text = entry.text('Text');
  if (text !== undefined) return nameOf(text, names);
  const bytes = entry.numbers('Text');
  const end = bytes.indexOf(0);
  const start = end < 0 ? bytes : bytes.slice(0, end);
  const isText = start.length > 0 && start.every((byte) => byte >= 0x20 && byte < 0x7f);
  return isText ? String.fromCharCode(...start) : bytes.map((byte) => byte.toString(16).padStart(2, '0')).join(' ');
}

/** MySims has its events in `TextTracks`. Kingdom has the same tracks in a member of which only the hash is known. */
function readEventTracks(group: GrannyObject, names: ReadonlyMap<number, string>): EventTrack[] {
  const extended = group.object('ExtendedData');
  const inExtended = extended?.members.flatMap((member) => extended.entriesOf(member)) ?? [];
  return [...group.list('TextTracks'), ...inExtended].map((track) => ({
    name: nameOf(track.text('Name'), names),
    events: track.list('Entries').map((entry) => ({
      time: entry.numbers('TimeStamp')[0] ?? 0,
      text: readEventText(entry, names),
      source: entry,
    })),
  }));
}

const eventTrackNames = ['expression', 'SnapEvents', 'SoundEvents', 'VoxEvents', 'FxEvents', 'XEvents'];

export function readClips(file: GrannyFile): Clip[] {
  const names = new Map([...namesByHash(eventTrackNames), ...findNames(file.bytes)]);
  return file.root.list('Animations').map((animation) => {
    const groups = animation.list('TrackGroups');
    return {
      name: nameOf(animation.text('Name'), names),
      duration: animation.numbers('Duration')[0] ?? 0,
      tracks: groups.flatMap((group) => group.list('TransformTracks')).map((track) => ({
        bone: nameOf(track.text('Name'), names),
        position: readKeyTimes(track.object('PositionCurve')),
        orientation: readKeyTimes(track.object('OrientationCurve')),
        scale: readKeyTimes(track.object('ScaleShearCurve')),
        source: track,
      })),
      eventTracks: groups.flatMap((group) => readEventTracks(group, names)).filter(({ events }) => events.length > 0),
    };
  });
}
