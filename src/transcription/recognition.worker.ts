import type { Progress, TimedWord, TranscriptionRequest } from "./types";
import { transcribe } from "./whisper";

export type RecognitionMessage =
  | { type: "progress"; progress: Progress }
  | { type: "recognized"; words: TimedWord[]; samples: Float32Array }
  | { type: "error"; message: string };

self.addEventListener(
  "message",
  async ({ data }: MessageEvent<TranscriptionRequest>) => {
    try {
      const words = await transcribe(data, (progress) =>
        self.postMessage({
          type: "progress",
          progress,
        } satisfies RecognitionMessage),
      );
      self.postMessage(
        {
          type: "recognized",
          words,
          samples: data.samples,
        } satisfies RecognitionMessage,
        [data.samples.buffer as ArrayBuffer],
      );
    } catch (error) {
      self.postMessage({
        type: "error",
        message: error instanceof Error ? error.message : "Recognition failed.",
      } satisfies RecognitionMessage);
    }
  },
  { once: true },
);
