import {
  AudioLines,
  Check,
  CheckCircle2,
  Clipboard,
  LoaderCircle,
  CirclePause,
  Download,
  Play,
  Plus,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePassageCheck } from "../transcription/use-passage-check";
import type { Copy } from "../copy";
import { suggestSpeakerLabels } from "../transcription/speaker-labels";
import {
  editTranscript,
  transcriptParts,
  formatTime,
  preserveDraftEdits,
} from "../transcription/transcript";
import type { Transcript, Turn } from "../transcription/types";

type Props = {
  file: File;
  source: Transcript;
  draft: boolean;
  pending: boolean;
  copy: Copy;
  onEdit: () => void;
};

export function TranscriptEditor({
  file,
  source,
  draft,
  pending,
  copy,
  onEdit,
}: Props) {
  const [turns, setTurns] = useState(source.turns);
  const [previousSource, setPreviousSource] = useState(source);
  if (previousSource !== source) {
    setTurns(preserveDraftEdits(source.turns, turns, previousSource.turns));
    setPreviousSource(source);
  }
  const [extraSpeakers, setExtraSpeakers] = useState<number[]>([]);
  const speakers = [
    ...extraSpeakers,
    ...new Set(
      source.turns.flatMap(({ speaker }) =>
        speaker === null ? [] : [speaker],
      ),
    ),
  ];
  const [names, setNames] = useState<Record<number, string>>({});
  const suggestions = useMemo(
    () => suggestSpeakerLabels(source.turns),
    [source],
  );
  const [view, setView] = useState<"text" | "review">("text");
  const [copyState, setCopyState] = useState<"idle" | "done" | "error">("idle");
  const [url, setUrl] = useState<string>();
  const heading = useRef<HTMLHeadingElement>(null);
  const player = useRef<HTMLMediaElement | null>(null);
  const video =
    file.type.startsWith("video/") || /\.(mp4|webm|mov|mkv)$/i.test(file.name);

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "start" });
  }, []);

  function speakerName(speaker: number) {
    const suggestion = suggestions.get(speaker);
    return (
      names[speaker] ??
      (suggestion && ("name" in suggestion ? suggestion.name : copy.judge)) ??
      ""
    );
  }

  function label(speaker: number | null) {
    if (speaker === null) return copy.unassigned;
    return speakerName(speaker).trim() || `${copy.speaker} ${speaker + 1}`;
  }

  const passage = usePassageCheck(file);
  async function checkPassage(index: number) {
    const alternative = await passage.check(
      index,
      turns[index],
      copy.downloadPassageModel,
    );
    if (alternative) {
      setTurns((old) =>
        old.map((turn, i) => (i === index ? { ...turn, alternative } : turn)),
      );
    }
  }

  const [page, setPage] = useState(0);
  const pageSize = 50;
  const parts = transcriptParts(turns, label, copy.overlap);
  const text = parts.map((part) => part.value).join("");

  function updateTurn(index: number, change: Partial<Turn>) {
    onEdit();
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
      new Blob([text], { type: "text/plain;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = `${file.name.replace(/\.[^.]+$/, "")}.txt`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1_000);
  }

  async function copyTranscript() {
    try {
      await navigator.clipboard.writeText(text);
      setCopyState("done");
    } catch {
      setCopyState("error");
    }
  }

  return (
    <section className="transcript" aria-labelledby="transcript-title">
      <header className="transcript-header">
        <div>
          <h2
            id="transcript-title"
            ref={heading}
            tabIndex={-1}
            aria-describedby={
              draft ? "transcript-draft" : "transcript-complete"
            }
          >
            {copy.transcript} · {file.name}
          </h2>
          <p
            id={draft ? "transcript-draft" : "transcript-complete"}
            className="transcript-complete"
            role="status"
          >
            {pending ? (
              <LoaderCircle
                className="speaker-spinner"
                size={18}
                aria-hidden="true"
              />
            ) : draft ? (
              <CirclePause size={18} aria-hidden="true" />
            ) : (
              <CheckCircle2 size={18} aria-hidden="true" />
            )}
            {draft
              ? pending
                ? copy.draft
                : copy.interruptedDraft
              : copy.complete}
          </p>
        </div>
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
      {turns.length > 0 && (
        <div className="transcript-controls">
          <div
            className="transcript-views"
            role="group"
            aria-label={copy.transcriptView}
          >
            <button
              type="button"
              className="plain-button"
              aria-pressed={view === "text"}
              onClick={() => {
                player.current?.pause();
                setView("text");
              }}
            >
              {copy.fullText}
            </button>
            <button
              type="button"
              className="plain-button"
              aria-pressed={view === "review"}
              onClick={() => setView("review")}
            >
              {copy.reviewTurns}
            </button>
          </div>
          {suggestions.size > 0 && (
            <p className="field-hint">{copy.suggestedSpeakers}</p>
          )}
        </div>
      )}
      {turns.length === 0 ? (
        <p className="notice">{copy.noSpeech}</p>
      ) : view === "text" ? (
        <textarea
          className="transcript-text"
          aria-label={copy.fullText}
          value={text}
          onChange={(event) => {
            onEdit();
            setTurns(editTranscript(turns, parts, text, event.target.value));
            setCopyState("idle");
          }}
        />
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
          <details className="speaker-settings" hidden={pending}>
            <summary>{copy.rename}</summary>
            <div className="speaker-names">
              {speakers.map((speaker) => (
                <label key={speaker}>
                  {`${copy.speaker} ${speaker + 1}`}
                  <input
                    value={speakerName(speaker)}
                    placeholder={`${copy.speaker} ${speaker + 1}`}
                    onChange={(event) => {
                      onEdit();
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
                  setExtraSpeakers([
                    ...extraSpeakers,
                    Math.max(-1, ...speakers) + 1,
                  ])
                }
              >
                <Plus size={16} /> {copy.manualSpeaker}
              </button>
            </div>
          </details>
          {turns.length > pageSize && (
            <div className="actions">
              <button
                className="plain-button"
                disabled={!page}
                onClick={() => setPage(page - 1)}
              >
                {copy.previous}
              </button>
              <span role="status">
                {page + 1} / {Math.ceil(turns.length / pageSize)}
              </span>
              <button
                className="plain-button"
                disabled={(page + 1) * pageSize >= turns.length}
                onClick={() => setPage(page + 1)}
              >
                {copy.next}
              </button>
            </div>
          )}
          <ol className="turns">
            {turns
              .slice(page * pageSize, (page + 1) * pageSize)
              .map((turn, localIndex) => {
                const index = page * pageSize + localIndex;
                return (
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
                        <select
                          aria-label={`${copy.speaker} · ${formatTime(turn.start)}`}
                          disabled={pending}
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
                        {turn.overlap && (
                          <span className="overlap">
                            <AudioLines size={14} /> {copy.overlap}
                          </span>
                        )}
                      </div>
                      <textarea
                        aria-label={`${copy.transcript} · ${formatTime(turn.start)}`}
                        value={turn.text}
                        rows={Math.min(
                          10,
                          Math.max(2, Math.ceil(turn.text.length / 72)),
                        )}
                        onChange={(event) =>
                          updateTurn(index, { text: event.target.value })
                        }
                      />
                      {!pending && !turn.alternative && (
                        <div className="actions">
                          <button
                            type="button"
                            className="plain-button"
                            disabled={passage.pending}
                            onClick={() => void checkPassage(index)}
                          >
                            {copy.checkPassage}
                          </button>
                          {passage.state?.index === index && (
                            <span role="status">
                              {copy[passage.state.message]}
                            </span>
                          )}
                          {passage.pending &&
                            passage.state?.index === index && (
                              <button
                                type="button"
                                className="plain-button"
                                onClick={passage.cancel}
                              >
                                {copy.cancel}
                              </button>
                            )}
                        </div>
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
                );
              })}
          </ol>
        </>
      )}
    </section>
  );
}
