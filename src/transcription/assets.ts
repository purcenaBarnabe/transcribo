export const whisperModel = {
  id: "onnx-community/whisper-large-v3-turbo_timestamped",
  revision: "b3f77bf9a8c4d5ea3415827033d1ffea7955fd9a",
};

const repo = (id: string, revision: string) =>
  `https://huggingface.co/${id}/resolve/${revision}`;

export const whisperAsset = (file: string) =>
  `${repo(whisperModel.id, whisperModel.revision)}/${file}`;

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

export async function missingModelBytes(verify: boolean) {
  const whisper = repo(whisperModel.id, whisperModel.revision);
  const files = [
    [`${whisper}/onnx/encoder_model_q4.onnx`, 425_003_939],
    [`${whisper}/onnx/decoder_model_merged_q4.onnx`, 334_207_912],
    [speakerModels[0], 5_992_913],
    [speakerModels[1], 39_000_000],
    ...(verify
      ? ([
          [parakeetModels[0], 390_929_172],
          [parakeetModels[1], 18_202_004],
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
