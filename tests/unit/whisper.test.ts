import { afterEach, expect, it, vi } from "vitest";
import { whisperAsset, whisperModel } from "../../src/transcription/assets";
import { transcribe } from "../../src/transcription/whisper";

const stubs = vi.hoisted(() => ({
  blob: vi.fn(),
  model: vi.fn(),
  dispose: vi.fn(),
  recognize: vi.fn(),
}));

vi.mock("../../src/transcription/assets", async (original) => ({
  ...(await original<typeof import("../../src/transcription/assets")>()),
  modelBlob: stubs.blob,
}));

vi.mock("@huggingface/transformers", () => ({
  env: { backends: {} },
  WhisperTokenizer: class {},
  WhisperFeatureExtractor: class {},
  WhisperProcessor: class {},
  WhisperForConditionalGeneration: { from_pretrained: stubs.model },
  AutomaticSpeechRecognitionPipeline: class {
    constructor() {
      return Object.assign(stubs.recognize, { dispose: stubs.dispose });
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

it("opens the cached pinned components without probing the mutable model branch", async () => {
  vi.stubGlobal("navigator", { hardwareConcurrency: 4 });
  stubs.blob.mockResolvedValue(new Blob(["{}"]));
  stubs.recognize.mockResolvedValue({
    chunks: [{ text: " Audiência", timestamp: [0.6, 0.91] }],
  });
  const samples = new Float32Array(128);
  await expect(
    transcribe({ samples, language: "pt", verify: false }, vi.fn()),
  ).resolves.toEqual([{ text: " Audiência", start: 0.6, end: 0.91 }]);
  expect(stubs.model).toHaveBeenCalledWith(
    whisperModel.id,
    expect.objectContaining({
      revision: whisperModel.revision,
      dtype: "q4",
      device: "wasm",
    }),
  );
  for (const file of [
    "tokenizer.json",
    "tokenizer_config.json",
    "preprocessor_config.json",
  ]) {
    expect(stubs.blob).toHaveBeenCalledWith(whisperAsset(file));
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
});
