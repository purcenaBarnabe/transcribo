import { useEffect } from "react";
import type { KeyboardEvent, RefObject } from "react";
import type { Copy } from "../copy";
import type { Turn } from "../transcription/types";
import type { PassageMessage } from "../transcription/use-passage-check";
import type { Playback } from "../transcription/use-playback";
import { TurnRow } from "./turn-row";
import type { TurnActions } from "./turn-row";

type Props = {
  list: RefObject<HTMLOListElement | null>;
  turns: Turn[];
  labelOf: (speaker: number | null) => string;
  inkOf: (speaker: number | null) => number | undefined;
  playback: Playback;
  pending: boolean;
  passage: {
    state?: { index: number; message: PassageMessage };
    pending: boolean;
  };
  copy: Copy;
  actions: TurnActions;
};

// Space at the bottom of the window covered by the playback bar.
const barHeight = 110;

// Start times survive the switch from draft to final turns, so a passage being
// edited keeps its field when the speakers arrive.
function turnKeys(turns: Turn[]) {
  let repeated = 0;
  return turns.map(({ start }, index) => {
    repeated = turns[index - 1]?.start === start ? repeated + 1 : 0;
    return `${start}-${repeated}`;
  });
}

function continuesSpeaker(
  turns: Turn[],
  index: number,
  labelOf: Props["labelOf"],
) {
  const [previous, turn] = [turns[index - 1], turns[index]];
  return (
    previous !== undefined &&
    previous.speaker !== null &&
    turn.speaker !== null &&
    labelOf(previous.speaker) === labelOf(turn.speaker)
  );
}

function isInView(element: Element) {
  const { top, bottom } = element.getBoundingClientRect();
  return bottom > 0 && bottom < window.innerHeight - barHeight && top >= 0;
}

// Keep the text in step with the audio while the reader is following along.
// Someone who scrolled elsewhere, or is typing elsewhere, is left in place.
function useFollowPlayback(
  list: RefObject<HTMLOListElement | null>,
  { playing, current }: Playback,
) {
  useEffect(() => {
    if (!playing || current === undefined) return;
    const row = list.current?.children[current];
    const previous = row?.previousElementSibling;
    if (!row || !previous || !isInView(previous) || isInView(row)) return;
    const field = document.activeElement;
    if (
      field instanceof HTMLTextAreaElement &&
      !row.contains(field) &&
      !previous.contains(field)
    )
      return;
    const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    row.scrollIntoView({
      block: "center",
      behavior: smooth ? "smooth" : "auto",
    });
  }, [list, playing, current]);
}

// The arrow keys cross from one turn to the next, as in a single document.
function moveBetweenTurns(event: KeyboardEvent<HTMLOListElement>) {
  const field = event.target;
  if (!(field instanceof HTMLTextAreaElement)) return;
  if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
  const down =
    event.key === "ArrowDown" && field.selectionStart === field.value.length;
  const up = event.key === "ArrowUp" && field.selectionEnd === 0;
  if (!down && !up) return;
  const row = field.closest(".turn");
  const target = (
    down ? row?.nextElementSibling : row?.previousElementSibling
  )?.querySelector("textarea");
  if (!target) return;
  event.preventDefault();
  target.focus();
  const caret = down ? 0 : target.value.length;
  target.setSelectionRange(caret, caret);
}

export function TurnList(props: Props) {
  const { list, turns, labelOf, inkOf, playback, passage, copy } = props;
  useFollowPlayback(list, playback);
  const keys = turnKeys(turns);
  return (
    <ol className="turns" ref={list} onKeyDown={moveBetweenTurns}>
      {turns.map((turn, index) => (
        <TurnRow
          key={keys[index]}
          turn={turn}
          index={index}
          label={labelOf(turn.speaker)}
          ink={inkOf(turn.speaker)}
          continued={continuesSpeaker(turns, index, labelOf)}
          playback={
            playback.current !== index
              ? undefined
              : playback.playing
                ? "playing"
                : "current"
          }
          pending={props.pending}
          checking={
            passage.state?.index === index ? passage.state.message : undefined
          }
          checkDisabled={passage.pending}
          copy={copy}
          actions={props.actions}
        />
      ))}
    </ol>
  );
}
