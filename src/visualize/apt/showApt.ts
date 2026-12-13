import type { Visualize } from 'imvisualizer';
import type { Box } from '../shared/flat/box';
import { showPage } from '../shared/flat/flatView';
import { countOf } from '../shared/flat/format';
import { inkOn, type Page } from '../shared/flat/page';
import { isSelected } from '../shared/target';
import { paletteColor, type Theme } from '../shared/theme';
import { characterTypes, readMovie, type Character, type Movie, type Timeline } from './movie';
import { fullestFrame, nameOf, readStage, type StageItem } from './stage';

const margin = 12;
const headerHeight = 34;
const stageHeight = 250;
const depthWidth = 46;
const rowHeight = 20;
const rulerHeight = 22;
const chipWidth = 96;
const chipHeight = 26;
const otherColor = '#8a8f98';

/** The types that occur most get the colors that are furthest apart. */
const typeColors: readonly string[] = ['Shape', 'Sprite', 'Text', 'Image', 'Button', 'Movie', 'Morph', 'Static text'];

/**
 * Shows what is on the stage in one frame, when everything comes and goes, and the list of characters.
 * A click on a frame shows that frame, and a click on a sprite shows its own stage.
 */
export const showApt: Visualize = (scene) => {
  const movie = readMovie(scene.data);
  const playable = [movie.main, ...movie.characters.values()].filter(({ timeline }) => timeline);
  let activeCharacter = movie.main;
  let frameIndex = fullestFrame(timelineOf(activeCharacter));

  const followSelection = (): void => {
    const selected = playable.find(({ target }) => isSelected(target, scene.selection));
    if (!selected) return;
    const timeline = timelineOf(selected);
    const selectedFrame = timeline.frames.findIndex(({ target }) => isSelected(target, scene.selection));
    if (selected !== activeCharacter || selectedFrame >= 0) {
      frameIndex = selectedFrame >= 0 ? selectedFrame : fullestFrame(timeline);
    }
    activeCharacter = selected;
  };
  followSelection();
  const stopFollowing = scene.onSelectionChange(followSelection);

  const stopPage = showPage(scene, (page) => {
    const timeline = timelineOf(activeCharacter);
    const items = readStage(movie, timeline, frameIndex);
    drawHeader(page, movie, activeCharacter, timeline, frameIndex);
    drawStage(
      page,
      items,
      { x: margin, y: headerHeight, width: page.width - margin * 2, height: stageHeight },
      activeCharacter === movie.main ? movie : undefined,
    );
    const timelineBottom = drawTimeline(page, movie, timeline, frameIndex, headerHeight + stageHeight + 10);
    const charactersBottom = drawCharacters(page, movie, activeCharacter, timelineBottom + 12);
    return charactersBottom + margin;
  });
  return () => {
    stopFollowing();
    stopPage();
  };
};

const timelineOf = (character: Character): Timeline => character.timeline?.() ?? { frames: [], placements: [] };

function drawHeader(page: Page, movie: Movie, activeCharacter: Character, { frames }: Timeline, frameIndex: number): void {
  const isMain = activeCharacter === movie.main;
  const title = isMain ? 'Movie' : nameOf(activeCharacter, activeCharacter.id);
  const titleWidth = page.text(title, margin, headerHeight / 2 + 1, { bold: true });
  const movieDetails = isMain ? ` · ${movie.width} × ${movie.height} · ${movie.frameTime} ms per frame` : '';
  const details = `Frame ${frames.length === 0 ? 0 : frameIndex + 1} of ${frames.length}${movieDetails}`;
  page.text(details, margin + titleWidth + 10, headerHeight / 2 + 1, {
    size: 12,
    color: page.theme.muted,
    maxWidth: page.width - titleWidth - margin * 3,
  });
}

function drawStage(page: Page, items: readonly StageItem[], box: Box, screen: Movie | undefined): void {
  const { context, theme } = page;
  page.fill(box, theme.raised);
  const view = viewOf(items, screen);
  const padding = 10;
  const scale = Math.min((box.width - padding * 2) / view.width, (box.height - padding * 2) / view.height);
  const left = box.x + (box.width - view.width * scale) / 2;
  const top = box.y + (box.height - view.height * scale) / 2;

  context.save();
  context.beginPath();
  context.rect(box.x, box.y, box.width, box.height);
  context.clip();
  if (screen) page.fill({ x: left, y: top, width: view.width * scale, height: view.height * scale }, theme.surface, 3);
  if (items.length === 0) {
    page.text('Nothing is on the stage in this frame', box.x + box.width / 2, box.y + box.height / 2, {
      color: theme.muted,
      align: 'center',
    });
  }

  for (const item of items) {
    const corners = item.corners.map(([x, y]) => [left + (x - view.x) * scale, top + (y - view.y) * scale] as const);
    drawStageItem(page, item, corners, box);
  }
  context.restore();
}

/** The part of the stage that should be in view: the screen, or everything in a sprite. */
function viewOf(items: readonly StageItem[], screen: Movie | undefined): Box {
  if (screen && screen.width > 0 && screen.height > 0) return { x: 0, y: 0, width: screen.width, height: screen.height };

  const corners = items.flatMap((item) => item.corners);
  if (corners.length === 0) return { x: 0, y: 0, width: 1, height: 1 };

  const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  return {
    x: left,
    y: top,
    width: Math.max(1, Math.max(...xs) - left),
    height: Math.max(1, Math.max(...ys) - top),
  };
}

function drawStageItem(
  page: Page,
  { target, type, name, label }: StageItem,
  corners: readonly (readonly [number, number])[],
  stage: Box,
): void {
  const { context, theme } = page;
  const color = typeColor(theme, type);
  const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
  // Something of unknown size gets a small dot.
  const dotPadding = corners.length === 1 ? 5 : 0;
  const left = Math.max(stage.x, Math.min(...xs) - dotPadding);
  const top = Math.max(stage.y, Math.min(...ys) - dotPadding);
  const width = Math.min(stage.x + stage.width, Math.max(...xs) + dotPadding) - left;
  const height = Math.min(stage.y + stage.height, Math.max(...ys) + dotPadding) - top;
  if (width <= 0 || height <= 0) return;

  context.beginPath();
  if (dotPadding > 0) context.arc(left + dotPadding, top + dotPadding, dotPadding - 1, 0, Math.PI * 2);
  else corners.forEach(([x, y]) => context.lineTo(x, y));
  context.closePath();
  context.fillStyle = `${color}${page.isActive(target) ? '99' : '40'}`;
  context.fill();
  context.strokeStyle = color;
  context.lineWidth = 1.5;
  context.stroke();

  if (width > 50 && height > 16) {
    page.text(name, left + width / 2, top + height / 2, { size: 11, align: 'center', maxWidth: width - 8 });
  }
  page.mark(target, { x: left, y: top, width, height }, label, 3);
}

/** Draws a row for each depth, with a bar from when something is placed until it is removed. */
function drawTimeline(page: Page, movie: Movie, { frames, placements }: Timeline, current: number, top: number): number {
  if (frames.length === 0) return top;
  const { theme } = page;
  const depths = [...new Set(placements.map(({ depth }) => depth))].sort((a, b) => b - a);
  const left = margin + depthWidth;
  const frameWidth = (page.width - margin - left) / frames.length;
  const bottom = top + rulerHeight + depths.length * rowHeight;
  const numberStep = [1, 2, 5, 10, 20, 50, 100, 200, 500].find((step) => step * frameWidth > 28) ?? 1000;

  page.text('Depth', margin, top + rulerHeight / 2, { size: 11, color: theme.muted });
  frames.forEach(({ target, labels, hasScript }, index) => {
    const box = { x: left + index * frameWidth, y: top, width: frameWidth, height: rulerHeight - 2 };
    if (index === current) page.fill({ ...box, height: bottom - top }, `${theme.text}1f`, 3);
    if (labels.length > 0 || hasScript) {
      page.fill({ ...box, y: top + rulerHeight - 5, height: 3 }, paletteColor(theme, labels.length > 0 ? 6 : 3), 1);
    }
    const title = labels[0] ?? (index % numberStep === 0 ? `${index + 1}` : '');
    page.text(title, box.x + 3, top + 9, { size: 10, color: theme.muted, maxWidth: Math.max(frameWidth - 4, 24) });
    const details = [
      labels.length > 0 ? `Label: ${labels.join(', ')}` : '',
      hasScript ? 'Runs a script' : '',
    ].filter((line) => line !== '');
    page.mark(target, box, [`Frame ${index + 1}`, ...details].join('\n'), 3);
  });

  depths.forEach((depth, row) => page.text(`${depth}`, margin, top + rulerHeight + (row + 0.5) * rowHeight, { size: 11, color: theme.muted }));
  for (const { target, depth, characterId, name, start, end } of placements) {
    const character = movie.characters.get(characterId);
    const title = name ?? nameOf(character, characterId);
    const color = typeColor(theme, character?.type ?? 0);
    const box = {
      x: left + start * frameWidth,
      y: top + rulerHeight + depths.indexOf(depth) * rowHeight + 1,
      width: Math.max(2, (end - start) * frameWidth - 1),
      height: rowHeight - 2,
    };
    page.fill(box, color, 4);
    if (box.width > 30) page.text(title, box.x + 6, box.y + box.height / 2, { size: 11, color: inkOn(color), maxWidth: box.width - 10 });
    const range = end - start === 1 ? `Frame ${start + 1}` : `Frames ${start + 1} to ${end}`;
    const details = [title, name === undefined ? '' : nameOf(character, characterId), `${range} at depth ${depth}`];
    page.mark(target, box, details.filter((line) => line !== '').join('\n'), 4);
  }
  return bottom;
}

function drawCharacters(page: Page, movie: Movie, activeCharacter: Character, top: number): number {
  const { theme } = page;
  const characters = Array.from(movie.characters.values());
  page.text(countOf(characters.length, 'character'), margin, top + 8, { bold: true });
  const columns = Math.max(1, Math.floor((page.width - margin * 2) / chipWidth));
  const width = (page.width - margin * 2) / columns;
  characters.forEach((character, index) => {
    const box = {
      x: margin + (index % columns) * width,
      y: top + 22 + Math.floor(index / columns) * chipHeight,
      width: width - 4,
      height: chipHeight - 4,
    };
    const color = typeColor(theme, character.type);
    const name = nameOf(character, character.id);
    const isActive = character === activeCharacter;
    page.fill(box, isActive ? color : `${color}33`, 5);
    page.fill({ x: box.x + 6, y: box.y + 7, width: 8, height: 8 }, isActive ? inkOn(color) : color, 2);
    page.text(name, box.x + 19, box.y + box.height / 2, {
      size: 11,
      color: isActive ? inkOn(color) : theme.text,
      maxWidth: box.width - 24,
    });

    const details = character.timeline
      ? 'Click to show its stage'
      : character.bounds
        ? `${character.bounds.width.toFixed(0)} × ${character.bounds.height.toFixed(0)} pixels`
        : '';
    page.mark(character.target, box, [name, details].filter((line) => line !== '').join('\n'), 5);
  });
  return top + 22 + Math.ceil(characters.length / columns) * chipHeight;
}

function typeColor(theme: Theme, type: number): string {
  const index = typeColors.indexOf(characterTypes[type] ?? '');
  return index < 0 ? otherColor : paletteColor(theme, index);
}
