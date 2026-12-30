import { useCallback, useEffect, useRef, useState } from "react";
import type { SyntheticEvent } from "react";
import { turnAt } from "./transcript";
import type { Turn } from "./types";

type MediaEvent = SyntheticEvent<HTMLMediaElement>;

export function usePlayback(file: File, turns: Turn[]) {
  const media = useRef<HTMLMediaElement | null>(null);
  const [url, setUrl] = useState<string>();
  const [playing, setPlaying] = useState(false);
  const [playable, setPlayable] = useState(true);
  const [duration, setDuration] = useState(0);
  const [hasPicture, setHasPicture] = useState(false);
  const [current, setCurrent] = useState<number>();
  const started = useRef(false);
  const measuring = useRef(false);
  // Memoized rows keep the same callbacks, so these read the latest turns.
  const latestTurns = useRef(turns);
  useEffect(() => {
    latestTurns.current = turns;
  });

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  function readMetadata({ currentTarget: element }: MediaEvent) {
    setHasPicture(
      element instanceof HTMLVideoElement && element.videoWidth > 0,
    );
    // Browser recordings omit their length. Seeking past the end reveals it.
    if (element.duration === Infinity) {
      measuring.current = true;
      element.currentTime = Number.MAX_SAFE_INTEGER;
    }
  }

  function readDuration({ currentTarget: element }: MediaEvent) {
    if (!Number.isFinite(element.duration)) return;
    setDuration(element.duration);
    if (measuring.current) {
      measuring.current = false;
      element.currentTime = 0;
    }
  }

  function follow({ currentTarget: element }: MediaEvent) {
    if (started.current && !measuring.current)
      setCurrent(turnAt(turns, element.currentTime));
  }

  const attach = useCallback((element: HTMLMediaElement | null) => {
    media.current = element;
  }, []);

  const seek = useCallback((time: number) => {
    const element = media.current;
    if (!element) return;
    started.current = true;
    element.currentTime = time;
    setCurrent(turnAt(latestTurns.current, time));
  }, []);

  const toggle = useCallback(() => {
    const element = media.current;
    if (!element) return;
    if (element.paused) void element.play().catch(() => {});
    else element.pause();
  }, []);

  const playTurn = useCallback(
    (index: number) => {
      const element = media.current;
      if (!element) return;
      const heard = turnAt(latestTurns.current, element.currentTime);
      if (!element.paused && heard === index) {
        element.pause();
        return;
      }
      seek(latestTurns.current[index].start);
      void element.play().catch(() => {});
    },
    [seek],
  );

  return {
    media,
    playing,
    playable,
    duration,
    hasPicture,
    current,
    seek,
    toggle,
    playTurn,
    mediaProps: {
      ref: attach,
      src: url,
      preload: "metadata",
      onLoadedMetadata: readMetadata,
      onDurationChange: readDuration,
      onTimeUpdate: follow,
      onPlay() {
        started.current = true;
        setPlaying(true);
      },
      onPause: () => setPlaying(false),
      onEnded: () => setCurrent(undefined),
      onError: () => setPlayable(false),
    } as const,
  };
}

export type Playback = ReturnType<typeof usePlayback>;
