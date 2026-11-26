import { maxRecordingSeconds, sampleRate } from "./types";

export class RecordingTooLongError extends Error {}

export async function decodeRecording(file: File): Promise<Float32Array> {
  const context = new OfflineAudioContext(1, 1, sampleRate);
  const decoded = await context.decodeAudioData(await file.arrayBuffer());
  if (decoded.duration > maxRecordingSeconds) throw new RecordingTooLongError();
  if (decoded.numberOfChannels === 1) return decoded.getChannelData(0).slice();
  const mono = new Float32Array(decoded.length);
  for (let channel = 0; channel < decoded.numberOfChannels; channel++) {
    const source = decoded.getChannelData(channel);
    for (let i = 0; i < source.length; i++)
      mono[i] += source[i] / decoded.numberOfChannels;
  }
  return mono;
}
