import { addAlternatives, buildTurns } from "./transcript";
import type {
  Progress,
  Transcript,
  TranscriptionRequest,
  WorkerMessage,
} from "./types";

function send(message: WorkerMessage) {
  self.postMessage(message);
}

const update = (progress: Progress) => send({ type: "progress", progress });

self.addEventListener(
  "message",
  async (event: MessageEvent<TranscriptionRequest>) => {
    const request = event.data;
    try {
      const { transcribe } = await import("./whisper");
      const words = await transcribe(request, update);
      const warnings: Transcript["warnings"] = [];
      let turns = buildTurns(words, []);
      if (turns.length > 0) {
        try {
          const { detectSpeakers } = await import("./speakers");
          turns = buildTurns(words, await detectSpeakers(request, update));
          if (turns.every((turn) => turn.speaker === null))
            warnings.push("speaker-detection");
        } catch {
          warnings.push("speaker-detection");
        }
        if (request.verify) {
          try {
            const { verifyWords } = await import("./verification");
            const alternative = await verifyWords(request.samples, update);
            if (alternative.length) turns = addAlternatives(turns, alternative);
            else warnings.push("verification");
          } catch {
            warnings.push("verification");
          }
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
);
