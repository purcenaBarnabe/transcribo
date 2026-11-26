export const sampleRate = 16_000;
export const maxFileBytes = 512 * 1024 * 1024;
export const maxRecordingSeconds = 2 * 60 * 60;

export type Language = "auto" | "en" | "pt";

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

export interface TranscriptionRequest {
  samples: Float32Array;
  language: Language;
  verify: boolean;
  speakerCount?: number;
}

export type WorkerMessage =
  | { type: "progress"; progress: Progress }
  | { type: "result"; transcript: Transcript }
  | { type: "error"; message: string };
