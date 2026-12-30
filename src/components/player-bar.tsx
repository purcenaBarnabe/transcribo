import { Check, Copy as CopyIcon, Download, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import type { Copy } from "../copy";
import { downloadFile } from "../download";
import { formatTime } from "../transcription/transcript";
import type { Turn } from "../transcription/types";
import type { Playback } from "../transcription/use-playback";

type Props = {
  playback: Playback;
  turns: Turn[];
  inkOf: (speaker: number | null) => number | undefined;
  fileName: string;
  getText: () => string;
  copy: Copy;
  onSeek: (time: number) => void;
};

const speeds = [0.75, 1, 1.25, 1.5, 2];

function useMediaTime(media: RefObject<HTMLMediaElement | null>) {
  const [time, setTime] = useState(0);
  useEffect(() => {
    const element = media.current;
    if (!element) return;
    const update = () => setTime(element.currentTime);
    element.addEventListener("timeupdate", update);
    element.addEventListener("seeking", update);
    return () => {
      element.removeEventListener("timeupdate", update);
      element.removeEventListener("seeking", update);
    };
  }, [media]);
  return [time, setTime] as const;
}

export function PlayerBar(props: Props) {
  const { playback, copy } = props;
  return (
    <div className="player">
      <div
        className="player-transport"
        role="group"
        aria-label={copy.recordingPlayer}
      >
        <button
          type="button"
          className="player-toggle"
          aria-label={playback.playing ? copy.pause : copy.play}
          aria-keyshortcuts="Escape"
          title="Esc"
          disabled={!playback.playable}
          onClick={playback.toggle}
        >
          {playback.playing ? (
            <Pause size={19} fill="currentColor" aria-hidden="true" />
          ) : (
            <Play size={19} fill="currentColor" aria-hidden="true" />
          )}
        </button>
        <Timeline {...props} />
        <SpeedControl {...props} />
      </div>
      <ExportActions {...props} />
    </div>
  );
}

function Timeline({ playback, turns, inkOf, copy, onSeek }: Props) {
  const [time, setTime] = useMediaTime(playback.media);
  const duration = playback.duration || (turns.at(-1)?.end ?? 0);

  function moveTo(next: number) {
    // The slider must show the new time at once. Otherwise React restores the
    // old value and the browser reports it as a second change.
    setTime(next);
    onSeek(next);
  }

  return (
    <div className="player-timeline">
      <button
        type="button"
        className="player-back"
        aria-label={copy.back}
        title={copy.back}
        disabled={!playback.playable}
        onClick={() => moveTo(Math.max(0, time - 5))}
      >
        −5 s
      </button>
      <span className="player-time">{formatTime(time)}</span>
      <div className="player-track">
        <SpeakerTrack turns={turns} inkOf={inkOf} duration={duration} />
        <input
          type="range"
          min={0}
          max={duration}
          step={0.1}
          value={Math.min(time, duration)}
          disabled={!playback.playable}
          aria-label={copy.position}
          aria-valuetext={copy.positionOf(
            formatTime(time),
            formatTime(duration),
          )}
          onChange={(event) => moveTo(Number(event.target.value))}
        />
      </div>
      <span className="player-time">{formatTime(duration)}</span>
    </div>
  );
}

// One path per speaker, so a two-hour hearing still draws only a few elements.
function SpeakerTrack({
  turns,
  inkOf,
  duration,
}: Pick<Props, "turns" | "inkOf"> & { duration: number }) {
  const paths = new Map<number | undefined, string>();
  for (const { speaker, start, end } of turns) {
    const ink = inkOf(speaker);
    const segment = `M${start.toFixed(1)} 0H${end.toFixed(1)}V1H${start.toFixed(1)}Z`;
    paths.set(ink, (paths.get(ink) ?? "") + segment);
  }
  return (
    <svg
      viewBox={`0 0 ${Math.max(duration, 1)} 1`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {[...paths].map(([ink, path]) => (
        <path key={ink ?? "none"} data-ink={ink} d={path} />
      ))}
    </svg>
  );
}

function SpeedControl({ playback, copy }: Props) {
  return (
    <select
      className="player-speed"
      aria-label={copy.speed}
      defaultValue={1}
      disabled={!playback.playable}
      onChange={(event) => {
        if (playback.media.current)
          playback.media.current.playbackRate = Number(event.target.value);
      }}
    >
      {speeds.map((speed) => (
        <option key={speed} value={speed}>
          {speed}×
        </option>
      ))}
    </select>
  );
}

function ExportActions({ fileName, getText, copy }: Props) {
  const [state, setState] = useState<"idle" | "done" | "error">("idle");
  const timer = useRef<number>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copyText() {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(getText());
      setState("done");
      timer.current = window.setTimeout(() => setState("idle"), 2500);
    } catch {
      setState("error");
    }
  }

  function download() {
    downloadFile(
      new Blob([getText()], { type: "text/plain;charset=utf-8" }),
      `${fileName.replace(/\.[^.]+$/, "")}.txt`,
    );
  }

  return (
    <div className="player-export">
      {state === "error" && (
        <p role="status" className="notice">
          {copy.copyError}
        </p>
      )}
      <button type="button" onClick={() => void copyText()}>
        {state === "done" ? (
          <Check size={16} aria-hidden="true" />
        ) : (
          <CopyIcon size={16} aria-hidden="true" />
        )}
        <span>{state === "done" ? copy.copied : copy.copy}</span>
      </button>
      <button type="button" className="player-download" onClick={download}>
        <Download size={16} aria-hidden="true" />
        <span>{copy.download}</span>
      </button>
    </div>
  );
}
