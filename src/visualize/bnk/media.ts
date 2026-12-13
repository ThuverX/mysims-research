/** Reads the sounds inside a bank. Each one is a RIFF file. */

const codecs = { opus: 0x3041, ptAdpcm: 0x8311, vorbis: 0xffff, pcm: 0xfffe } as const;

const codecNames: ReadonlyMap<number, string> = new Map([
  [codecs.opus, 'Opus'],
  [codecs.ptAdpcm, 'PT-ADPCM'],
  [codecs.vorbis, 'Wwise Vorbis'],
  [codecs.pcm, 'PCM'],
]);

/** Opus always counts in this many samples per second. */
const opusRate = 48000;

export interface Media {
  readonly codec: number;
  readonly codecName: string;
  readonly channels: number;
  readonly sampleRate: number;
  readonly format: DataView;
  readonly data: DataView;
  /** The size of each Opus packet. */
  readonly seek: DataView | undefined;
}

export function readMedia(bytes: Uint8Array): Media | undefined {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const idAt = (offset: number): string => String.fromCharCode(...bytes.subarray(offset, offset + 4));
  if (bytes.length < 12 || idAt(0) !== 'RIFF') return undefined;

  const chunks = new Map<string, DataView>();
  for (let chunkOffset = 12; chunkOffset + 8 <= bytes.length; ) {
    const chunkSize = Math.min(view.getUint32(chunkOffset + 4, true), bytes.length - chunkOffset - 8);
    chunks.set(idAt(chunkOffset), new DataView(bytes.buffer, bytes.byteOffset + chunkOffset + 8, chunkSize));
    chunkOffset += 8 + chunkSize + (chunkSize % 2);
  }

  const [format, data] = [chunks.get('fmt '), chunks.get('data')];
  if (!format || !data || format.byteLength < 16) return undefined;
  const codec = format.getUint16(0, true);
  return {
    codec,
    codecName: codecNames.get(codec) ?? 'Unknown codec',
    channels: format.getUint16(2, true),
    sampleRate: format.getUint32(4, true),
    format,
    data,
    seek: chunks.get('seek'),
  };
}

/** The loudest moment in each of a number of equal parts, from 0 to 1. */
export type Waveform = Float32Array;

const maxWaveformBins = 400;

function measurePeaks(samples: Float32Array): Waveform {
  const waveform = new Float32Array(Math.min(maxWaveformBins, samples.length));
  samples.forEach((sample, index) => {
    const bin = Math.floor((index / samples.length) * waveform.length);
    waveform[bin] = Math.max(waveform[bin] ?? 0, Math.abs(sample));
  });
  return waveform;
}

/** Returns undefined for codecs that a browser cannot play. */
export async function readWaveform(media: Media): Promise<Waveform | undefined> {
  if (media.codec === codecs.pcm) return readPcm(media);
  return media.codec === codecs.opus ? readOpus(media) : undefined;
}

function readPcm({ format, data, channels }: Media): Waveform | undefined {
  if (format.getUint16(14, true) !== 16) return undefined;
  const frameCount = Math.floor(data.byteLength / 2 / channels);
  return measurePeaks(
    Float32Array.from({ length: frameCount }, (_, index) => data.getInt16(index * 2 * channels, true) / 0x8000),
  );
}

async function readOpus({ data, seek, channels }: Media): Promise<Waveform | undefined> {
  // More than two channels would need a channel order that is not in the file.
  if (!seek || channels > 2 || !('AudioDecoder' in globalThis)) return undefined;
  const decodedPackets: Float32Array[] = [];
  let failed = false;
  const decoder = new AudioDecoder({
    output: (audio) => {
      const samples = new Float32Array(audio.numberOfFrames);
      audio.copyTo(samples, { planeIndex: 0, format: 'f32-planar' });
      audio.close();
      decodedPackets.push(samples);
    },
    error: () => {
      failed = true;
    },
  });
  decoder.configure({ codec: 'opus', sampleRate: opusRate, numberOfChannels: channels });

  let packetOffset = 0;
  for (let packetIndex = 0; packetIndex * 2 < seek.byteLength; packetIndex++) {
    const packetSize = seek.getUint16(packetIndex * 2, true);
    if (packetSize === 0 || packetOffset + packetSize > data.byteLength) break;
    // The time only has to go up.
    decoder.decode(new EncodedAudioChunk({
      type: 'key',
      timestamp: packetIndex * 20000,
      data: new Uint8Array(data.buffer, data.byteOffset + packetOffset, packetSize),
    }));
    packetOffset += packetSize;
  }

  try {
    await decoder.flush();
    decoder.close();
  } catch {
    return undefined;
  }
  if (failed || decodedPackets.length === 0) return undefined;

  const samples = new Float32Array(decodedPackets.reduce((sum, { length }) => sum + length, 0));
  let sampleOffset = 0;
  for (const packet of decodedPackets) {
    samples.set(packet, sampleOffset);
    sampleOffset += packet.length;
  }
  return measurePeaks(samples);
}
