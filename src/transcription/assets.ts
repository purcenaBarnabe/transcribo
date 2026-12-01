import type { WhisperVariant } from "./types";

export const whisperModels = {
  large: {
    id: "onnx-community/whisper-large-v3-turbo_timestamped",
    revision: "b3f77bf9a8c4d5ea3415827033d1ffea7955fd9a",
    dtype: "q4",
    weights: {
      "encoder_model_q4.onnx": 425_003_939,
      "decoder_model_merged_q4.onnx": 334_207_912,
    },
  },
  small: {
    id: "onnx-community/whisper-small_timestamped",
    revision: "65caa70f294b46e1c33ff820aae6b16d048ab818",
    dtype: "q8",
    weights: {
      "encoder_model_quantized.onnx": 92_240_498,
      "decoder_model_merged_quantized.onnx": 156_795_750,
    },
  },
} as const;

const repo = (id: string, revision: string) =>
  `https://huggingface.co/${id}/resolve/${revision}`;

export function whisperAsset(variant: WhisperVariant, file: string) {
  const { id, revision } = whisperModels[variant];
  return `${repo(id, revision)}/${file}`;
}

export const speakerModels = [
  `${repo("csukuangfj/sherpa-onnx-pyannote-segmentation-3-0", "9403a6902bb58e3d5ae8c7e77c3422de279db2e0")}/model.onnx`,
  `${repo("onemira/eres2net-base-3dspeaker-onnx", "66073afe03e413d4e10233d5ec95972fadd11b70")}/3dspeaker_speech_eres2net_base_sv_zh-cn_3dspeaker_16k.onnx`,
] as const;

const parakeet = repo(
  "efederici/parakeet-tdt-0.6b-v3-onnx-int4",
  "9828da0021d81df726b3d5ddb2d6d04354942749",
);

export const parakeetModels = [
  `${parakeet}/encoder-model.int4.onnx`,
  `${parakeet}/decoder_joint-model.int8.onnx`,
  `${parakeet}/vocab.txt`,
] as const;

export async function modelBlob(url: string): Promise<Blob> {
  const cached = await globalThis.caches?.match(url).catch(() => undefined);
  if (cached) return cached.blob();

  const response = await fetch(url, {
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  if (!response.ok)
    throw new Error(`Model download failed (HTTP ${response.status}).`);
  const blob = await response.blob();
  const cache = await globalThis.caches
    ?.open("transcribo-models")
    .catch(() => undefined);
  await cache?.put(url, new Response(blob)).catch(() => undefined);
  return blob;
}

export async function missingModelBytes(
  model: WhisperVariant,
  verify: boolean,
) {
  const metadata = {
    "config.json": model === "large" ? 1330 : 2227,
    "generation_config.json": model === "large" ? 3797 : 3893,
    "preprocessor_config.json": model === "large" ? 340 : 339,
    "tokenizer.json": model === "large" ? 2480645 : 2480466,
    "tokenizer_config.json": model === "large" ? 282843 : 282683,
  };
  const files = [
    ...Object.entries(metadata).map(
      ([file, bytes]) => [whisperAsset(model, file), bytes] as const,
    ),
    ...Object.entries(whisperModels[model].weights).map(
      ([file, bytes]) => [whisperAsset(model, `onnx/${file}`), bytes] as const,
    ),
    [speakerModels[0], 5_992_913],
    [speakerModels[1], 39_000_000],
    ...(verify
      ? ([
          [parakeetModels[0], 390_929_172],
          [parakeetModels[1], 18_202_004],
          [parakeetModels[2], 93939],
        ] as const)
      : []),
  ] as const;
  const bytes = await Promise.all(
    files.map(async ([url, size]) => {
      const saved = await globalThis.caches?.match(url).catch(() => undefined);
      return saved ? 0 : size;
    }),
  );
  return bytes.reduce<number>((sum, size) => sum + size, 0);
}
