import { expect, it, vi } from "vitest";
import { detectSpeakers } from "../../src/transcription/speakers";

const diarize = vi.hoisted(() => vi.fn());
vi.mock("@sherpaw/speaker-diarization", () => ({
  createDiarizer: async () => ({ diarize, dispose() {} }),
}));
vi.mock("../../src/transcription/assets", () => ({
  modelBlob: async () => new Blob(),
  speakerModels: ["segmentation", "embedding"],
}));

it.each([true, false])(
  "keeps loud recordings within the range the detector accepts (second pass: %s)",
  async (verify) => {
    diarize.mockResolvedValueOnce([]);
    await detectSpeakers(
      {
        samples: Float32Array.of(0.5, 1.036, -1.2, -0.25),
        inference: { threads: 1, allowWebGPU: false },
        model: "small",
        language: "pt",
        verify,
      },
      () => {},
    );
    expect(diarize).toHaveBeenLastCalledWith(
      Float32Array.of(0.5, 1, -1, -0.25),
      16_000,
    );
  },
);
