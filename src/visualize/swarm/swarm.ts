import type { PatternData, PatternNode } from 'imvisualizer';
import { targetOfAll, type Target } from '../shared/target';

type Vector = readonly [x: number, y: number, z: number];
type Range = readonly [value: number, variation: number];
const axes = [0, 1, 2] as const;

interface Emitter {
  readonly rate: number;
  readonly life: Range;
  readonly radius: number;
  readonly offset: Vector;
  readonly direction: Vector;
  readonly spread: Vector;
  readonly speed: Range;
  readonly gravity: number;
  readonly drag: number;
  readonly wind: Vector;
  readonly size: readonly number[];
  readonly sizeVariation: number;
  readonly alpha: readonly number[];
  readonly color: string;
  readonly rotation: readonly number[];
  readonly rotationVariation: number;
  readonly ground: boolean;
  readonly stretch: number;
}

export interface Effect {
  readonly name: string;
  readonly emitters: readonly Emitter[];
  readonly target: Target;
}

type Command = readonly string[];
interface Block {
  readonly name: string;
  readonly header: PatternNode;
  readonly lines: { readonly node: PatternNode; readonly words: Command }[];
}

function option(words: Command, name: string): Command {
  const start = words.indexOf(`-${name}`);
  return start < 0 ? [] : words.slice(start + 1);
}

function number(word: string | undefined, fallback = 0): number {
  const value = Number(word);
  return Number.isFinite(value) ? value : fallback;
}

function vector(word: string | undefined, fallback: Vector = [0, 0, 0]): Vector {
  const [x, y, z] = word?.slice(1, -1).split(',') ?? [];
  return [number(x, fallback[0]), number(y, fallback[1]), number(z, fallback[2])];
}

function curve(words: Command, fallback: number): number[] {
  const firstOption = words.findIndex((word) => /^-[a-z]/i.test(word));
  const values = (firstOption < 0 ? words : words.slice(0, firstOption)).map(Number).filter(Number.isFinite);
  return values.length ? values : [fallback];
}

function readEmitter({ lines }: Block): Emitter {
  const commands = new Map(lines.map(({ words: [command, ...args] }) => [command, args]));
  const get = (name: string): Command => commands.get(name) ?? [];
  const [life, lifeVariation] = get('life');
  const emit = get('emit');
  const source = get('source');
  const force = get('force');
  const [direction, spread] = option(emit, 'dir');
  const [speed, speedVariation] = option(emit, 'speed');
  const [wind, strength] = option(force, 'wind');
  const [windX, windY, windZ] = vector(wind);
  const windStrength = number(strength);
  const size = get('size');
  const rotation = get('rotate');
  const color = vector(get('color')[0], [1, 1, 1]);
  const color255 = vector(get('color255')[0], [color[0] * 255, color[1] * 255, color[2] * 255]);
  return {
    rate: Math.max(0, number(get('rate')[0])),
    life: [Math.max(0, number(life, 1)), Math.abs(number(lifeVariation))],
    radius: Math.abs(number(option(source, 'circle')[0])),
    offset: vector(option(source, 'offset')[0]),
    direction: vector(direction, [0, 0, 1]),
    spread: vector(spread),
    speed: [number(speed), number(speedVariation)],
    gravity: number(option(force, 'gravity')[0]),
    drag: Math.max(0, number(option(force, 'drag')[0])),
    wind: [windX * windStrength, windY * windStrength, windZ * windStrength],
    size: curve(size, 0.1),
    sizeVariation: number(option(size, 'vary')[0]),
    alpha: curve(get('alpha'), 1),
    color: `rgb(${color255.join(', ')})`,
    rotation: curve(rotation, 0),
    rotationVariation: number(option(rotation, 'vary')[0]),
    ground: get('align')[0] === 'ground',
    stretch: Math.max(0, number(get('stretch')[0])),
  };
}

/** Reads the emitter and effect commands supported by the preview from the pattern's lines. */
export function readEffects(data: PatternData): Effect[] {
  const emitters = new Map<string, Block>();
  const effects: Block[] = [];
  let block: Block | undefined;
  const decoder = new TextDecoder();

  for (const node of data.get('lines').children) {
    const text = decoder.decode(data.bytes.subarray(node.offset, node.offset + node.size));
    const words = text.split('#', 1)[0]?.match(/\([^)]*\)|[^\s()]+/g) ?? [];
    const [command, name] = words;
    if (command === 'end') {
      block = undefined;
    } else if (command && block) {
      block.lines.push({ node, words });
    } else if (name && (command === 'particles' || command === 'effect')) {
      block = { name, header: node, lines: [] };
      if (command === 'particles') emitters.set(name, block);
      else effects.push(block);
    }
  }

  const definitions = new Map([...emitters].map(([name, block]) => [name, { block, emitter: readEmitter(block) }]));
  return effects.flatMap(({ name, header, lines }) => {
    const members = lines.flatMap(({ words: [command, reference] }) => {
      const definition = reference && command === 'particles' ? definitions.get(reference) : undefined;
      return definition ? [definition] : [];
    });
    if (members.length === 0) return [];
    return [{
      name,
      emitters: members.map(({ emitter }) => emitter),
      target: targetOfAll(header, ...lines.map(({ node }) => node),
        ...members.flatMap(({ block }) => [block.header, ...block.lines.map(({ node }) => node)])),
    }];
  });
}

const vary = ([value, variation]: Range, random: number): number => value + variation * (random * 2 - 1);
const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

function sample(values: readonly number[], age: number): number {
  const index = age * (values.length - 1);
  const left = values[Math.floor(index)] ?? 0;
  return left + ((values[Math.ceil(index)] ?? left) - left) * (index % 1);
}

/** Keeps each particle's variation constant for its whole lifetime. */
function randomFor(seed: number): () => number {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
}

export interface Particle {
  readonly position: Vector;
  readonly velocity: Vector;
  readonly size: number;
  readonly alpha: number;
  readonly color: string;
  readonly rotation: number;
  readonly ground: boolean;
  readonly stretch: number;
}

/** Samples a steady stream of live particles at a given time, including those emitted before time zero. */
export function* particlesAt(effect: Effect, time: number): Iterable<Particle> {
  for (const [index, emitter] of effect.emitters.entries()) {
    const rate = Math.min(emitter.rate, 240);
    const maxLife = Math.min(emitter.life[0] + emitter.life[1], 10);
    if (rate === 0 || maxLife === 0) continue;

    const last = Math.floor(time * rate);
    const first = Math.max(last - 480, Math.ceil((time - maxLife) * rate));
    for (let i = first; i <= last; i++) {
      const random = randomFor(Math.imul(i, 1597334677) ^ Math.imul(index + 1, 3812015801));
      const age = Math.max(0, time - i / rate);
      const life = vary(emitter.life, random());
      if (age >= life) continue;

      const angle = random() * Math.PI * 2;
      const radius = Math.sqrt(random()) * emitter.radius;
      const [x, y, z] = emitter.offset;
      const start: Vector = [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, z];
      const direction = axes.map((axis) => vary([emitter.direction[axis], emitter.spread[axis]], random()));
      const speed = vary(emitter.speed, random()) / (Math.hypot(...direction) || 1);
      const { drag, wind, gravity } = emitter;
      const decay = Math.exp(-drag * age);
      const travel = drag > 1e-4 ? -Math.expm1(-drag * age) / drag : age;
      const fall = drag > 1e-4 ? (age - travel) / drag : age * age / 2;
      const move = (axis: 0 | 1 | 2) => {
        const velocity = (direction[axis] ?? 0) * speed;
        const acceleration = wind[axis] - (axis === 2 ? gravity : 0);
        return {
          position: start[axis] + velocity * travel + acceleration * fall,
          velocity: velocity * decay + acceleration * travel,
        };
      };
      const mx = move(0);
      const my = move(1);
      const mz = move(2);
      yield {
        position: [mx.position, my.position, mz.position],
        velocity: [mx.velocity, my.velocity, mz.velocity],
        size: clamp(vary([sample(emitter.size, age / life), emitter.sizeVariation], random()), 0, 4),
        alpha: clamp(sample(emitter.alpha, age / life), 0, 1),
        color: emitter.color,
        rotation: vary([sample(emitter.rotation, age / life), emitter.rotationVariation], random()) * Math.PI * 2,
        ground: emitter.ground,
        stretch: emitter.stretch,
      };
    }
  }
}
