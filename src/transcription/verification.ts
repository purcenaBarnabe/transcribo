import { env } from "onnxruntime-web";
import wasmModule from "onnxruntime-web/ort-wasm-simd-threaded.jsep.mjs?url";
import wasmBinary from "onnxruntime-web/ort-wasm-simd-threaded.jsep.wasm?url";
import { fromUrls } from "parakeet.js";
import { modelBlob, parakeetModels } from "./assets";
import { sampleRate } from "./types";
import type { InferenceBudget, Progress, TimedWord } from "./types";

export async function verifyWords(
  samples: Float32Array,
  inference: InferenceBudget,
  update: (progress: Progress) => void,
): Promise<TimedWord[]> {
  const urls: string[] = [];
  try {
    update({ phase: "loading", model: "parakeet" });
    env.wasm.wasmPaths = {
      mjs: new URL(wasmModule, self.location.origin).href,
      wasm: new URL(wasmBinary, self.location.origin).href,
    };
    for (const remote of parakeetModels) {
      urls.push(URL.createObjectURL(await modelBlob(remote)));
    }
    const [encoderUrl, decoderUrl, tokenizerUrl] = urls;
    const model = await fromUrls({
      encoderUrl,
      decoderUrl,
      tokenizerUrl,
      backend: "wasm",
      nMels: 128,
      cpuThreads: inference.threads,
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
