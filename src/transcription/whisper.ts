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
import { sampleRate } from "./types";
import type { Progress, TimedWord, TranscriptionRequest } from "./types";

const chunkSeconds = 28;
const strideSeconds = 4;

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
    const chunkSamples = chunkSeconds * sampleRate;
    const advanceSamples = (chunkSeconds - 2 * strideSeconds) * sampleRate;
    const chunks =
      1 +
      Math.max(0, Math.ceil((samples.length - chunkSamples) / advanceSamples));
    let completed = 0;
    // The pinned pipeline calls generate once per window. Keep its existing
    // timestamp alignment and overlap stitching while reporting those windows.
    const generate = model.generate;
    model.generate = async (options) => {
      const result = await generate.call(model, options);
      update({
        phase: "transcribing",
        fraction: Math.min(++completed / chunks, 1),
      });
      return result;
    };
    try {
      update({ phase: "transcribing", fraction: 0 });
      const result: {
        chunks?: { text: string; timestamp: [number, number | null] }[];
      } = await recognizer(samples, {
        chunk_length_s: chunkSeconds,
        stride_length_s: strideSeconds,
        return_timestamps: "word",
        language: language === "auto" ? undefined : language,
        task: "transcribe",
      });
      return (result.chunks ?? []).flatMap(
        ({ text, timestamp: [start, end] }) =>
          Number.isFinite(start) ? [{ text, start, end: end ?? start }] : [],
      );
    } finally {
      model.generate = generate;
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
