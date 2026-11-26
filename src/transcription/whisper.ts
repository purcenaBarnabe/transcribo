import {
  AutomaticSpeechRecognitionPipeline,
  WhisperFeatureExtractor,
  WhisperForConditionalGeneration,
  WhisperProcessor,
  WhisperTokenizer,
  env,
} from "@huggingface/transformers";
import type { ProgressInfo } from "@huggingface/transformers";
import { modelBlob, whisperAsset, whisperModel } from "./assets";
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
    const options = {
      revision: whisperModel.revision,
      device,
      dtype: "q4" as const,
      progress_callback(event: ProgressInfo) {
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
    };
    // Load the known components directly. The generic pipeline factory probes
    // unpinned Hub metadata even when every model file is already cached.
    const json = async (file: string) =>
      JSON.parse(await (await modelBlob(whisperAsset(file))).text());
    const [tokenizerJson, tokenizerConfig, preprocessor, model] =
      await Promise.all([
        json("tokenizer.json"),
        json("tokenizer_config.json"),
        json("preprocessor_config.json"),
        WhisperForConditionalGeneration.from_pretrained(
          whisperModel.id,
          options,
        ),
      ]);
    const tokenizer = new WhisperTokenizer(tokenizerJson, tokenizerConfig);
    const processor = new WhisperProcessor(
      preprocessor,
      {
        tokenizer,
        feature_extractor: new WhisperFeatureExtractor(preprocessor),
      },
      null,
    );
    const recognizer = new AutomaticSpeechRecognitionPipeline({
      task: "automatic-speech-recognition",
      model,
      tokenizer,
      processor,
    });
    try {
      update({ phase: "transcribing" });
      const result: {
        chunks?: { text: string; timestamp: [number, number | null] }[];
      } = await recognizer(samples, {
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
