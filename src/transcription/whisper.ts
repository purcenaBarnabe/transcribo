import {
  AutomaticSpeechRecognitionPipeline,
  WhisperFeatureExtractor,
  WhisperForConditionalGeneration,
  WhisperProcessor,
  WhisperTokenizer,
  env,
} from "@huggingface/transformers";
import type { ProgressInfo } from "@huggingface/transformers";
import cpuWasmModule from "onnxruntime-web/ort-wasm-simd-threaded.mjs?url";
import cpuWasmBinary from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import { modelBlob, whisperAsset, whisperModels } from "./assets";
import type { Progress, TimedWord, TranscriptionRequest } from "./types";

export async function transcribe(
  { samples, language, inference, model: variant }: TranscriptionRequest,
  update: (progress: Progress) => void,
): Promise<TimedWord[]> {
  env.allowLocalModels = false;
  env.useBrowserCache = true;
  const whisper = whisperModels[variant];
  const useWebGPU = inference.allowWebGPU && "gpu" in navigator;
  const wasm = env.backends.onnx?.wasm;
  if (wasm) {
    wasm.numThreads = inference.threads;
    if (!useWebGPU) {
      wasm.wasmPaths = { mjs: cpuWasmModule, wasm: cpuWasmBinary };
      env.useWasmCache = false;
    }
  }

  async function run(device: "wasm" | "webgpu") {
    update({ phase: "loading", model: "whisper" });
    const files = new Map<string, number>();
    const sizes: Readonly<Record<string, number>> = whisper.weights;
    const total = Object.values(sizes).reduce((sum, size) => sum + size, 0);
    let lastPercent = -1;
    let lastUpdate = -Infinity;
    const options = {
      revision: whisper.revision,
      device,
      dtype: whisper.dtype,
      progress_callback(event: ProgressInfo) {
        if (event.status !== "progress" && event.status !== "done") return;
        const file = event.file.split("/").at(-1) ?? "";
        if (!Object.hasOwn(sizes, file)) return;
        const size = sizes[file];
        files.set(
          file,
          event.status === "done" ? size : Math.min(event.loaded, size),
        );
        const loaded = [...files.values()].reduce(
          (sum, value) => sum + value,
          0,
        );
        const percent = Math.floor((100 * loaded) / total);
        const now = performance.now();
        if (percent <= lastPercent || (percent < 100 && now - lastUpdate < 250))
          return;
        lastPercent = percent;
        lastUpdate = now;
        update({
          phase: "loading",
          model: "whisper",
          fraction: percent / 100,
        });
      },
    };
    // Load the known components directly. The generic pipeline factory probes
    // unpinned Hub metadata even when every model file is already cached.
    const json = async (file: string) =>
      JSON.parse(await (await modelBlob(whisperAsset(variant, file))).text());
    const [tokenizerJson, tokenizerConfig, preprocessor, model] =
      await Promise.all([
        json("tokenizer.json"),
        json("tokenizer_config.json"),
        json("preprocessor_config.json"),
        WhisperForConditionalGeneration.from_pretrained(whisper.id, options),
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

  if (useWebGPU) {
    try {
      return await run("webgpu");
    } catch {
      // Drivers can advertise WebGPU while rejecting particular kernels.
    }
  }
  return run("wasm");
}
