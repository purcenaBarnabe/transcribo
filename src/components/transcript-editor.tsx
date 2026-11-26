import {
  AudioLines,
  Check,
  Clipboard,
  Download,
  Pencil,
  Play,
  Plus,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Copy } from "../copy";
import { exportText, formatTime } from "../transcription/transcript";
import type { Transcript, Turn } from "../transcription/types";

type Props = { file: File; source: Transcript; copy: Copy };

export function TranscriptEditor({ file, source, copy }: Props) {
  const [turns, setTurns] = useState(source.turns);
  const [speakers, setSpeakers] = useState(() => [
    ...new Set(
      source.turns.flatMap(({ speaker }) =>
        speaker === null ? [] : [speaker],
      ),
    ),
  ]);
  const [names, setNames] = useState<Record<number, string>>({});
  const [editing, setEditing] = useState<number | null>(null);
  const [copyState, setCopyState] = useState<"idle" | "done" | "error">("idle");
  const [url, setUrl] = useState<string>();
  const player = useRef<HTMLMediaElement | null>(null);
  const video =
    file.type.startsWith("video/") || /\.(mp4|webm|mov|mkv)$/i.test(file.name);

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  const label = (speaker: number | null) =>
    speaker === null
      ? copy.unassigned
      : names[speaker]?.trim() || `${copy.speaker} ${speaker + 1}`;
  const text = () => exportText(turns, label, copy.overlap);

  function updateTurn(index: number, change: Partial<Turn>) {
    setTurns((old) =>
      old.map((turn, i) => (i === index ? { ...turn, ...change } : turn)),
    );
    setCopyState("idle");
  }

  function jump(start: number) {
    if (!player.current) return;
    player.current.currentTime = start;
    void player.current.play().catch(() => {});
  }

  function download() {
    const objectUrl = URL.createObjectURL(
      new Blob([text()], { type: "text/plain;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = `${file.name.replace(/\.[^.]+$/, "")}.txt`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1_000);
  }

  async function copyTranscript() {
    try {
      await navigator.clipboard.writeText(text());
      setCopyState("done");
    } catch {
      setCopyState("error");
    }
  }

  return (
    <section className="transcript" aria-labelledby="transcript-title">
      <header className="transcript-header">
        <h2 id="transcript-title">{copy.transcript}</h2>
        {turns.length > 0 && (
          <div className="actions">
            <button
              className="plain-button"
              type="button"
              onClick={() => void copyTranscript()}
            >
              {copyState === "done" ? (
                <Check size={16} />
              ) : (
                <Clipboard size={16} />
              )}
              {copyState === "done" ? copy.copied : copy.copy}
            </button>
            <button className="plain-button" type="button" onClick={download}>
              <Download size={16} /> {copy.download}
            </button>
          </div>
        )}
      </header>
      {copyState === "error" && (
        <p role="status" className="notice">
          {copy.copyError}
        </p>
      )}
      {source.warnings.map((warning) => (
        <p key={warning} role="status" className="notice">
          {warning === "speaker-detection"
            ? copy.speakerWarning
            : copy.verificationWarning}
        </p>
      ))}
      {turns.length === 0 ? (
        <p className="notice">{copy.noSpeech}</p>
      ) : (
        <>
          <div className="transport">
            {video ? (
              <video
                src={url}
                preload="metadata"
                controls
                playsInline
                aria-label={copy.recordingPlayer}
                ref={(element) => {
                  player.current = element;
                }}
              />
            ) : (
              <audio
                src={url}
                preload="metadata"
                controls
                aria-label={copy.recordingPlayer}
                ref={(element) => {
                  player.current = element;
                }}
              />
            )}
          </div>
          <details className="speaker-settings">
            <summary>{copy.rename}</summary>
            <div className="speaker-names">
              {speakers.map((speaker) => (
                <label key={speaker}>
                  {`${copy.speaker} ${speaker + 1}`}
                  <input
                    value={names[speaker] ?? ""}
                    placeholder={label(speaker)}
                    onChange={(event) => {
                      setNames({ ...names, [speaker]: event.target.value });
                      setCopyState("idle");
                    }}
                  />
                </label>
              ))}
              <button
                className="plain-button"
                type="button"
                onClick={() =>
                  setSpeakers([...speakers, Math.max(-1, ...speakers) + 1])
                }
              >
                <Plus size={16} /> {copy.manualSpeaker}
              </button>
            </div>
          </details>
          <ol className="turns">
            {turns.map((turn, index) => (
              <li key={index} className="turn">
                <button
                  type="button"
                  className="timecode"
                  onClick={() => jump(turn.start)}
                  aria-label={`${copy.replay} ${formatTime(turn.start)}`}
                >
                  <Play size={13} /> {formatTime(turn.start)}
                </button>
                <div className="turn-body">
                  <div className="turn-heading">
                    <strong>{label(turn.speaker)}</strong>
                    {turn.overlap && (
                      <span className="overlap">
                        <AudioLines size={14} /> {copy.overlap}
                      </span>
                    )}
                    <button
                      className="edit-button"
                      type="button"
                      onClick={() =>
                        setEditing(editing === index ? null : index)
                      }
                    >
                      {editing === index ? (
                        <Check size={14} />
                      ) : (
                        <Pencil size={14} />
                      )}
                      {editing === index ? copy.save : copy.edit}
                    </button>
                  </div>
                  {editing === index ? (
                    <div className="turn-editor">
                      <select
                        aria-label={copy.speaker}
                        value={turn.speaker ?? ""}
                        onChange={(event) =>
                          updateTurn(index, {
                            speaker:
                              event.target.value === ""
                                ? null
                                : Number(event.target.value),
                          })
                        }
                      >
                        <option value="">{copy.unassigned}</option>
                        {speakers.map((speaker) => (
                          <option key={speaker} value={speaker}>
                            {label(speaker)}
                          </option>
                        ))}
                      </select>
                      <textarea
                        aria-label={copy.transcript}
                        value={turn.text}
                        rows={Math.max(2, Math.ceil(turn.text.length / 72))}
                        onChange={(event) =>
                          updateTurn(index, { text: event.target.value })
                        }
                      />
                    </div>
                  ) : (
                    <p>{turn.text}</p>
                  )}
                  {turn.alternative && (
                    <details className="alternative">
                      <summary>{copy.alternative}</summary>
                      <p>{turn.alternative}</p>
                      <button
                        className="plain-button"
                        type="button"
                        onClick={() =>
                          updateTurn(index, {
                            text: turn.alternative,
                            alternative: undefined,
                          })
                        }
                      >
                        {copy.useAlternative}
                      </button>
                    </details>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
