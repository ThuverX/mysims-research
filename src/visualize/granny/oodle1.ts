import { AdaptiveModel } from './adaptiveModel';
import { ArithmeticDecoder } from './arithmeticDecoder';

/** Unpacks the data of a Granny section, see the Oodle1 part of the Granny page. */

const headerSize = 12;
const lengthCodes = 65;
const longRepeats = [128, 192, 256, 512] as const;

class Stream {
  private lastLengthCode = 0;
  private written = 0;
  private readonly alphabetSize: number;
  private readonly windowSize: number;
  private readonly literals: readonly AdaptiveModel[];
  private readonly lengths: readonly AdaptiveModel[];
  private readonly nearOffsets: AdaptiveModel;
  private readonly middleOffsets: readonly AdaptiveModel[];
  private readonly farOffsets: AdaptiveModel;

  constructor(header: DataView) {
    const [sizes, counts] = [header.getUint32(0, true), header.getUint32(4, true)];
    this.alphabetSize = sizes & 0x1ff;
    this.windowSize = sizes >>> 9;
    const literalCount = counts & 0x1ff;
    const farCount = counts >>> 19;

    const nearSize = Math.min(this.windowSize + 1, 4);
    const middleSize = Math.min(Math.floor(this.windowSize / 4) + 1, 256);
    const farSize = Math.floor(this.windowSize / 1024) + 1;
    this.literals = Array.from({ length: 4 }, () => new AdaptiveModel(this.alphabetSize - 1, literalCount));
    this.nearOffsets = new AdaptiveModel(nearSize - 1, nearSize);
    this.middleOffsets = Array.from({ length: farSize }, () => new AdaptiveModel(middleSize - 1, middleSize));
    this.farOffsets = new AdaptiveModel(farSize - 1, farCount + 1);
    // The top byte of the last word is for the first 16 codes, and so on.
    this.lengths = Array.from({ length: lengthCodes }, (_, code) => {
      const group = code < 64 ? 3 - (code >> 4) : 0;
      return new AdaptiveModel(lengthCodes - 1, header.getUint8(8 + group));
    });
  }

  /** Writes one byte, or repeats earlier output. Returns the new position. */
  step(decoder: ArithmeticDecoder, output: Uint8Array, position: number): number {
    const code = model(this.lengths, this.lastLengthCode).read(decoder, () => decoder.read(lengthCodes));
    this.lastLengthCode = code;
    if (code === 0) {
      output[position] = model(this.literals, position % 4).read(decoder, () => decoder.read(this.alphabetSize));
      this.written++;
      return position + 1;
    }

    const length = longRepeats[code - 61] ?? code + 1;
    const reach = Math.min(this.windowSize, this.written);
    const near = this.nearOffsets.read(decoder, () => decoder.read(Math.min(this.windowSize + 1, 4)));
    const far = this.farOffsets.read(decoder, () => decoder.read(Math.floor(reach / 1024) + 1));
    const middle = model(this.middleOffsets, far).read(decoder, () => decoder.read(Math.min(Math.floor(reach / 4) + 1, 256)));
    const distance = far * 1024 + middle * 4 + near + 1;
    if (distance > position) throw new Error('The compressed data is damaged');
    // One byte at a time, because the repeat may overlap with what it writes.
    for (let index = 0; index < length; index++) output[position + index] = output[position + index - distance] ?? 0;
    this.written += length;
    return position + length;
  }
}

function model(models: readonly AdaptiveModel[], index: number): AdaptiveModel {
  const found = models[index];
  if (!found) throw new Error('The compressed data is damaged');
  return found;
}

/** `stops` are the places in the output where each of the three streams ends. */
export function unpackOodle1(data: Uint8Array, stops: readonly number[], unpackedSize: number): Uint8Array {
  const output = new Uint8Array(unpackedSize);
  const decoder = new ArithmeticDecoder(data.subarray(stops.length * headerSize));
  let position = 0;
  stops.forEach((stop, index) => {
    if (position >= stop) return;
    const stream = new Stream(new DataView(data.buffer, data.byteOffset + index * headerSize, headerSize));
    while (position < stop) {
      if (decoder.isPastEnd) throw new Error('The compressed data is damaged');
      position = stream.step(decoder, output, position);
    }
  });
  return output;
}
