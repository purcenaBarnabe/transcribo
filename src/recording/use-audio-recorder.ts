import { useEffect, useRef, useState } from "react";
import { maxRecordingSeconds } from "../transcription/types";

export type RecorderError =
  "errorMicrophone" | "errorMicrophoneBlocked" | "errorMicrophoneMissing";

type Session = {
  recorder: MediaRecorder;
  stream: MediaStream;
  name: string;
  chunks: Blob[];
  discarded: boolean;
  // Milliseconds recorded before the current stretch, and when it began.
  recorded: number;
  resumedAt?: number;
};

const formats = [
  { type: "audio/webm;codecs=opus", extension: "webm" },
  { type: "audio/mp4", extension: "m4a" },
  { type: "audio/ogg;codecs=opus", extension: "ogg" },
];

// Room recordings lose distant voices to call-oriented audio processing.
const microphone: MediaTrackConstraints = {
  channelCount: 1,
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: true,
};

function errorKey(error: unknown): RecorderError {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError")
    return "errorMicrophoneBlocked";
  if (name === "NotFoundError" || name === "OverconstrainedError")
    return "errorMicrophoneMissing";
  return "errorMicrophone";
}

function timestamp(date: Date) {
  const [month, day, hour, minute] = [
    date.getMonth() + 1,
    date.getDate(),
    date.getHours(),
    date.getMinutes(),
  ].map((part) => String(part).padStart(2, "0"));
  return `${date.getFullYear()}-${month}-${day}-${hour}h${minute}`;
}

function secondsRecorded({ recorded, resumedAt }: Session) {
  const current = resumedAt === undefined ? 0 : performance.now() - resumedAt;
  return (recorded + current) / 1000;
}

function holdClock(session: Session) {
  session.recorded = secondsRecorded(session) * 1000;
  session.resumedAt = undefined;
}

function openSession(stream: MediaStream, prefix: string): Session {
  const format = formats.find(({ type }) =>
    MediaRecorder.isTypeSupported(type),
  );
  const recorder = new MediaRecorder(stream, {
    mimeType: format?.type,
    audioBitsPerSecond: 64_000,
  });
  return {
    recorder,
    stream,
    name: `${prefix}-${timestamp(new Date())}.${format?.extension ?? "webm"}`,
    chunks: [],
    discarded: false,
    recorded: 0,
  };
}

function toFile({ chunks, name, recorder }: Session) {
  const type = (recorder.mimeType || chunks[0].type).split(";")[0];
  return new File(chunks, name, { type });
}

export function useAudioRecorder(
  onFinish: (file: File, seconds: number) => void,
) {
  const [status, setStatus] = useState<
    "idle" | "starting" | "recording" | "paused"
  >("idle");
  const [stream, setStream] = useState<MediaStream>();
  const [error, setError] = useState<RecorderError>();
  const session = useRef<Session | null>(null);
  const attempt = useRef(0);
  const finish = useRef(onFinish);
  useEffect(() => {
    finish.current = onFinish;
  });

  function close(ended: Session) {
    holdClock(ended);
    ended.stream.getTracks().forEach((track) => track.stop());
    if (session.current === ended) session.current = null;
    setStream(undefined);
    setStatus("idle");
    if (!ended.discarded && ended.chunks.length)
      finish.current(toFile(ended), ended.recorded / 1000);
  }

  function begin(stream: MediaStream, prefix: string) {
    const opened = openSession(stream, prefix);
    const { recorder, chunks } = opened;
    session.current = opened;
    recorder.ondataavailable = ({ data }) => {
      if (data.size) chunks.push(data);
    };
    // Also runs when the microphone is unplugged, keeping what was recorded.
    recorder.onstop = () => close(opened);
    recorder.start(1000);
    opened.resumedAt = performance.now();
    setStream(stream);
    setStatus("recording");
  }

  async function start(prefix: string) {
    if (status !== "idle") return;
    const request = ++attempt.current;
    setError(undefined);
    setStatus("starting");
    let input: MediaStream | undefined;
    try {
      input = await navigator.mediaDevices.getUserMedia({ audio: microphone });
      if (request !== attempt.current)
        input.getTracks().forEach((track) => track.stop());
      else begin(input, prefix);
    } catch (reason) {
      input?.getTracks().forEach((track) => track.stop());
      if (request !== attempt.current) return;
      session.current = null;
      setStatus("idle");
      setError(errorKey(reason));
    }
  }

  function pause() {
    if (!session.current) return;
    session.current.recorder.pause();
    holdClock(session.current);
    setStatus("paused");
  }

  function resume() {
    if (!session.current) return;
    session.current.recorder.resume();
    session.current.resumedAt = performance.now();
    setStatus("recording");
  }

  function stop({ discard = false } = {}) {
    if (!session.current) return;
    session.current.discarded = discard;
    session.current.recorder.stop();
  }

  useEffect(() => {
    if (status !== "recording" || !session.current) return;
    // Stop just before the limit so that the recording can be transcribed.
    const remaining =
      maxRecordingSeconds - 2 - secondsRecorded(session.current);
    const timer = setTimeout(() => stop(), Math.max(0, remaining * 1000));
    return () => clearTimeout(timer);
  }, [status]);

  useEffect(
    () => () => {
      attempt.current++;
      stop({ discard: true });
    },
    [],
  );

  return {
    status,
    stream,
    error,
    elapsed: () => (session.current ? secondsRecorded(session.current) : 0),
    clearError: () => setError(undefined),
    start,
    pause,
    resume,
    finish: () => stop(),
    discard: () => stop({ discard: true }),
  };
}

export type AudioRecorder = ReturnType<typeof useAudioRecorder>;
