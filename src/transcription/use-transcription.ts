import { useEffect, useRef, useState } from "react";
import { decodeRecording, RecordingTooLongError } from "./audio";
import type {
  InferenceBudget,
  Progress,
  Transcript,
  TranscriptionRequest,
  WorkerMessage,
} from "./types";

export function isMobileDevice() {
  return (
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
    matchMedia("(pointer: coarse)").matches
  );
}

export function inferenceBudget(): InferenceBudget {
  const mobile = isMobileDevice();
  const cores = navigator.hardwareConcurrency || 1;
  return {
    threads:
      crossOriginIsolated && !mobile
        ? Math.min(4, Math.max(1, Math.floor(cores / 2)))
        : 1,
    allowWebGPU: !mobile,
  };
}

type ErrorKey =
  "errorDecode" | "errorDuration" | "errorRead" | "errorTranscription";
type Job =
  | { status: "idle" }
  | { status: "decoding" }
  | { status: "running"; progress: Progress }
  | { status: "done" }
  | { status: "error"; error: ErrorKey };

export function useTranscription() {
  const [job, setJob] = useState<Job>({ status: "idle" });
  const [result, setResult] = useState<{
    id: number;
    file: File;
    transcript: Transcript;
    draft: boolean;
  }>();
  const decodeQueue = useRef(Promise.resolve());
  const session = useRef(0);
  const active = useRef<Worker | null>(null);
  const decoding = useRef<AbortController | null>(null);

  function stopWorker() {
    session.current++;
    decoding.current?.abort();
    decoding.current = null;
    active.current?.terminate();
    active.current = null;
  }

  useEffect(() => stopWorker, []);

  async function start(
    file: File,
    options: Omit<TranscriptionRequest, "samples" | "inference">,
  ) {
    stopWorker();
    const id = session.current;
    const controller = new AbortController();
    decoding.current = controller;
    setJob({ status: "decoding" });

    let samples: Float32Array;
    try {
      const pending = decodeQueue.current.then(() =>
        decodeRecording(file, controller.signal),
      );
      decodeQueue.current = pending.then(
        () => {},
        () => {},
      );
      samples = await pending;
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
    } finally {
      if (decoding.current === controller) decoding.current = null;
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
        if (data.type === "draft") {
          setResult({ id, file, draft: true, transcript: data.transcript });
          return;
        }
        stopWorker();
        if (data.type === "result")
          setResult({ id, file, draft: false, transcript: data.transcript });
        setJob(
          data.type === "result"
            ? { status: "done" }
            : { status: "error", error: "errorTranscription" },
        );
      };
      function workerError() {
        if (id === session.current) {
          stopWorker();
          setJob({ status: "error", error: "errorRead" });
        }
      }
      worker.onerror = workerError;
      worker.onmessageerror = workerError;
      worker.postMessage(
        {
          samples,
          inference: inferenceBudget(),
          ...options,
        } satisfies TranscriptionRequest,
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

  return {
    job,
    result,
    activeResult: result?.id === session.current,
    start,
    reset,
  };
}
