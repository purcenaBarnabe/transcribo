import { useCallback, useEffect, useRef, useState } from "react";
import { parakeetModels } from "./assets";
import { decodeRecording } from "./audio";
import type { PassageRequest, PassageResponse } from "./passage.worker";
import { sampleRate, type Turn } from "./types";
import { inferenceBudget } from "./use-transcription";

export type PassageMessage =
  "checkingPassage" | "sameWording" | "noPassageWords" | "verificationWarning";

export function usePassageCheck(file: File) {
  const [state, setState] = useState<{
    index: number;
    message: PassageMessage;
  }>();
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), [file]);

  function cancel() {
    active.current?.abort();
    active.current = null;
    setState(undefined);
  }

  async function check(index: number, turn: Turn, downloadPrompt: string) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    setState({ index, message: "checkingPassage" });
    let worker: Worker | undefined;
    try {
      const cached = await Promise.all(
        parakeetModels.map((url) =>
          globalThis.caches?.match(url).catch(() => undefined),
        ),
      );
      signal.throwIfAborted();
      if (cached.some((asset) => !asset) && !window.confirm(downloadPrompt)) {
        cancel();
        return;
      }
      const recording = await decodeRecording(file, signal);
      const offset = Math.max(0, Math.floor((turn.start - 0.5) * sampleRate));
      const samples = recording.slice(
        offset,
        Math.ceil((turn.end + 0.5) * sampleRate),
      );
      signal.throwIfAborted();
      worker = new Worker(new URL("./passage.worker.ts", import.meta.url), {
        type: "module",
      });
      const result = await new Promise<PassageResponse>((resolve, reject) => {
        signal.addEventListener("abort", () => reject(signal.reason), {
          once: true,
        });
        worker!.onmessage = ({ data }: MessageEvent<PassageResponse>) =>
          resolve(data);
        worker!.onerror = worker!.onmessageerror = () =>
          reject(new Error("Passage verification failed"));
        worker!.postMessage(
          {
            samples,
            turn: {
              ...turn,
              start: turn.start - offset / sampleRate,
              end: turn.end - offset / sampleRate,
            },
            inference: inferenceBudget(),
          } satisfies PassageRequest,
          [samples.buffer],
        );
      });
      signal.throwIfAborted();
      if ("error" in result) throw new Error("Passage verification failed");
      if (!result.alternative)
        setState({
          index,
          message: result.matched ? "sameWording" : "noPassageWords",
        });
      else setState(undefined);
      return result.alternative;
    } catch {
      if (!signal.aborted) setState({ index, message: "verificationWarning" });
    } finally {
      worker?.terminate();
      if (active.current === controller) active.current = null;
    }
  }
  return {
    // Both only touch refs and state setters, so memoized rows can keep them.
    check: useCallback(check, [file]),
    cancel: useCallback(cancel, []),
    state,
    pending: state?.message === "checkingPassage",
  };
}
