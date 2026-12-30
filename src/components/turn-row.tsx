import { AudioLines, Pause, Play, SearchCheck } from "lucide-react";
import { Fragment, memo } from "react";
import type { MouseEvent } from "react";
import type { Copy } from "../copy";
import { formatTime } from "../transcription/transcript";
import type { Turn } from "../transcription/types";
import type { PassageMessage } from "../transcription/use-passage-check";
import { wordChanges } from "../transcription/word-changes";

export type TurnActions = {
  play: (index: number) => void;
  openSpeakers: (index: number, anchor: HTMLElement) => void;
  change: (index: number, change: Partial<Turn>) => void;
  check: (index: number, turn: Turn) => void;
  cancelCheck: () => void;
};

type Props = {
  turn: Turn;
  index: number;
  label: string;
  ink?: number;
  // The turn above has the same speaker, so the name is not repeated.
  continued: boolean;
  playback?: "current" | "playing";
  pending: boolean;
  checking?: PassageMessage;
  checkDisabled: boolean;
  copy: Copy;
  actions: TurnActions;
};

export const TurnRow = memo(function TurnRow(props: Props) {
  const { turn, index, label, playback, pending, copy, actions } = props;
  const time = formatTime(turn.start);
  const PlaybackIcon = playback === "playing" ? Pause : Play;
  return (
    <li
      className="turn"
      data-ink={props.ink}
      data-continued={props.continued || undefined}
      data-playback={playback}
    >
      {!pending && (
        <button
          type="button"
          className="turn-speaker"
          aria-haspopup="dialog"
          aria-label={`${copy.speaker} · ${time}: ${label}`}
          onClick={(event) => actions.openSpeakers(index, event.currentTarget)}
        >
          {label}
        </button>
      )}
      <button
        type="button"
        className="turn-time"
        aria-label={`${playback === "playing" ? copy.pause : copy.replay} ${time}`}
        onClick={() => actions.play(index)}
      >
        <PlaybackIcon size={11} fill="currentColor" aria-hidden="true" />
        {time}
      </button>
      <div className="turn-text fit-content" data-value={turn.text}>
        <textarea
          rows={1}
          aria-label={`${copy.transcript} · ${time}`}
          value={turn.text}
          onChange={(event) =>
            actions.change(index, { text: event.target.value })
          }
        />
      </div>
      {!pending && <TurnNotes {...props} />}
    </li>
  );
});

function TurnNotes({
  turn,
  index,
  checking,
  checkDisabled,
  copy,
  actions,
}: Props) {
  return (
    <>
      {turn.overlap && (
        <span className="turn-overlap">
          <AudioLines size={14} aria-hidden="true" /> {copy.overlap}
        </span>
      )}
      {!turn.alternative && (
        <button
          type="button"
          className="turn-check"
          aria-label={copy.checkPassage}
          title={copy.checkPassage}
          disabled={checkDisabled}
          onClick={() => actions.check(index, turn)}
        >
          <SearchCheck size={15} aria-hidden="true" />
          <span>{copy.check}</span>
        </button>
      )}
      {checking && (
        <div className="turn-note" role="status">
          {copy[checking]}{" "}
          {checking === "checkingPassage" && (
            <button
              type="button"
              className="text-button"
              onClick={actions.cancelCheck}
            >
              {copy.cancel}
            </button>
          )}
        </div>
      )}
      {turn.alternative && (
        <WordingSuggestion
          current={turn.text}
          suggested={turn.alternative}
          copy={copy}
          onAccept={() =>
            actions.change(index, {
              text: turn.alternative,
              alternative: undefined,
            })
          }
          onDismiss={() => actions.change(index, { alternative: undefined })}
        />
      )}
    </>
  );
}

const changeTags = { same: Fragment, removed: "del", added: "ins" } as const;

function WordingSuggestion({
  current,
  suggested,
  copy,
  onAccept,
  onDismiss,
}: {
  current: string;
  suggested: string;
  copy: Copy;
  onAccept: () => void;
  onDismiss: () => void;
}) {
  // The buttons disappear once used, so the keyboard continues from the text.
  function answer(event: MouseEvent, respond: () => void) {
    const pressedKey = event.detail === 0;
    if (pressedKey)
      event.currentTarget.closest(".turn")?.querySelector("textarea")?.focus();
    respond();
  }

  return (
    <div
      className="turn-note turn-suggestion"
      role="group"
      aria-label={copy.alternative}
    >
      <p>
        <strong>{copy.alternative}:</strong>{" "}
        {wordChanges(current, suggested).map(({ kind, text }, index) => {
          const Tag = changeTags[kind];
          return (
            <Fragment key={index}>
              <Tag>{text}</Tag>{" "}
            </Fragment>
          );
        })}
      </p>
      <div>
        <button
          type="button"
          className="text-button"
          onClick={(event) => answer(event, onAccept)}
        >
          {copy.useAlternative}
        </button>
        <button
          type="button"
          className="text-button quiet"
          onClick={(event) => answer(event, onDismiss)}
        >
          {copy.dismissAlternative}
        </button>
      </div>
    </div>
  );
}
