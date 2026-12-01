import { maxRecordingSeconds, sampleRate } from "./types";

export class RecordingTooLongError extends Error {}

async function checkDuration(file: File, signal: AbortSignal) {
  signal.throwIfAborted();
  const media = document.createElement("audio");
  const url = URL.createObjectURL(file);
  const listeners = new AbortController();
  let timer: number | undefined;
  try {
    await new Promise<void>((resolve) => {
      media.onloadedmetadata = () => resolve();
      media.onerror = () => resolve();
      signal.addEventListener("abort", () => resolve(), {
        signal: listeners.signal,
      });
      timer = window.setTimeout(resolve, 3000);
      media.preload = "metadata";
      media.src = url;
    });
    signal.throwIfAborted();
    if (Number.isFinite(media.duration) && media.duration > maxRecordingSeconds)
      throw new RecordingTooLongError();
  } finally {
    listeners.abort();
    clearTimeout(timer);
    media.onloadedmetadata = media.onerror = null;
    media.removeAttribute("src");
    media.load();
    URL.revokeObjectURL(url);
  }
}

export async function decodeRecording(
  file: File,
  signal: AbortSignal,
): Promise<Float32Array> {
  await checkDuration(file, signal);
  const context = new OfflineAudioContext(1, 1, sampleRate);
  const bytes = await file.arrayBuffer();
  signal.throwIfAborted();
  const decoded = await context.decodeAudioData(bytes);
  signal.throwIfAborted();
  if (decoded.duration > maxRecordingSeconds) throw new RecordingTooLongError();
  if (decoded.numberOfChannels === 1) return decoded.getChannelData(0);

  // Reuse the first channel so downmixing does not allocate another recording.
  const channels = Array.from({ length: decoded.numberOfChannels }, (_, i) =>
    decoded.getChannelData(i),
  );
  const mono = channels[0];
  for (let offset = 0; offset < mono.length; offset += 262144) {
    signal.throwIfAborted();
    const end = Math.min(offset + 262144, mono.length);
    for (let i = offset; i < end; i++) {
      let sum = mono[i];
      for (let ch = 1; ch < channels.length; ch++) sum += channels[ch][i];
      mono[i] = sum / channels.length;
    }
    if (end < mono.length)
      await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return mono;
}
