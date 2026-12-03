import type { SpeakerSegment, TimedWord, Turn } from "./types";

function overlap(a: TimedWord | SpeakerSegment, b: TimedWord | SpeakerSegment) {
  return Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start));
}

export function buildTurns(
  words: TimedWord[],
  segments: SpeakerSegment[],
  draft?: Turn[],
): Turn[] {
  const ordered = [...segments].sort((a, b) => a.start - b.start);
  const active: SpeakerSegment[] = [];
  const turns: Turn[] = [];
  let cursor = 0;
  let draftIndex = 0;

  for (const word of words) {
    const text = word.text.trim();
    if (!text) continue;
    // Timestamped decoders occasionally return equal start and end times.
    const timed = { ...word, end: Math.max(word.end, word.start + 0.06) };

    while (cursor < ordered.length && ordered[cursor].start < timed.end) {
      active.push(ordered[cursor++]);
    }

    const durations = new Map<number, number>();
    for (let i = active.length - 1; i >= 0; i--) {
      const segment = active[i];
      if (segment.end <= word.start) {
        active.splice(i, 1);
      } else {
        const duration = overlap(timed, segment);
        if (duration > 0) {
          durations.set(
            segment.speaker,
            Math.max(duration, durations.get(segment.speaker) ?? 0),
          );
        }
      }
    }

    const previous = turns.at(-1);
    const ranked = [...durations.entries()].sort(
      ([first, a], [, b]) => b - a || Number(previous?.speaker === first) * -1,
    );
    const speaker = ranked[0]?.[0] ?? null;
    const simultaneous = active.some(
      (first) =>
        first.speaker === speaker &&
        active.some(
          (second) =>
            second.speaker !== speaker &&
            Math.min(first.end, second.end, timed.end) -
              Math.max(first.start, second.start, timed.start) >=
              0.045,
        ),
    );
    while (
      draft &&
      draftIndex + 1 < draft.length &&
      word.start >= draft[draftIndex + 1].start
    )
      draftIndex++;
    const wordEnd = Math.max(word.end, word.start);

    if (
      previous &&
      (!draft || previous.draftIndex === draftIndex) &&
      previous.speaker === speaker &&
      previous.overlap === simultaneous &&
      word.start - previous.end < 1.35 &&
      wordEnd - previous.start <= 24
    ) {
      previous.end = Math.max(previous.end, wordEnd);
      previous.text +=
        /^[’'](?:clock|s|t|re|ve|ll|d|m)\b/iu.test(text) ||
        /^[,.;:!?)\]}]/u.test(text)
          ? text
          : ` ${text}`;
    } else {
      turns.push({
        speaker,
        start: word.start,
        end: wordEnd,
        text,
        overlap: simultaneous,
        ...(draft && { draftIndex }),
      });
    }
  }

  return turns;
}

// Keep a user-edited draft passage intact if detection splits it across voices.
export function preserveDraftEdits(
  finalTurns: Turn[],
  draft: Turn[],
  original: Turn[],
) {
  const output: Turn[] = [];
  const saved = new Map<number, Turn>();
  for (const turn of finalTurns) {
    const index = turn.draftIndex;
    if (
      index === undefined ||
      !draft[index] ||
      draft[index].text === original[index]?.text
    ) {
      output.push(turn);
      continue;
    }
    const previous = saved.get(index);
    if (previous) {
      if (previous.speaker !== turn.speaker) previous.speaker = null;
      previous.overlap ||= turn.overlap;
    } else {
      const edited = {
        ...draft[index],
        speaker: turn.speaker,
        overlap: turn.overlap,
      };
      output.push(edited);
      saved.set(index, edited);
    }
  }
  return output;
}

function normalize(text: string) {
  return text
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function addAlternatives(turns: Turn[], words: TimedWord[]): Turn[] {
  let cursor = 0;
  return turns.map((turn, index) => {
    const start =
      index > 0
        ? Math.max(turns[index - 1].end, turn.start - 0.2)
        : turn.start - 0.2;
    const end = Math.min(turn.end + 0.2, turns[index + 1]?.start ?? Infinity);
    const selected: string[] = [];
    while (cursor < words.length) {
      const word = words[cursor];
      const middle = (word.start + word.end) / 2;
      if (middle > end) break;
      if (middle >= start) selected.push(word.text.trim());
      cursor++;
    }
    const alternative = selected.join(" ").trim();
    return alternative && normalize(turn.text) !== normalize(alternative)
      ? { ...turn, alternative }
      : turn;
  });
}

export function formatTime(seconds: number) {
  const value = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(value / 3600);
  const rest = [Math.floor((value % 3600) / 60), value % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
  return hours > 0 ? `${hours}:${rest}` : rest;
}

export function exportText(
  turns: Turn[],
  speakerName: (speaker: number | null) => string,
  overlapLabel: string,
) {
  const groups: { label: string; turns: Turn[] }[] = [];
  for (const turn of turns) {
    if (!turn.text.trim()) continue;
    const label = speakerName(turn.speaker);
    const previous = groups.at(-1);
    if (
      previous?.label === label &&
      turn.speaker !== null &&
      previous.turns[0].speaker !== null
    )
      previous.turns.push(turn);
    else groups.push({ label, turns: [turn] });
  }
  return groups
    .map(({ label, turns }) => {
      const allOverlap = turns.every((turn) => turn.overlap);
      const header = `[${formatTime(turns[0].start)}] ${label}${allOverlap ? ` · ${overlapLabel}` : ""}`;
      const body = turns
        .map((turn) =>
          turn.overlap && !allOverlap
            ? `[${overlapLabel}: ${turn.text.trim()}]`
            : turn.text.trim(),
        )
        .join(" ");
      return `${header}\n${body}`;
    })
    .join("\n\n");
}
