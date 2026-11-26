import { fromUrls } from "parakeet.js";
import { modelBlob, parakeetModels } from "./assets";
import { sampleRate } from "./types";
import type { Progress, TimedWord } from "./types";

export async function verifyWords(
  samples: Float32Array,
  update: (progress: Progress) => void,
): Promise<TimedWord[]> {
  const urls: string[] = [];
  try {
    for (const [index, remote] of parakeetModels.entries()) {
      update({
        phase: "loading",
        model: "parakeet",
        fraction: index / parakeetModels.length,
      });
      urls.push(URL.createObjectURL(await modelBlob(remote)));
    }
    const [encoderUrl, decoderUrl, tokenizerUrl] = urls;
    const model = await fromUrls({
      encoderUrl,
      decoderUrl,
      tokenizerUrl,
      backend: "wasm",
      nMels: 128,
      cpuThreads: globalThis.crossOriginIsolated
        ? Math.min(4, navigator.hardwareConcurrency || 1)
        : 1,
    });
    update({ phase: "verifying" });
    const result = await model.transcribeLongAudio(samples, sampleRate, {
      returnTimestamps: "word",
      chunkLengthS: 30,
    });
    return (result.words ?? []).map(
      ({ text, start_time: start, end_time: end }) => ({
        text,
        start,
        end,
      }),
    );
  } finally {
    urls.forEach((url) => URL.revokeObjectURL(url));
  }
}
