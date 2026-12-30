import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RefObject } from "react";
import type { Copy } from "../copy";
import { turnAt } from "../transcription/transcript";
import type { Transcript, Turn } from "../transcription/types";
import { usePassageCheck } from "../transcription/use-passage-check";
import { usePlayback } from "../transcription/use-playback";
import type { Playback } from "../transcription/use-playback";
import { useTranscriptEdits } from "../transcription/use-transcript-edits";
import type { TranscriptEdits } from "../transcription/use-transcript-edits";
import { PlayerBar } from "./player-bar";
import { SpeakerMenu } from "./speaker-menu";
import type { SpeakerMenuTarget } from "./speaker-menu";
import { TranscriptHeader } from "./transcript-header";
import type { TranscriptView } from "./transcript-header";
import { TurnList } from "./turn-list";

type Props = {
  file: File;
  source: Transcript;
  draft: boolean;
  pending: boolean;
  copy: Copy;
  onEdit: () => void;
};

const inkCount = 8;

// Speakers given the same name share an ink, as they share a label in the text.
function speakerInks({ speakers, labelOf }: TranscriptEdits) {
  const inks = new Map<string, number>();
  for (const speaker of speakers) {
    const label = labelOf(speaker);
    if (!inks.has(label)) inks.set(label, inks.size % inkCount);
  }
  return (speaker: number | null) =>
    speaker === null ? undefined : inks.get(labelOf(speaker));
}

// Escape plays or pauses without leaving the text being corrected.
function usePlaybackKey(
  section: RefObject<HTMLElement | null>,
  toggle: () => void,
) {
  useEffect(() => {
    function press(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.repeat || event.isComposing) return;
      const focused = document.activeElement;
      if (
        section.current?.closest("[inert]") ||
        document.querySelector("dialog[open], :popover-open") ||
        (focused !== document.body && !section.current?.contains(focused))
      )
        return;
      event.preventDefault();
      toggle();
    }
    document.addEventListener("keydown", press);
    return () => document.removeEventListener("keydown", press);
  }, [section, toggle]);
}

export function TranscriptEditor({
  file,
  source,
  draft,
  pending,
  copy,
  onEdit,
}: Props) {
  const edits = useTranscriptEdits(source, copy, onEdit);
  const { turns, updateTurn, suggestWording } = edits;
  const playback = usePlayback(file, turns);
  const { playTurn, seek } = playback;
  const passage = usePassageCheck(file);
  const { check, cancel } = passage;
  const [view, setView] = useState<TranscriptView>("turns");
  const [menu, setMenu] = useState<SpeakerMenuTarget>();
  const section = useRef<HTMLElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const inkOf = speakerInks(edits);
  usePlaybackKey(section, playback.toggle);

  const checkTurn = useCallback(
    async (index: number, turn: Turn) => {
      const wording = await check(index, turn, copy.downloadPassageModel);
      if (wording) suggestWording(index, wording);
    },
    [check, suggestWording, copy],
  );
  const actions = useMemo(
    () => ({
      play: playTurn,
      openSpeakers: (index: number, anchor: HTMLElement) =>
        setMenu((open) =>
          open?.anchor === anchor ? undefined : { index, anchor },
        ),
      change: updateTurn,
      check: checkTurn,
      cancelCheck: cancel,
    }),
    [playTurn, updateTurn, checkTurn, cancel],
  );

  function seekTo(time: number) {
    seek(time);
    const row = list.current?.children[turnAt(turns, time) ?? 0];
    row?.scrollIntoView({ block: "center" });
  }

  return (
    <section
      ref={section}
      className="transcript"
      aria-labelledby="transcript-title"
      data-picture={playback.hasPicture || undefined}
    >
      <div className="sheet">
        <TranscriptHeader
          fileName={file.name}
          duration={playback.duration}
          draft={draft}
          pending={pending}
          edits={edits}
          inkOf={inkOf}
          view={view}
          copy={copy}
          onView={setView}
        />
        <Warnings source={source} copy={copy} />
        {turns.length === 0 ? (
          <p className="notice">{copy.noSpeech}</p>
        ) : view === "text" ? (
          <FullText edits={edits} copy={copy} />
        ) : (
          <div className="record">
            <p className="review-hint">
              {pending ? copy.howToStart : copy.howToReview}{" "}
              <span>{copy.howToPause}</span>
            </p>
            <TurnList
              list={list}
              turns={turns}
              labelOf={edits.labelOf}
              inkOf={inkOf}
              playback={playback}
              pending={pending}
              passage={passage}
              copy={copy}
              actions={actions}
            />
          </div>
        )}
        {turns.length > 0 && (
          <PlayerBar
            playback={playback}
            turns={turns}
            inkOf={inkOf}
            fileName={file.name}
            getText={() => edits.fullText().text}
            copy={copy}
            onSeek={seekTo}
          />
        )}
      </div>
      <Recording file={file} playback={playback} copy={copy} />
      {menu && (
        <SpeakerMenu
          key={menu.index}
          target={menu}
          edits={edits}
          inkOf={inkOf}
          copy={copy}
          onClose={() => setMenu((open) => (open === menu ? undefined : open))}
        />
      )}
    </section>
  );
}

function Warnings({ source, copy }: { source: Transcript; copy: Copy }) {
  return source.warnings.map((warning) => (
    <p key={warning} role="status" className="notice">
      {warning === "speaker-detection"
        ? copy.speakerWarning
        : copy.verificationWarning}
    </p>
  ));
}

function FullText({ edits, copy }: { edits: TranscriptEdits; copy: Copy }) {
  const current = edits.fullText();
  return (
    <textarea
      className="transcript-text"
      aria-label={copy.fullText}
      value={current.text}
      onChange={(event) => edits.replaceText(current, event.target.value)}
    />
  );
}

function Recording({
  file,
  playback,
  copy,
}: {
  file: File;
  playback: Playback;
  copy: Copy;
}) {
  // Some systems report audio-only WebM and MP4 files as video, so the picture
  // stays hidden until the browser finds one.
  const mayHavePicture =
    !file.type.startsWith("audio/") &&
    (file.type.startsWith("video/") ||
      /\.(mp4|webm|mov|mkv)$/i.test(file.name));
  if (!mayHavePicture) return <audio {...playback.mediaProps} />;
  return (
    <div className="recording-picture" hidden={!playback.hasPicture}>
      <video
        {...playback.mediaProps}
        playsInline
        aria-label={copy.recordingPlayer}
        onClick={() => {
          if (!document.fullscreenElement) playback.toggle();
        }}
        // Full screen brings the browser's own controls, including the volume.
        onDoubleClick={({ currentTarget }) => {
          if (!document.fullscreenElement)
            void currentTarget.requestFullscreen?.().catch(() => {});
        }}
      />
    </div>
  );
}
