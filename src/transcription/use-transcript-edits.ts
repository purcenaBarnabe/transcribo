import { useCallback, useMemo, useState } from "react";
import type { Copy } from "../copy";
import { suggestSpeakerLabels } from "./speaker-labels";
import {
  editTranscript,
  preserveDraftEdits,
  transcriptParts,
} from "./transcript";
import type { Transcript, Turn } from "./types";

export function useTranscriptEdits(
  source: Transcript,
  copy: Copy,
  onEdit: () => void,
) {
  const [turns, setTurns] = useState(source.turns);
  const [previousSource, setPreviousSource] = useState(source);
  if (previousSource !== source) {
    setTurns(preserveDraftEdits(source.turns, turns, previousSource.turns));
    setPreviousSource(source);
  }
  const [names, setNames] = useState<Record<number, string>>({});
  const [addedSpeakers, setAddedSpeakers] = useState<number[]>([]);
  const suggestions = useMemo(
    () => suggestSpeakerLabels(source.turns),
    [source],
  );
  const speakers = useMemo(() => {
    const detected = source.turns.flatMap(({ speaker }) =>
      speaker === null ? [] : [speaker],
    );
    return [...new Set([...detected, ...addedSpeakers])];
  }, [source, addedSpeakers]);

  function nameOf(speaker: number) {
    const suggestion = suggestions.get(speaker);
    return (
      names[speaker] ??
      (suggestion && ("name" in suggestion ? suggestion.name : copy.judge)) ??
      ""
    );
  }

  function numberedLabel(speaker: number) {
    return `${copy.speaker} ${speaker + 1}`;
  }

  function labelOf(speaker: number | null) {
    if (speaker === null) return copy.unassigned;
    return nameOf(speaker).trim() || numberedLabel(speaker);
  }

  const updateTurn = useCallback(
    (index: number, change: Partial<Turn>) => {
      onEdit();
      setTurns((old) =>
        old.map((turn, i) => (i === index ? { ...turn, ...change } : turn)),
      );
    },
    [onEdit],
  );

  const suggestWording = useCallback((index: number, alternative: string) => {
    setTurns((old) =>
      old.map((turn, i) => (i === index ? { ...turn, alternative } : turn)),
    );
  }, []);

  function rename(speaker: number, name: string) {
    onEdit();
    setNames((old) => ({ ...old, [speaker]: name }));
  }

  function addSpeaker() {
    const speaker = Math.max(-1, ...speakers) + 1;
    setAddedSpeakers((old) => [...old, speaker]);
    return speaker;
  }

  function fullText() {
    const parts = transcriptParts(turns, labelOf, copy.overlap);
    return { parts, text: parts.map((part) => part.value).join("") };
  }

  function replaceText(
    { parts, text }: ReturnType<typeof fullText>,
    next: string,
  ) {
    onEdit();
    setTurns(editTranscript(turns, parts, text, next));
  }

  return {
    turns,
    speakers,
    hasSuggestedNames: suggestions.size > 0,
    nameOf,
    numberedLabel,
    labelOf,
    updateTurn,
    suggestWording,
    rename,
    addSpeaker,
    fullText,
    replaceText,
  };
}

export type TranscriptEdits = ReturnType<typeof useTranscriptEdits>;
