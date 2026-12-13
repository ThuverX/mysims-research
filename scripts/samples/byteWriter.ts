/** Writes binary files for the tests and the examples. */
export class ByteWriter {
  private readonly bytes: number[] = [];
  private readonly bigEndian: boolean;

  constructor(bigEndian = false) {
    this.bigEndian = bigEndian;
  }

  get length(): number {
    return this.bytes.length;
  }

  u8(...values: number[]): this {
    this.bytes.push(...values);
    return this;
  }

  u16(...values: number[]): this {
    return this.integers(values, 2, this.bigEndian);
  }

  u32(...values: number[]): this {
    return this.integers(values, 4, this.bigEndian);
  }

  u32be(...values: number[]): this {
    return this.integers(values, 4, true);
  }

  u64(...values: (number | bigint)[]): this {
    return this.integers(values, 8, this.bigEndian);
  }

  f32(...values: number[]): this {
    return this.floats(values, this.bigEndian);
  }

  f32be(...values: number[]): this {
    return this.floats(values, true);
  }

  /** With `size`, fills the rest with zeros. */
  text(text: string, size = text.length): this {
    for (let index = 0; index < size; index++) this.bytes.push(index < text.length ? text.charCodeAt(index) : 0);
    return this;
  }

  zeros(count: number): this {
    for (let index = 0; index < count; index++) this.bytes.push(0);
    return this;
  }

  /** Fills with zeros up to a position. */
  padTo(position: number): this {
    if (this.length > position) throw new Error(`Already at ${this.length}, past ${position}`);
    return this.zeros(position - this.length);
  }

  finish(): Uint8Array<ArrayBuffer> {
    return Uint8Array.from(this.bytes);
  }

  private floats(values: number[], bigEndian: boolean): this {
    const view = new DataView(new ArrayBuffer(4));
    for (const value of values) {
      view.setFloat32(0, value);
      this.integers([view.getUint32(0)], 4, bigEndian);
    }
    return this;
  }

  private integers(values: (number | bigint)[], size: number, bigEndian: boolean): this {
    for (const value of values) {
      for (let index = 0; index < size; index++) {
        const shift = BigInt((bigEndian ? size - 1 - index : index) * 8);
        this.bytes.push(Number((BigInt(value) >> shift) & 0xffn));
      }
    }
    return this;
  }
}
