import { CheckCircle2, CirclePause, LoaderCircle, Plus } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Copy } from "../copy";
import { formatTime } from "../transcription/transcript";
import type { TranscriptEdits } from "../transcription/use-transcript-edits";

export type TranscriptView = "turns" | "text";

type Props = {
  fileName: string;
  duration: number;
  draft: boolean;
  pending: boolean;
  edits: TranscriptEdits;
  inkOf: (speaker: number | null) => number | undefined;
  view: TranscriptView;
  copy: Copy;
  onView: (view: TranscriptView) => void;
};

export function TranscriptHeader(props: Props) {
  const { fileName, duration, draft, pending, edits, copy } = props;
  const heading = useRef<HTMLHeadingElement>(null);
  const statusId = draft ? "transcript-draft" : "transcript-complete";
  const hasTurns = edits.turns.length > 0;

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "start" });
  }, []);

  return (
    <header>
      <div className="transcript-header">
        <h2
          id="transcript-title"
          ref={heading}
          tabIndex={-1}
          aria-describedby={statusId}
        >
          {copy.transcript}
        </h2>
        {hasTurns && <ViewSwitch {...props} />}
      </div>
      <dl className="record-details">
        <div>
          <dt>{copy.recordingLabel}</dt>
          <dd>
            <span className="record-file">{fileName}</span>
            {duration > 0 && (
              <span className="record-duration">{formatTime(duration)}</span>
            )}
          </dd>
        </div>
        <div>
          <dt>{copy.statusLabel}</dt>
          <dd>
            <span id={statusId} className="record-status" role="status">
              <StatusIcon draft={draft} pending={pending} />
              {!draft
                ? copy.complete
                : pending
                  ? copy.draft
                  : copy.interruptedDraft}
            </span>
          </dd>
        </div>
        {hasTurns && (
          <div>
            <dt>{copy.speakersLabel}</dt>
            <dd>
              {pending ? (
                <span className="field-hint">{copy.detecting}…</span>
              ) : (
                <SpeakerNames {...props} />
              )}
            </dd>
          </div>
        )}
      </dl>
    </header>
  );
}

function StatusIcon({ draft, pending }: { draft: boolean; pending: boolean }) {
  if (!draft) return <CheckCircle2 size={17} aria-hidden="true" />;
  if (!pending) return <CirclePause size={17} aria-hidden="true" />;
  return (
    <LoaderCircle className="speaker-spinner" size={17} aria-hidden="true" />
  );
}

function ViewSwitch({ view, copy, onView }: Props) {
  const options = [
    ["turns", copy.reviewTurns],
    ["text", copy.fullText],
  ] as const;
  return (
    <div
      className="transcript-views"
      role="group"
      aria-label={copy.transcriptView}
    >
      {options.map(([option, label]) => (
        <button
          key={option}
          type="button"
          aria-pressed={view === option}
          onClick={() => onView(option)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function SpeakerNames({ edits, inkOf, copy }: Props) {
  return (
    <>
      <div className="speaker-names">
        {edits.speakers.map((speaker) => {
          const placeholder = edits.numberedLabel(speaker);
          const name = edits.nameOf(speaker);
          return (
            <span
              key={speaker}
              className="fit-content"
              data-value={name || placeholder}
              data-ink={inkOf(speaker)}
            >
              <input
                size={1}
                aria-label={placeholder}
                value={name}
                placeholder={placeholder}
                onChange={(event) => edits.rename(speaker, event.target.value)}
              />
            </span>
          );
        })}
        {edits.speakers.length === 0 && (
          <button
            type="button"
            className="text-button"
            onClick={() => edits.addSpeaker()}
          >
            <Plus size={15} aria-hidden="true" /> {copy.manualSpeaker}
          </button>
        )}
      </div>
      {edits.hasSuggestedNames && (
        <p className="field-hint">{copy.suggestedSpeakers}</p>
      )}
    </>
  );
}
