import { afterEach, expect, it, vi } from "vitest";
import { whisperAsset, whisperModels } from "../../src/transcription/assets";
import { sampleRate } from "../../src/transcription/types";
import { transcribe } from "../../src/transcription/whisper";

const stubs = vi.hoisted(() => ({
  blob: vi.fn(),
  model: vi.fn(),
  generate: vi.fn(),
  extract: vi.fn(),
  forward: vi.fn(),
  disposeStart: vi.fn(),
  dispose: vi.fn(),
  recognize: vi.fn(),
  wasm: {},
}));

vi.mock("onnxruntime-web/ort-wasm-simd-threaded.mjs?url", () => ({
  default: "/assets/cpu.mjs",
}));
vi.mock("onnxruntime-web/ort-wasm-simd-threaded.wasm?url", () => ({
  default: "/assets/cpu.wasm",
}));

vi.mock("../../src/transcription/assets", async (original) => ({
  ...(await original<typeof import("../../src/transcription/assets")>()),
  modelBlob: stubs.blob,
}));

vi.mock("@huggingface/transformers", () => ({
  env: { backends: { onnx: { wasm: stubs.wasm } } },
  Tensor: class {
    dispose = stubs.disposeStart;
    constructor(
      readonly type: string,
      readonly data: bigint[],
      readonly dims: number[],
    ) {}
  },
  WhisperTokenizer: class {},
  WhisperFeatureExtractor: class {
    constructor() {
      return stubs.extract;
    }
  },
  WhisperProcessor: class {},
  WhisperForConditionalGeneration: { from_pretrained: stubs.model },
  AutomaticSpeechRecognitionPipeline: class {
    constructor({ model }: { model: { generate: typeof stubs.generate } }) {
      return Object.assign(stubs.recognize.bind(model), {
        dispose: stubs.dispose,
      });
    }
  },
  pipeline: () => {
    throw new Error("Remote metadata is unavailable offline.");
  },
}));

afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("opens the pinned components on the CPU when WebGPU has no adapter", async () => {
  const requestAdapter = vi.fn().mockResolvedValue(null);
  vi.stubGlobal("navigator", { gpu: { requestAdapter } });
  stubs.blob.mockResolvedValue(new Blob(["{}"]));
  stubs.model.mockResolvedValue({ generate: stubs.generate });
  stubs.recognize.mockResolvedValue({
    chunks: [{ text: " Audiência", timestamp: [0.6, 0.91] }],
  });
  const samples = new Float32Array(128);
  await expect(
    transcribe(
      {
        samples,
        language: "pt",
        model: "large",
        verify: false,
        inference: { threads: 1, allowWebGPU: true },
      },
      vi.fn(),
    ),
  ).resolves.toEqual([{ text: " Audiência", start: 0.6, end: 0.91 }]);
  expect(requestAdapter).toHaveBeenCalledOnce();
  expect(stubs.model).toHaveBeenCalledWith(
    whisperModels.large.id,
    expect.objectContaining({
      revision: whisperModels.large.revision,
      dtype: "q4",
      device: "wasm",
    }),
  );
  for (const file of [
    "tokenizer.json",
    "tokenizer_config.json",
    "preprocessor_config.json",
  ]) {
    expect(stubs.blob).toHaveBeenCalledWith(whisperAsset("large", file));
  }
  expect(stubs.recognize).toHaveBeenCalledWith(
    samples,
    expect.objectContaining({
      language: "pt",
      task: "transcribe",
      return_timestamps: "word",
    }),
  );
  expect(stubs.dispose).toHaveBeenCalledOnce();
  expect(stubs.extract).not.toHaveBeenCalled();
  expect(stubs.wasm).toMatchObject({
    numThreads: 1,
    wasmPaths: { mjs: "/assets/cpu.mjs", wasm: "/assets/cpu.wasm" },
  });
});

it.each([
  ["pt", 9, 2],
  ["en", 2, 9],
] as const)(
  "detects %s once and passes it into word-timestamp transcription",
  async (language, ptScore, enScore) => {
    const samples = new Float32Array(60 * sampleRate);
    const inputFeatures = { dispose: vi.fn() };
    const logits = {
      ort_tensor: {
        getData: vi.fn().mockResolvedValue([100, 0, ptScore, enScore]),
      },
      dispose: vi.fn(),
    };
    vi.stubGlobal("navigator", {});
    stubs.blob.mockResolvedValue(new Blob(["{}"]));
    stubs.extract.mockResolvedValue({ input_features: inputFeatures });
    stubs.forward.mockResolvedValue({ logits });
    stubs.model.mockResolvedValue({
      generate: stubs.generate,
      forward: stubs.forward,
      generation_config: {
        decoder_start_token_id: 1,
        lang_to_id: { "<|pt|>": 2, "<|en|>": 3 },
      },
    });
    stubs.recognize.mockResolvedValue({
      chunks: [{ text: " Example", timestamp: [1, 2] }],
    });

    await transcribe(
      {
        samples,
        language: "auto",
        model: "small",
        verify: false,
        inference: { threads: 1, allowWebGPU: false },
      },
      vi.fn(),
    );
    expect(stubs.extract).toHaveBeenCalledOnce();
    expect(stubs.extract.mock.calls[0][0].length).toBe(30 * sampleRate);
    expect(stubs.forward).toHaveBeenCalledExactlyOnceWith({
      input_features: inputFeatures,
      decoder_input_ids: expect.objectContaining({
        type: "int64",
        data: [1n],
        dims: [1, 1],
      }),
    });
    expect(stubs.recognize).toHaveBeenCalledWith(
      samples,
      expect.objectContaining({
        language,
        task: "transcribe",
        return_timestamps: "word",
      }),
    );
    expect(inputFeatures.dispose).toHaveBeenCalledOnce();
    expect(stubs.disposeStart).toHaveBeenCalledOnce();
    expect(logits.dispose).toHaveBeenCalledOnce();
  },
);

it("reports the completed Whisper windows while preserving word timestamps", async () => {
  const model = { generate: stubs.generate };
  const samples = new Float32Array(16_000 * 60);
  const update = vi.fn();
  vi.stubGlobal("navigator", {});
  stubs.blob.mockResolvedValue(new Blob(["{}"]));
  stubs.model.mockResolvedValue(model);
  stubs.recognize.mockImplementation(async function (this: typeof model) {
    expect(update).toHaveBeenLastCalledWith({
      phase: "transcribing",
      fraction: 0,
    });
    for (const fraction of [1 / 3, 2 / 3, 1]) {
      await this.generate({});
      expect(update).toHaveBeenLastCalledWith({
        phase: "transcribing",
        fraction,
      });
    }
    return { chunks: [{ text: " Test", timestamp: [59, 60] }] };
  });

  await expect(
    transcribe(
      {
        samples,
        language: "en",
        model: "small",
        verify: false,
        inference: { threads: 1, allowWebGPU: false },
      },
      update,
    ),
  ).resolves.toEqual([{ text: " Test", start: 59, end: 60 }]);
  expect(model.generate).toBe(stubs.generate);
});
