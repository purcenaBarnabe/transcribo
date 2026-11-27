import { maxRecordingSeconds, sampleRate } from "./types";

export class RecordingTooLongError extends Error {}

export async function decodeRecording(
  file: File,
  signal: AbortSignal,
): Promise<Float32Array> {
  const context = new OfflineAudioContext(1, 1, sampleRate);
  const bytes = await file.arrayBuffer();
  signal.throwIfAborted();
  const decoded = await context.decodeAudioData(bytes);
  signal.throwIfAborted();
  if (decoded.duration > maxRecordingSeconds) throw new RecordingTooLongError();
  if (decoded.numberOfChannels === 1) return decoded.getChannelData(0);

  // Average the channels in the browser's offline audio renderer.
  const mixer = new OfflineAudioContext(1, decoded.length, sampleRate);
  const source = mixer.createBufferSource();
  const channels = mixer.createChannelSplitter(decoded.numberOfChannels);
  const average = mixer.createGain();
  average.gain.value = 1 / decoded.numberOfChannels;
  source.buffer = decoded;
  source.connect(channels);
  for (let channel = 0; channel < decoded.numberOfChannels; channel++) {
    channels.connect(average, channel);
  }
  average.connect(mixer.destination);
  source.start();
  const mono = await mixer.startRendering();
  signal.throwIfAborted();
  return mono.getChannelData(0);
}
