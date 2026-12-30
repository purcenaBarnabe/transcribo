import type { Copy } from "../copy";
import type { Progress } from "../transcription/types";
import { Wave } from "./wave";

type Props = {
  // Absent while the browser is still reading the recording.
  progress?: Progress;
  verify: boolean;
  screenAwake: boolean;
  copy: Copy;
  onCancel: () => void;
};

function activityOf(progress: Progress | undefined, copy: Copy) {
  if (!progress) return copy.decode;
  if (progress.phase === "transcribing") return copy.transcribing;
  if (progress.phase === "speakers") return copy.detecting;
  if (progress.phase === "verifying") return copy.verifying;
  if (progress.model === "parakeet") return copy.loadingParakeet;
  if (progress.model === "diarization") return copy.loadingSpeakers;
  return copy.loadingWhisper;
}

function stepOf(progress: Progress | undefined) {
  if (!progress) return 0;
  if (progress.phase === "verifying" || progress.model === "parakeet") return 3;
  if (progress.phase === "speakers" || progress.model === "diarization")
    return 2;
  return 1;
}

function percentOf(fraction: number | undefined) {
  if (fraction === undefined) return;
  // Reserve 100% for work that has really finished.
  return fraction === 1 ? 100 : Math.min(99, Math.round(fraction * 100));
}

export function ProgressPanel({
  progress,
  verify,
  screenAwake,
  copy,
  onCancel,
}: Props) {
  const activity = activityOf(progress, copy);
  const percent = percentOf(progress?.fraction);
  const current = stepOf(progress);
  const steps = [
    copy.stepReading,
    copy.stepTranscription,
    copy.stepSpeakers,
    ...(verify ? [copy.stepWording] : []),
  ];
  const measured =
    progress?.phase === "transcribing"
      ? copy.transcriptionProgress
      : copy.downloadProgress;
  return (
    <div className="progress">
      <Wave />
      <div className="progress-heading">
        <div role="status">
          <strong>{activity}</strong>
          <span className="visually-hidden">
            {" "}
            {copy.progressStep(current + 1, steps.length)}
          </span>
        </div>
        {percent !== undefined && <span>{percent}%</span>}
      </div>
      <button className="plain-button" type="button" onClick={onCancel}>
        {copy.cancel}
      </button>
      <ol className="progress-steps">
        {steps.map((step, index) => (
          <li
            key={step}
            className={index < current ? "is-done" : undefined}
            aria-current={index === current ? "step" : undefined}
          >
            {index === current && (
              <progress
                max={1}
                value={progress?.fraction}
                aria-label={percent === undefined ? activity : measured}
              />
            )}
            {step}
          </li>
        ))}
      </ol>
      <p className="progress-hint">
        {screenAwake ? copy.screenAwake : copy.keepScreenAwake}
      </p>
    </div>
  );
}
