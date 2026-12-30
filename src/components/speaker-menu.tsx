import { Check, Plus } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { flushSync } from "react-dom";
import type { Copy } from "../copy";
import { formatTime } from "../transcription/transcript";
import type { TranscriptEdits } from "../transcription/use-transcript-edits";

export type SpeakerMenuTarget = { index: number; anchor: HTMLElement };

type Props = {
  target: SpeakerMenuTarget;
  edits: TranscriptEdits;
  inkOf: (speaker: number | null) => number | undefined;
  copy: Copy;
  onClose: () => void;
};

const margin = 12;
const offset = 6;

function place(menu: HTMLElement, anchor: HTMLElement) {
  const box = anchor.getBoundingClientRect();
  const { offsetWidth: width, offsetHeight: height } = menu;
  const pageWidth = document.documentElement.clientWidth;
  const below = box.bottom + offset;
  const above = box.top - height - offset;
  const top =
    below + height > window.innerHeight - margin && above > margin
      ? above
      : below;
  const left = Math.max(margin, Math.min(box.left, pageWidth - width - margin));
  menu.style.top = `${top + window.scrollY}px`;
  menu.style.left = `${left + window.scrollX}px`;
}

export function SpeakerMenu({ target, edits, inkOf, copy, onClose }: Props) {
  const menu = useRef<HTMLDivElement>(null);
  const nameField = useRef<HTMLInputElement>(null);
  const { turns, speakers, labelOf, nameOf } = edits;
  const turn = turns[target.index];

  useLayoutEffect(() => {
    const element = menu.current!;
    element.showPopover();
    place(element, target.anchor);
    // On touch screens the keyboard would cover the list of speakers.
    if (nameField.current && matchMedia("(hover: hover)").matches)
      nameField.current.select();
    else element.focus();
  }, [target]);

  function assign(speaker: number | null) {
    edits.updateTurn(target.index, { speaker });
  }

  return (
    <div
      ref={menu}
      popover="auto"
      className="speaker-menu"
      role="dialog"
      tabIndex={-1}
      aria-label={`${copy.speaker} · ${formatTime(turn.start)}`}
      onToggle={(event) => {
        if (event.newState === "closed") onClose();
      }}
    >
      {turn.speaker !== null && (
        <label className="speaker-rename">
          {copy.renameSpeaker}
          <input
            ref={nameField}
            data-ink={inkOf(turn.speaker)}
            value={nameOf(turn.speaker)}
            placeholder={edits.numberedLabel(turn.speaker)}
            onChange={(event) =>
              edits.rename(turn.speaker!, event.target.value)
            }
            onKeyDown={(event) => {
              if (event.key === "Enter") menu.current?.hidePopover();
            }}
          />
        </label>
      )}
      <div role="group" aria-labelledby="assign-speaker">
        <h3 id="assign-speaker">{copy.assignSpeaker}</h3>
        {[...speakers, null].map((speaker) => (
          <button
            key={speaker}
            type="button"
            data-ink={inkOf(speaker)}
            aria-pressed={speaker === turn.speaker}
            onClick={() => {
              assign(speaker);
              menu.current?.hidePopover();
            }}
          >
            {labelOf(speaker)}
            {speaker === turn.speaker && <Check size={16} aria-hidden="true" />}
          </button>
        ))}
        <button
          type="button"
          className="speaker-add"
          onClick={() => {
            // The new name field must exist before it can take focus.
            flushSync(() => assign(edits.addSpeaker()));
            nameField.current?.focus();
          }}
        >
          <Plus size={16} aria-hidden="true" /> {copy.manualSpeaker}
        </button>
      </div>
    </div>
  );
}
