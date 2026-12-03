import { createDiarizer } from "@sherpaw/speaker-diarization";
import { modelBlob, speakerModels } from "./assets";
import { sampleRate } from "./types";
import type { Progress, TranscriptionRequest } from "./types";

async function pack(url: string, filename: string) {
  const blob = await modelBlob(url);
  return {
    data: await blob.arrayBuffer(),
    metadata: {
      files: [{ filename: `/${filename}`, start: 0, end: blob.size }],
      remote_package_size: blob.size,
    },
  };
}

export async function detectSpeakers(
  { samples, speakerCount, verify, fastSpeakers }: TranscriptionRequest,
  update: (progress: Progress) => void,
) {
  update({ phase: "loading", model: "diarization" });
  const [segmentation, embedding] = await Promise.all([
    pack(speakerModels[0], "speaker-segmentation.onnx"),
    pack(speakerModels[1], "speaker-embedding.onnx"),
  ]);
  const diarizer = await createDiarizer({
    model: { segmentation, embedding },
    clustering: speakerCount
      ? { numSpeakers: speakerCount }
      : { distanceThreshold: 0.85 },
    windowShiftRatio: fastSpeakers ? 0.3 : 0.15,
    minDurationOn: 0.14,
    minDurationOff: 0.24,
  });
  try {
    update({ phase: "speakers" });
    // Sherpaw transfers the input. Keep a copy only when a second pass needs it.
    return await diarizer.diarize(
      verify ? samples.slice() : samples,
      sampleRate,
    );
  } finally {
    diarizer.dispose();
  }
}
