import { useEffect, useRef, useState } from "react";
import { decodeRecording, RecordingTooLongError } from "./audio";
import type {
  Progress,
  Transcript,
  TranscriptionRequest,
  WorkerMessage,
} from "./types";

type ErrorKey =
  "errorDecode" | "errorDuration" | "errorRead" | "errorTranscription";
type Job =
  | { status: "idle" }
  | { status: "decoding" }
  | { status: "running"; progress: Progress }
  | { status: "done"; transcript: Transcript }
  | { status: "error"; error: ErrorKey };

export function useTranscription() {
  const [job, setJob] = useState<Job>({ status: "idle" });
  const session = useRef(0);
  const active = useRef<Worker | null>(null);

  function stopWorker() {
    session.current++;
    active.current?.terminate();
    active.current = null;
  }

  useEffect(() => stopWorker, []);

  async function start(
    file: File,
    options: Omit<TranscriptionRequest, "samples">,
  ) {
    stopWorker();
    const id = session.current;
    setJob({ status: "decoding" });

    let samples: Float32Array;
    try {
      samples = await decodeRecording(file);
    } catch (error) {
      if (id === session.current) {
        setJob({
          status: "error",
          error:
            error instanceof RecordingTooLongError
              ? "errorDuration"
              : "errorDecode",
        });
      }
      return;
    }

    if (id !== session.current) return;
    try {
      const worker = new Worker(
        new URL("./transcription.worker.ts", import.meta.url),
        {
          type: "module",
        },
      );
      active.current = worker;
      worker.onmessage = ({ data }: MessageEvent<WorkerMessage>) => {
        if (id !== session.current) return;
        if (data.type === "progress") {
          setJob({ status: "running", progress: data.progress });
          return;
        }
        stopWorker();
        setJob(
          data.type === "result"
            ? { status: "done", transcript: data.transcript }
            : { status: "error", error: "errorTranscription" },
        );
      };
      worker.onerror = () => {
        if (id === session.current) {
          stopWorker();
          setJob({ status: "error", error: "errorRead" });
        }
      };
      worker.postMessage(
        { samples, ...options } satisfies TranscriptionRequest,
        [samples.buffer as ArrayBuffer],
      );
      setJob({
        status: "running",
        progress: { phase: "loading", model: "whisper" },
      });
    } catch {
      stopWorker();
      setJob({ status: "error", error: "errorRead" });
    }
  }

  function reset() {
    stopWorker();
    setJob({ status: "idle" });
  }

  return { job, start, reset };
}
