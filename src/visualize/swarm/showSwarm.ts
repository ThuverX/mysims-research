import type { Scene } from 'imvisualizer';
import type { Box } from '../shared/flat/box';
import { showPage } from '../shared/flat/flatView';
import type { Page } from '../shared/flat/page';
import { particlesAt, readEffects, type Effect, type Particle } from './swarm';

const margin = 12;
const panelHeight = 202;
const groundTilt = 0.35;

function project({ position: [x, y, z], velocity: [vx, vy, vz], size, stretch, ground, rotation }: Particle) {
  const dy = vy * groundTilt - vz;
  const angle = stretch > 0 && !ground ? Math.atan2(dy, vx) : 0;
  const length = ground ? size : size * (1 + Math.min(Math.hypot(vx, dy) * stretch * 0.12, 3));
  return { x, y: y * groundTilt - z, angle: rotation + angle, size, length };
}

/** Frames each effect based on the visible particles it produces. */
function measureEffect(effect: Effect): Box {
  let left = 0, right = 0, top = 0, bottom = 0;
  for (let frame = 0; frame < 12; frame++) {
    for (const particle of particlesAt(effect, frame / 7)) {
      if (particle.alpha < 0.05 || particle.size === 0) continue;
      const { x, y, size, length } = project(particle);
      const radius = Math.hypot(length, size) / 2;
      left = Math.min(left, x - radius);
      right = Math.max(right, x + radius);
      top = Math.min(top, y - radius);
      bottom = Math.max(bottom, y + radius);
    }
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}

function drawEffect(page: Page, effect: Effect, bounds: Box, box: Box, time: number): void {
  if (!page.isVisible(box)) return;
  const { context, theme } = page;
  const { x, y, width, height } = box;
  page.fill(box, theme.raised);
  page.text(effect.name, x + 12, y + 18, { bold: true, code: true, maxWidth: width - 24 });
  const count = effect.emitters.length;
  const label = `${count} ${count === 1 ? 'emitter' : 'emitters'}`;
  page.text(label, x + 12, y + 37, { color: theme.muted, size: 12, maxWidth: width - 24 });

  const stageTop = y + 48;
  const stageHeight = height - 49;
  const scale = Math.min(width / (bounds.width || 1), stageHeight / (bounds.height || 1)) * 0.86;
  const originX = x + width / 2 - (bounds.x + bounds.width / 2) * scale;
  const originY = stageTop + stageHeight / 2 - (bounds.y + bounds.height / 2) * scale;

  context.save();
  context.beginPath();
  context.rect(x + 1, stageTop, width - 2, stageHeight);
  context.clip();
  context.strokeStyle = theme.muted;
  context.lineWidth = 0.75;

  for (const particle of particlesAt(effect, time)) {
    if (particle.alpha === 0 || particle.size === 0) continue;
    const { x, y, angle, size, length } = project(particle);
    const w = length * scale;
    const h = size * scale;
    context.save();
    context.translate(originX + x * scale, originY + y * scale);
    if (particle.ground) context.scale(1, groundTilt);
    context.rotate(angle);
    context.globalAlpha = particle.alpha;
    context.fillStyle = particle.color;
    context.fillRect(-w / 2, -h / 2, w, h);
    context.strokeRect(-w / 2, -h / 2, w, h);
    context.restore();
  }
  context.restore();

  page.mark(effect.target, box, `${effect.name}\n${label}`);
}

export function showSwarm(scene: Scene): () => void {
  const effects = readEffects(scene.data).map((effect) => ({ effect, bounds: measureEffect(effect) }));
  let time = 0;
  scene.canvas.setAttribute('aria-label', 'Swarm particle effect preview');

  return showPage(scene, (page) => {
    if (effects.length === 0) {
      page.text('No particle effects supported by this preview were found.', margin, 24, { maxWidth: page.width - 2 * margin });
      return 48;
    }
    if (page.width <= 2 * margin + 2) return 0;
    let top = margin;
    for (const { effect, bounds } of effects) {
      drawEffect(page, effect, bounds, { x: margin, y: top, width: page.width - 2 * margin, height: panelHeight }, time);
      top += panelHeight + margin;
    }
    return top;
  }, effects.length === 0 ? undefined : (redraw) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'imv-button';
    button.style.margin = '8px 12px 0';
    scene.canvas.parentElement?.before(button);

    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let playing = !motion.matches;
    let visible = false;
    let frame = 0;
    let previous: number | undefined;

    const tick = (now: number): void => {
      time += previous === undefined ? 0 : Math.min((now - previous) / 1000, 0.05);
      previous = now;
      redraw();
      frame = requestAnimationFrame(tick);
    };
    const update = (): void => {
      cancelAnimationFrame(frame);
      previous = undefined;
      button.textContent = playing ? 'Pause animation' : 'Play animation';
      if (playing && visible) frame = requestAnimationFrame(tick);
    };
    const followMotion = (): void => {
      playing = !motion.matches;
      update();
    };
    button.onclick = () => {
      playing = !playing;
      update();
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? false;
      update();
    });
    observer.observe(scene.canvas);
    motion.addEventListener('change', followMotion);
    update();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      motion.removeEventListener('change', followMotion);
      button.remove();
    };
  });
}
