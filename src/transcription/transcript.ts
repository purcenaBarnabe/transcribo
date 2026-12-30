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
      (draft[index].layout?.before === undefined &&
        draft[index].layout?.after === undefined &&
        draft[index].text === original[index]?.text)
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

export function splitWords(text: string) {
  return text.split(/\s+/).filter(Boolean);
}

export function normalize(text: string) {
  return text
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

// The second model's words for each turn, by the time they were spoken.
function wordsByTurn(turns: Turn[], words: TimedWord[]) {
  let cursor = 0;
  return turns.map((turn, index) => {
    const previousEnd = turns[index - 1]?.end ?? -Infinity;
    const nextStart = turns[index + 1]?.start ?? Infinity;
    const start = Math.max(previousEnd, turn.start - 0.2);
    const end = Math.min(turn.end + 0.2, nextStart);
    const selected: string[] = [];
    while (cursor < words.length) {
      const word = words[cursor];
      const middle = (word.start + word.end) / 2;
      // The last word of a turn can trail off into the pause after it.
      const trailing = word.start < turn.end && middle < nextStart - 0.2;
      if (middle > end && !trailing) break;
      if (middle >= start) selected.push(...splitWords(word.text));
      cursor++;
    }
    return selected;
  });
}

const boundaryWords = 3;

// Consecutive words on which both lists agree, from the start.
function agreement(a: string[], b: string[]) {
  const limit = Math.min(boundaryWords, a.length, b.length);
  let count = 0;
  while (count < limit && normalize(a[count]) === normalize(b[count])) count++;
  return count;
}

// The models can time the same word on different sides of a boundary between
// turns. Split their words where both sides agree best with the first model.
function settleBoundary(
  [turn, next]: Turn[],
  [heard, heardNext]: string[][],
): string[][] {
  const words = [...heard, ...heardNext];
  const ending = splitWords(turn.text).reverse();
  const opening = splitWords(next.text);
  let best = { split: heard.length, score: -1 };
  for (const shift of [0, -1, 1, -2, 2, -3, 3]) {
    const split = heard.length + shift;
    if (split < 0 || split > words.length) continue;
    const score =
      agreement(words.slice(0, split).reverse(), ending) +
      agreement(words.slice(split), opening);
    if (score > best.score) best = { split, score };
  }
  return [words.slice(0, best.split), words.slice(best.split)];
}

export function addAlternatives(turns: Turn[], words: TimedWord[]): Turn[] {
  const heard = wordsByTurn(turns, words);
  for (let i = 0; i + 1 < turns.length; i++)
    [heard[i], heard[i + 1]] = settleBoundary(
      [turns[i], turns[i + 1]],
      [heard[i], heard[i + 1]],
    );
  return turns.map((turn, index) => {
    const alternative = heard[index].join(" ");
    return alternative && normalize(turn.text) !== normalize(alternative)
      ? { ...turn, alternative }
      : turn;
  });
}

// The turn being heard at a given time. Pauses belong to the turn before them.
export function turnAt(turns: Turn[], time: number) {
  let low = 0;
  let high = turns.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    // Media elements can land slightly before the requested position.
    if (turns[middle].start <= time + 0.05) low = middle + 1;
    else high = middle;
  }
  return low ? low - 1 : undefined;
}

export function formatTime(seconds: number) {
  const value = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(value / 3600);
  const rest = [Math.floor((value % 3600) / 60), value % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
  return hours > 0 ? `${hours}:${rest}` : rest;
}

type TextPart = {
  index: number;
  field: "before" | "text" | "after";
  value: string;
};

export function transcriptParts(
  turns: Turn[],
  speakerName: (speaker: number | null) => string,
  overlapLabel: string,
): TextPart[] {
  const groups: { label: string; indices: number[] }[] = [];
  turns.forEach((turn, index) => {
    if (!turn.text.trim() && !turn.layout) return;
    const label = speakerName(turn.speaker);
    const previous = groups.at(-1);
    if (
      previous?.label === label &&
      turn.speaker !== null &&
      turns[previous.indices[0]].speaker !== null
    )
      previous.indices.push(index);
    else groups.push({ label, indices: [index] });
  });
  const parts: TextPart[] = [];
  for (const { label, indices } of groups) {
    const allOverlap = indices.every((i) => turns[i].overlap);
    for (const index of indices) {
      const turn = turns[index];
      const inline = turn.overlap && !allOverlap;
      const header =
        index === indices[0]
          ? `${parts.length ? "\n\n" : ""}[${formatTime(turn.start)}] ${label}${allOverlap ? ` · ${overlapLabel}` : ""}\n`
          : " ";
      parts.push(
        {
          index,
          field: "before",
          value:
            turn.layout?.before ??
            header + (inline ? `[${overlapLabel}: ` : ""),
        },
        {
          index,
          field: "text",
          value: turn.layout ? turn.text : turn.text.trim(),
        },
        {
          index,
          field: "after",
          value: turn.layout?.after ?? (inline ? "]" : ""),
        },
      );
    }
  }
  return parts;
}

export function exportText(
  turns: Turn[],
  speakerName: (speaker: number | null) => string,
  overlapLabel: string,
) {
  return transcriptParts(turns, speakerName, overlapLabel)
    .map((part) => part.value)
    .join("");
}

// Apply a textarea replacement to the underlying turns. Formatting edits stay
// attached to the adjacent turn so that playback timings survive free-form edits.
export function editTranscript(
  turns: Turn[],
  parts: TextPart[],
  old: string,
  next: string,
): Turn[] {
  if (!parts.length && turns.length)
    return [
      { ...turns[0], text: next, layout: { before: "", after: "" } },
      ...turns.slice(1),
    ];
  let start = 0;
  while (
    start < old.length &&
    start < next.length &&
    old[start] === next[start]
  )
    start++;
  let end = old.length,
    nextEnd = next.length;
  while (end > start && nextEnd > start && old[end - 1] === next[nextEnd - 1]) {
    end--;
    nextEnd--;
  }
  const insertion = next.slice(start, nextEnd);
  const updated = [...turns];
  let offset = 0;
  const ranges = parts.map((part) => {
    const from = offset;
    offset += part.value.length;
    return { ...part, from, to: offset };
  });
  const target =
    ranges.find(
      (r) => r.field === "text" && r.from <= start && r.to >= start,
    ) ??
    ranges.find((r) => r.field === "text" && r.from >= start && r.from < end) ??
    ranges.find((r) => r.to > start) ??
    ranges.at(-1);
  for (const range of ranges) {
    if (range !== target && (range.to <= start || range.from >= end)) continue;
    const value =
      range.value.slice(0, Math.max(0, start - range.from)) +
      (range === target ? insertion : "") +
      range.value.slice(Math.max(0, end - range.from));
    if (value === range.value) continue;
    const turn = updated[range.index];
    updated[range.index] =
      range.field === "text"
        ? { ...turn, text: value, layout: turn.layout ?? {} }
        : { ...turn, layout: { ...turn.layout, [range.field]: value } };
  }
  return updated;
}
