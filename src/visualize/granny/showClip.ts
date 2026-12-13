import type { Scene } from 'imvisualizer';
import { showPage } from '../shared/flat/flatView';
import type { Page } from '../shared/flat/page';
import { inkOn } from '../shared/flat/page';
import { targetOfBytes, type Target } from '../shared/target';
import { paletteColor } from '../shared/theme';
import { readClips, type Clip, type KeyTimes } from './clip';
import type { GrannyFile, GrannyObject } from './grannyFile';

const margin = 12;
const nameWidth = 150;
const rowHeight = 22;
const eventHeight = 26;
const headerHeight = 58;

/** The three curves of a bone, with their place in the palette and in the row. */
const curves = [
  { key: 'position', name: 'Position', color: 0 },
  { key: 'orientation', name: 'Rotation', color: 1 },
  { key: 'scale', name: 'Scale', color: 2 },
] as const;

interface Timeline {
  readonly clip: Clip;
  /** Events may happen before the clip starts. */
  readonly start: number;
  readonly eventRows: readonly { readonly name: string; readonly events: readonly { readonly time: number; readonly text: string; readonly target: Target }[] }[];
  readonly boneRows: readonly { readonly track: Clip['tracks'][number]; readonly target: Target }[];
}

/** Picks round steps for the time axis, about one for every 70 pixels. */
function timeStep(duration: number, width: number): number {
  const steps = [0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 30, 60];
  return steps.find((step) => (duration / step) * 70 <= width) ?? 120;
}

function drawTimeline(page: Page, { clip, start, eventRows, boneRows }: Timeline, top: number): number {
  const { theme } = page;
  const left = margin + nameWidth;
  const width = page.width - left - margin * 2;
  const duration = clip.duration - start || 1;
  const placeOf = (time: number): number => left + ((time - start) / duration) * width;
  const bottom = top + headerHeight + eventRows.length * eventHeight + boneRows.length * rowHeight;

  page.text(clip.name, margin, top + 18, { bold: true, size: 14, maxWidth: page.width - 320 });
  let legend = page.width - margin;
  for (const { name, color } of [...curves].reverse()) {
    legend -= page.measure(name, { size: 12 });
    page.text(name, legend, top + 18, { size: 12, color: theme.muted });
    page.fill({ x: legend - 13, y: top + 14, width: 8, height: 8 }, paletteColor(theme, color), 2);
    legend -= 28;
  }

  const step = timeStep(duration, width);
  for (let time = Math.ceil(start / step) * step; time <= clip.duration + 1e-6; time += step) {
    page.text(`${Number(time.toFixed(2))}s`, placeOf(time), top + 42, { size: 11, color: theme.muted, align: 'center' });
    page.fill({ x: placeOf(time) - 0.5, y: top + headerHeight - 6, width: 1, height: bottom - top - headerHeight + 6 }, theme.line, 0);
  }

  let y = top + headerHeight;
  for (const { name, events } of eventRows) {
    page.text(name, margin, y + eventHeight / 2, { size: 12, bold: true, maxWidth: nameWidth - 12 });
    events.forEach(({ time, text, target }, index) => {
      const x = placeOf(time);
      const next = events[index + 1];
      const room = (next ? placeOf(next.time) : page.width - margin) - x - 4;
      const box = { x, y: y + 3, width: Math.max(8, Math.min(room, page.measure(text, { size: 11 }) + 14)), height: eventHeight - 6 };
      const color = paletteColor(theme, 6);
      page.fill(box, color, 5);
      page.text(text, x + 7, y + eventHeight / 2, { size: 11, color: inkOn(color), maxWidth: box.width - 12 });
      page.mark(target, box, `${name} at ${time.toFixed(2)}s\n${text}`, 5);
    });
    y += eventHeight;
  }

  boneRows.forEach(({ track, target }, index) => {
    const box = { x: margin - 6, y, width: page.width - margin * 2 + 12, height: rowHeight };
    if (page.isVisible(box)) {
      if (index % 2 === 0) page.fill(box, `${theme.muted}14`, 4);
      page.text(track.bone, margin, y + rowHeight / 2, { size: 12, maxWidth: nameWidth - 12 });
      curves.forEach(({ key, color }, lane) => {
        drawKeys(page, track[key].map(placeOf), y + 5 + lane * 6, paletteColor(theme, color));
      });
    }
    const counts = curves.map(({ key, name }) => `${name}: ${track[key].length || 'no'} keys`);
    page.mark(target, box, [track.bone, ...counts].join('\n'), 4);
    y += rowHeight;
  });
  return bottom + margin;
}

function drawKeys(page: Page, places: KeyTimes, y: number, color: string): void {
  const [first] = places;
  const last = places.at(-1);
  if (first === undefined || last === undefined) return;
  page.fill({ x: first, y: y - 0.75, width: last - first, height: 1.5 }, `${color}66`, 0);
  for (const x of places) page.fill({ x: x - 2, y: y - 2.5, width: 4, height: 5 }, color, 1.5);
}

/** Shows when each bone of an animation has a key, and which events happen. */
export function showClip(scene: Scene, file: GrannyFile): () => void {
  const storedData = scene.data.get('sections[0].data');
  const targetOf = ({ offset, size }: GrannyObject): Target => targetOfBytes(file.storedBytes, offset, size, storedData);
  const timelines = readClips(file).map((clip): Timeline => {
    const eventRows = clip.eventTracks.map(({ name, events }) => ({
      name,
      events: events.map(({ time, text, source }) => ({ time, text, target: targetOf(source) })),
    }));
    return {
      clip,
      start: Math.min(0, ...eventRows.flatMap(({ events }) => events.map(({ time }) => time))),
      eventRows,
      boneRows: clip.tracks.map((track) => ({ track, target: targetOf(track.source) })),
    };
  });
  return showPage(scene, (page) => timelines.reduce((top, timeline) => drawTimeline(page, timeline, top), 0));
}
