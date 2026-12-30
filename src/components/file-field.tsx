import { FileAudio2, Mic, Paperclip } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { DragEvent } from "react";
import type { Copy, Locale } from "../copy";
import { formatSize } from "../format";
import type { AudioRecorder } from "../recording/use-audio-recorder";
import { formatTime } from "../transcription/transcript";
import { Wave } from "./wave";

type Props = {
  file?: File;
  // Present when the file was recorded here and not chosen from the device.
  recordedSeconds?: number;
  error?: "errorType" | "errorSize";
  recorder: AudioRecorder;
  screenAwake: boolean;
  copy: Copy;
  locale: Locale;
  onSelect: (file: File) => void;
  onRecord: () => void;
  onSaveRecording: () => void;
  onKeepFile: () => void;
};

export function FileField(props: Props) {
  const { file, error, recorder, copy } = props;
  const capturing =
    recorder.status === "recording" || recorder.status === "paused";
  return (
    <div
      className="file-field"
      role="group"
      aria-labelledby="file-label"
      aria-describedby="file-hint"
    >
      <span id="file-label" className="field-label">
        {copy.file}
      </span>
      {capturing ? (
        <RecordingSlot recorder={recorder} copy={copy} />
      ) : (
        <FileSlot {...props} />
      )}
      <p className="field-hint" id="file-hint">
        {!capturing
          ? copy.supported
          : props.screenAwake
            ? copy.screenAwake
            : copy.keepScreenAwake}
      </p>
      {recorder.error && (
        <p className="notice error" role="alert">
          {copy[recorder.error]}
        </p>
      )}
      {error && (
        <p className="notice error" role="alert">
          {copy[error]}{" "}
          {file && (
            <button
              className="plain-button"
              type="button"
              onClick={props.onKeepFile}
            >
              {copy.keepFile(file.name)}
            </button>
          )}
        </p>
      )}
    </div>
  );
}

function FileSlot({
  file,
  recordedSeconds,
  recorder,
  copy,
  locale,
  onSelect,
  onRecord,
  onSaveRecording,
}: Props) {
  const picker = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function drop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    const selected = event.dataTransfer.files.item(0);
    if (selected) onSelect(selected);
  }

  return (
    <div
      className={`file-slot${file ? " has-file" : ""}${dragging ? " dragging" : ""}`}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setDragging(false);
      }}
      onDrop={drop}
    >
      <input
        ref={picker}
        aria-label={copy.file}
        type="file"
        accept="audio/*,video/*,.mp3,.wav,.m4a,.mp4,.webm,.flac,.ogg,.opus,.mov"
        hidden
        onChange={(event) => {
          const selected = event.target.files?.item(0);
          if (selected) onSelect(selected);
          event.target.value = "";
        }}
      />
      {file && (
        <>
          <FileAudio2 className="file-icon" size={23} aria-hidden="true" />
          <div className="file-details">
            <strong title={file.name}>{file.name}</strong>
            <span>
              {formatSize(file.size, locale)}
              {recordedSeconds !== undefined && (
                <>
                  {` · ${formatTime(recordedSeconds)} · `}
                  <button
                    type="button"
                    className="text-button"
                    onClick={onSaveRecording}
                  >
                    {copy.saveRecording}
                  </button>
                </>
              )}
            </span>
          </div>
        </>
      )}
      <div className="file-sources">
        <button
          className="plain-button"
          type="button"
          onClick={() => picker.current?.click()}
        >
          {!file && <Paperclip size={17} aria-hidden="true" />}
          {file ? copy.replace : copy.choose}
        </button>
        <button
          className="plain-button"
          type="button"
          disabled={recorder.status === "starting"}
          onClick={onRecord}
        >
          <Mic size={17} aria-hidden="true" />
          {copy.record}
        </button>
      </div>
      {!file && <span className="file-hint">{copy.drop}</span>}
    </div>
  );
}

function RecordingSlot({
  recorder,
  copy,
}: {
  recorder: AudioRecorder;
  copy: Copy;
}) {
  const paused = recorder.status === "paused";
  const finishButton = useRef<HTMLButtonElement>(null);
  // The button that started the recording is gone, so focus moves on.
  useEffect(() => finishButton.current?.focus(), []);

  function discard() {
    if (window.confirm(copy.confirmDiscard)) recorder.discard();
  }

  return (
    <div className="file-slot recording-slot">
      <Wave stream={paused ? undefined : recorder.stream} />
      <div className="file-details">
        <RecordingClock elapsed={recorder.elapsed} running={!paused} />
        <span role="status">
          {paused ? copy.recordingPaused : copy.recording}
        </span>
      </div>
      <div className="file-sources">
        <button type="button" className="text-button quiet" onClick={discard}>
          {copy.discardRecording}
        </button>
        <button
          type="button"
          className="plain-button"
          onClick={paused ? recorder.resume : recorder.pause}
        >
          {paused ? copy.resumeRecording : copy.pauseRecording}
        </button>
        <button
          ref={finishButton}
          type="button"
          className="primary-button"
          onClick={recorder.finish}
        >
          {copy.finishRecording}
        </button>
      </div>
    </div>
  );
}

function RecordingClock({
  elapsed,
  running,
}: {
  elapsed: () => number;
  running: boolean;
}) {
  const [seconds, setSeconds] = useState(elapsed);
  const read = useRef(elapsed);
  useEffect(() => {
    read.current = elapsed;
  });
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setSeconds(read.current()), 250);
    return () => clearInterval(timer);
  }, [running]);
  return (
    <strong className="recording-clock" role="timer">
      {formatTime(seconds)}
    </strong>
  );
}
