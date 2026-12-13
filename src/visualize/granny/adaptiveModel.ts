import type { ArithmeticDecoder } from './arithmeticDecoder';

/** All chances together, in the steps that the decoder reads. */
const wholeRange = 0x4000;

/**
 * Learns which values come up often while they are read.
 * The first place stands for "a value that was not seen before".
 */
export class AdaptiveModel {
  private readonly capacity: number;
  private readonly values: number[] = [0];
  private readonly weights: number[] = [4];
  /** Where the range of each known value starts. Only updated now and then. */
  private starts: number[] = [0, wholeRange];
  private total = 4;
  private growth = 4;
  private readonly largestGrowth: number;
  private nextUpdate = 8;
  private readonly decayAt: number;

  constructor(largestValue: number, valueCount: number) {
    this.capacity = valueCount + 1;
    this.decayAt = Math.max(256, Math.min(32 * largestValue, 15160));
    this.largestGrowth = largestValue > 64 ? Math.min(2 * largestValue, Math.floor(this.decayAt / 2) - 32) : 128;
  }

  /** Reads a value. `readNew` reads one that did not come up before. */
  read(decoder: ArithmeticDecoder, readNew: () => number): number {
    if (this.total >= this.nextUpdate) {
      if (this.nextUpdate >= this.decayAt) this.decay();
      this.updateRanges();
    }
    const index = this.readIndex(decoder);
    this.addWeight(index, 1);
    if (index > 0) return this.values[index] ?? 0;

    // Values that were added after the last update have no range yet.
    const rangeCount = this.starts.length;
    if (this.weights.length >= rangeCount && decoder.read(2) === 1) {
      const recent = rangeCount + decoder.read(this.weights.length - rangeCount + 1) - 1;
      this.addWeight(recent, 2);
      return this.values[recent] ?? 0;
    }
    const value = readNew();
    this.values.push(value);
    this.weights.push(0);
    this.addWeight(this.weights.length - 1, 2);
    if (this.weights.length === this.capacity) {
      // Every possible value is known now.
      this.total -= this.weights[0] ?? 0;
      this.weights[0] = 0;
    }
    return value;
  }

  private readIndex(decoder: ArithmeticDecoder): number {
    const position = decoder.peek(wholeRange);
    let index = this.starts.length - 2;
    while (index > 0 && (this.starts[index] ?? 0) > position) index--;
    const start = this.starts[index] ?? 0;
    decoder.accept(wholeRange, start, (this.starts[index + 1] ?? wholeRange) - start);
    return index;
  }

  private addWeight(index: number, weight: number): void {
    this.weights[index] = (this.weights[index] ?? 0) + weight;
    this.total += weight;
  }

  private updateRanges(): void {
    const size = Math.floor((8 * wholeRange) / this.total);
    let start = 0;
    this.starts = this.weights.map((weight) => {
      const own = start;
      start += Math.floor((weight * size) / 8);
      return own;
    });
    this.starts.push(wholeRange);
    if (this.growth > this.largestGrowth / 2) {
      this.nextUpdate = this.total + this.largestGrowth;
    } else {
      this.growth *= 2;
      this.nextUpdate = this.total + this.growth;
    }
  }

  /** Halves all weights, so that recent values count for more, and forgets values that are left with nothing. */
  private decay(): void {
    const { weights } = this;
    weights.forEach((weight, index) => (weights[index] = weight >> 1));
    this.total = weights.reduce((sum, weight) => sum + weight, 0);
    for (let index = 1; index < weights.length; index++) {
      while (index < weights.length && weights[index] === 0) {
        this.swapWithLast(index);
        weights.pop();
        this.values.pop();
      }
    }
    if (weights.length > 1) this.swapWithLast(weights.indexOf(Math.max(...weights.slice(1)), 1));
    if (weights.length < this.capacity && weights[0] === 0) this.addWeight(0, 1);
  }

  private swapWithLast(index: number): void {
    for (const list of [this.weights, this.values]) {
      const last = list.length - 1;
      [list[index], list[last]] = [list[last] ?? 0, list[index] ?? 0];
    }
  }
}
