/** Reads numbers from a stream where likely values take less room. Used by Oodle1. */
export class ArithmeticDecoder {
  private numerator: number;
  private denominator = 0x80;
  private step = 1;
  private position = 0;

  constructor(private readonly stream: Uint8Array) {
    this.numerator = (stream[0] ?? 0) >> 1;
  }

  /** Looks at the next number below `limit`, without moving on. */
  peek(limit: number): number {
    while (this.denominator <= 0x800000) {
      const next = (((this.stream[this.position] ?? 0) << 7) & 0x80) | (((this.stream[this.position + 1] ?? 0) >> 1) & 0x7f);
      this.numerator = ((this.numerator << 8) | next) >>> 0;
      this.denominator = (this.denominator << 8) >>> 0;
      this.position++;
    }
    this.step = Math.floor(this.denominator / limit);
    return Math.min(Math.floor(this.numerator / this.step), limit - 1);
  }

  /** Moves past a value that covers the numbers from `start` up to `start + size`. */
  accept(limit: number, start: number, size: number): void {
    this.numerator = (this.numerator - this.step * start) >>> 0;
    this.denominator = start + size < limit ? this.step * size : (this.denominator - this.step * start) >>> 0;
  }

  /** Reads a number below `limit`, where all numbers are as likely. */
  read(limit: number): number {
    const value = this.peek(limit);
    this.accept(limit, value, 1);
    return value;
  }

  get isPastEnd(): boolean {
    return this.position > this.stream.length + 4;
  }
}
