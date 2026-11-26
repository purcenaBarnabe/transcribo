import { env, pipeline } from "@huggingface/transformers";
import { whisperModel } from "./assets";
import type { Progress, TimedWord, TranscriptionRequest } from "./types";

export async function transcribe(
  { samples, language }: TranscriptionRequest,
  update: (progress: Progress) => void,
): Promise<TimedWord[]> {
  env.allowLocalModels = false;
  env.useBrowserCache = true;
  if (env.backends.onnx?.wasm) {
    env.backends.onnx.wasm.numThreads = globalThis.crossOriginIsolated
      ? Math.min(4, navigator.hardwareConcurrency || 1)
      : 1;
  }

  async function run(device: "wasm" | "webgpu") {
    update({ phase: "loading", model: "whisper" });
    const files = new Map<string, { loaded: number; total: number }>();
    const recognizer = await pipeline(
      "automatic-speech-recognition",
      whisperModel.id,
      {
        revision: whisperModel.revision,
        device,
        dtype: "q4",
        progress_callback(event) {
          if (event.status !== "progress" || !event.file.endsWith(".onnx"))
            return;
          files.set(event.file, event);
          let loaded = 0;
          let total = 0;
          for (const file of files.values()) {
            loaded += file.loaded;
            total += file.total;
          }
          update({
            phase: "loading",
            model: "whisper",
            fraction: total ? loaded / total : undefined,
          });
        },
      },
    );
    try {
      update({ phase: "transcribing" });
      const result = await recognizer(samples, {
        chunk_length_s: 28,
        stride_length_s: 4,
        return_timestamps: "word",
        language: language === "auto" ? undefined : language,
        task: "transcribe",
      });
      return (result.chunks ?? []).flatMap(
        ({ text, timestamp: [start, end] }) =>
          Number.isFinite(start) ? [{ text, start, end: end ?? start }] : [],
      );
    } finally {
      await recognizer.dispose();
    }
  }

  if ("gpu" in navigator) {
    try {
      return await run("webgpu");
    } catch {
      // Drivers can advertise WebGPU while rejecting particular kernels.
    }
  }
  return run("wasm");
}
