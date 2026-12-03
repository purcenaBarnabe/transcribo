export const sampleRate = 16_000;
export const maxFileBytes = 512 * 1024 * 1024;
export const maxRecordingSeconds = 2 * 60 * 60;

export type Language = "auto" | "en" | "pt";
export type WhisperVariant = "small" | "large";

export interface TimedWord {
  text: string;
  start: number;
  end: number;
}

export interface SpeakerSegment {
  speaker: number;
  start: number;
  end: number;
}

export interface Turn {
  speaker: number | null;
  start: number;
  end: number;
  text: string;
  overlap: boolean;
  alternative?: string;
  draftIndex?: number;
  layout?: { before?: string; after?: string };
}

export interface Transcript {
  turns: Turn[];
  warnings: ("speaker-detection" | "verification")[];
}

export type Progress = {
  phase: "loading" | "transcribing" | "speakers" | "verifying";
  model?: "whisper" | "parakeet" | "diarization";
  fraction?: number;
};

export interface InferenceBudget {
  threads: number;
  allowWebGPU: boolean;
}

export interface TranscriptionRequest {
  samples: Float32Array;
  inference: InferenceBudget;
  model: WhisperVariant;
  language: Language;
  verify: boolean;
  speakerCount?: number;
  fastSpeakers?: boolean;
}

export type WorkerMessage =
  | { type: "progress"; progress: Progress }
  | { type: "draft"; transcript: Transcript }
  | { type: "result"; transcript: Transcript }
  | { type: "error"; message: string };
