import { addAlternatives, buildTurns } from "./transcript";
import type { RecognitionMessage } from "./recognition.worker";
import type {
  Progress,
  SpeakerSegment,
  Transcript,
  TranscriptionRequest,
  WorkerMessage,
} from "./types";

function send(message: WorkerMessage) {
  self.postMessage(message);
}

const update = (progress: Progress) => send({ type: "progress", progress });

async function recognize(request: TranscriptionRequest) {
  const worker = new Worker(
    new URL("./recognition.worker.ts", import.meta.url),
    { type: "module" },
  );
  try {
    return await new Promise<
      Extract<RecognitionMessage, { type: "recognized" }>
    >((resolve, reject) => {
      worker.onmessage = ({ data }: MessageEvent<RecognitionMessage>) => {
        if (data.type === "progress") update(data.progress);
        else if (data.type === "recognized") resolve(data);
        else reject(new Error(data.message));
      };
      worker.onerror = (event) => {
        event.preventDefault();
        reject(new Error(event.message));
      };
      worker.onmessageerror = () =>
        reject(new Error("Unable to read recognition result."));
      worker.postMessage(request, [request.samples.buffer as ArrayBuffer]);
    });
  } finally {
    // Destroy the runtime and its WASM heap before loading any other model.
    worker.terminate();
  }
}

self.addEventListener(
  "message",
  async (event: MessageEvent<TranscriptionRequest>) => {
    const request = event.data;
    try {
      const { words, samples } = await recognize(request);
      const warnings: Transcript["warnings"] = [];
      const draft = buildTurns(words, []);
      if (draft.length)
        send({ type: "draft", transcript: { turns: draft, warnings: [] } });
      let segments: SpeakerSegment[] = [];
      if (words.some(({ text }) => text.trim())) {
        try {
          const { detectSpeakers } = await import("./speakers");
          segments = await detectSpeakers({ ...request, samples }, update);
        } catch {
          // The words can still be used if speaker detection fails.
        }
      }
      let turns = buildTurns(words, segments, draft);
      if (turns.length && turns.every((turn) => turn.speaker === null)) {
        warnings.push("speaker-detection");
      }
      if (turns.length && request.verify) {
        try {
          const { verifyWords } = await import("./verification");
          const alternative = await verifyWords(
            samples,
            request.inference,
            update,
          );
          if (alternative.length) turns = addAlternatives(turns, alternative);
          else warnings.push("verification");
        } catch {
          warnings.push("verification");
        }
      }
      send({ type: "result", transcript: { turns, warnings } });
    } catch (error) {
      send({
        type: "error",
        message:
          error instanceof Error ? error.message : "Transcription failed.",
      });
    }
  },
  { once: true },
);
