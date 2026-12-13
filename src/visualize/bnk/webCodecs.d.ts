/** The part of WebCodecs that decodes sound. This version of TypeScript only knows the part for video. */

interface AudioDecoderConfig {
  readonly codec: string;
  readonly sampleRate: number;
  readonly numberOfChannels: number;
}

declare class EncodedAudioChunk {
  constructor(init: { readonly type: 'key' | 'delta'; readonly timestamp: number; readonly data: BufferSource });
}

declare class AudioDecoder {
  constructor(init: { readonly output: (audio: AudioData) => void; readonly error: (error: DOMException) => void });
  configure(config: AudioDecoderConfig): void;
  decode(chunk: EncodedAudioChunk): void;
  flush(): Promise<void>;
  close(): void;
}
