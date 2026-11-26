import {
  ArrowRight,
  AudioLines,
  ChevronDown,
  FileAudio2,
  CodeXml,
  LockKeyhole,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { FormEvent, DragEvent } from "react";
import { TranscriptEditor } from "./components/transcript-editor";
import { translations } from "./copy";
import type { Copy, Locale } from "./copy";
import { missingModelBytes } from "./transcription/assets";
import { maxFileBytes } from "./transcription/types";
import type { Language, Progress } from "./transcription/types";
import { useTranscription } from "./transcription/use-transcription";

const supportedExtensions =
  /\.(aac|aif[fc]?|flac|m4[av]|mkv|mov|mp[34]|og[ag]|opus|wav|webm)$/i;

function initialLocale(): Locale {
  const browser = navigator.language.startsWith("pt") ? "pt" : "en";
  try {
    const saved = localStorage.getItem("transcribo-language");
    return saved === "en" || saved === "pt" ? saved : browser;
  } catch {
    return browser;
  }
}

function modelStatus(progress: Progress, copy: Copy) {
  if (progress.phase === "transcribing") return copy.transcribing;
  if (progress.phase === "speakers") return copy.detecting;
  if (progress.phase === "verifying") return copy.verifying;
  if (progress.model === "parakeet") return copy.loadingParakeet;
  if (progress.model === "diarization") return copy.loadingSpeakers;
  return copy.loadingWhisper;
}

function formatSize(bytes: number, locale: Locale) {
  const display =
    bytes >= 1_000_000_000 ? bytes / 1_000_000_000 : bytes / 1_000_000;
  return (
    new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(
      display,
    ) + (bytes >= 1_000_000_000 ? " GB" : " MB")
  );
}

export function App() {
  const [locale, setLocale] = useState(initialLocale);
  const [file, setFile] = useState<File>();
  const [fileError, setFileError] = useState<"errorType" | "errorSize">();
  const [dragging, setDragging] = useState(false);
  const [language, setLanguage] = useState<Language>("auto");
  const [verify, setVerify] = useState(false);
  const [speakerCount, setSpeakerCount] = useState<number>();
  const [missingBytes, setMissingBytes] = useState<number | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const confirmation = useRef<HTMLDialogElement>(null);
  const { job, start, reset } = useTranscription();
  const copy = translations[locale];
  const busy = job.status === "decoding" || job.status === "running";

  useEffect(() => {
    document.documentElement.lang = locale === "pt" ? "pt-BR" : "en";
    try {
      localStorage.setItem("transcribo-language", locale);
    } catch {
      // Locale remains available for this page if browser storage is restricted.
    }
  }, [locale]);

  useEffect(() => {
    let current = true;
    void missingModelBytes(verify).then((bytes) => {
      if (current) setMissingBytes(bytes);
    });
    return () => {
      current = false;
    };
  }, [verify, job.status]);

  function select(selected: File) {
    if (busy) return;
    if (
      !selected.size ||
      (!/^(audio|video)\//.test(selected.type) &&
        !supportedExtensions.test(selected.name))
    ) {
      setFileError("errorType");
      return;
    }
    if (selected.size > maxFileBytes) {
      setFileError("errorSize");
      return;
    }
    setFileError(undefined);
    setFile(selected);
    reset();
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    const selected = event.dataTransfer.files.item(0);
    if (selected) select(selected);
  }

  function run() {
    if (!file) return;
    setFileError(undefined);
    void start(file, { language, verify, speakerCount });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!file || busy || missingBytes === null) return;
    if (missingBytes > 0) {
      confirmation.current?.showModal();
    } else {
      run();
    }
  }

  const fraction = job.status === "running" ? job.progress.fraction : undefined;

  return (
    <div className="shell">
      <header className="site-header">
        <span className="wordmark">
          <AudioLines size={22} aria-hidden="true" /> transcribo
        </span>
        <div className="site-controls">
          <div
            className="locale-control"
            role="group"
            aria-label={
              locale === "en" ? "Interface language" : "Idioma da interface"
            }
          >
            <button
              type="button"
              lang="en"
              aria-label="English interface"
              aria-pressed={locale === "en"}
              onClick={() => setLocale("en")}
            >
              EN
            </button>
            <button
              type="button"
              lang="pt-BR"
              aria-label="Interface em português"
              aria-pressed={locale === "pt"}
              onClick={() => setLocale("pt")}
            >
              PT
            </button>
          </div>
          <a
            className="source-link"
            href="https://github.com/purcenaBarnabe/transcribo"
            target="_blank"
            rel="noreferrer"
            aria-label={copy.source}
          >
            <CodeXml size={19} aria-hidden="true" />
          </a>
        </div>
      </header>
      <main>
        <div className="intro">
          <h1>{copy.title}</h1>
          <p>{copy.description}</p>
        </div>
        <form className="recording" onSubmit={submit} aria-label={copy.file}>
          <input
            ref={picker}
            aria-label={copy.file}
            type="file"
            accept="audio/*,video/*,.mp3,.wav,.m4a,.mp4,.webm,.flac,.ogg,.opus,.mov"
            hidden
            disabled={busy}
            onChange={(event) => {
              const selected = event.target.files?.item(0);
              if (selected) select(selected);
              event.target.value = "";
            }}
          />
          <div
            className={`file-slot${file ? " has-file" : ""}${dragging ? " dragging" : ""}`}
            onDragOver={(event) => {
              event.preventDefault();
              if (!busy) setDragging(true);
            }}
            onDragLeave={(event) => {
              if (
                !event.currentTarget.contains(
                  event.relatedTarget as Node | null,
                )
              )
                setDragging(false);
            }}
            onDrop={drop}
          >
            {file ? (
              <>
                <span className="file-icon">
                  <FileAudio2 size={21} />
                </span>
                <div className="file-details">
                  <strong>{file.name}</strong>
                  <span>{formatSize(file.size, locale)}</span>
                </div>
                <button
                  className="plain-button"
                  type="button"
                  disabled={busy}
                  onClick={() => picker.current?.click()}
                >
                  {copy.replace}
                </button>
              </>
            ) : (
              <>
                <span className="upload-mark" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                  <i />
                  <i />
                  <Upload size={25} />
                  <i />
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
                <button
                  className="choose-button"
                  type="button"
                  onClick={() => picker.current?.click()}
                >
                  {copy.choose}
                </button>
                <span>{copy.drop}</span>
                <small>{copy.supported}</small>
              </>
            )}
          </div>
          {fileError && (
            <p className="notice error" role="alert">
              {copy[fileError]}
            </p>
          )}
          <div className="recording-controls">
            <label className="language-control">
              {copy.language}
              <span className="select-wrap">
                <select
                  value={language}
                  disabled={busy}
                  onChange={(event) =>
                    setLanguage(event.target.value as Language)
                  }
                >
                  <option value="auto">{copy.auto}</option>
                  <option value="en">{copy.english}</option>
                  <option value="pt">{copy.portuguese}</option>
                </select>
                <ChevronDown size={15} aria-hidden="true" />
              </span>
            </label>
            {busy ? (
              <button
                className="plain-button stop-button"
                type="button"
                onClick={reset}
              >
                <X size={17} /> {copy.cancel}
              </button>
            ) : (
              <button
                className="primary-button"
                type="submit"
                disabled={!file || missingBytes === null}
              >
                {copy.transcribe} <ArrowRight size={18} />
              </button>
            )}
          </div>
          <details className="options">
            <summary>{copy.options}</summary>
            <div className="option-controls">
              <label className="verify-control">
                <input
                  type="checkbox"
                  checked={verify}
                  disabled={busy}
                  onChange={(event) => {
                    setMissingBytes(null);
                    setVerify(event.target.checked);
                  }}
                />
                <span>
                  {copy.verify}
                  <small>{copy.verifyHint}</small>
                </span>
              </label>
              <label className="speaker-count">
                {copy.speakers}
                <select
                  disabled={busy}
                  value={speakerCount ?? ""}
                  onChange={(event) =>
                    setSpeakerCount(
                      event.target.value
                        ? Number(event.target.value)
                        : undefined,
                    )
                  }
                >
                  <option value="">{copy.detect}</option>
                  {Array.from({ length: 12 }, (_, index) => index + 1).map(
                    (count) => (
                      <option key={count} value={count}>
                        {count}
                      </option>
                    ),
                  )}
                </select>
              </label>
            </div>
          </details>
          {busy && (
            <div className="progress" role="status">
              <div>
                <span>
                  {job.status === "decoding"
                    ? copy.decode
                    : modelStatus(job.progress, copy)}
                </span>
                {fraction !== undefined && (
                  <span>{Math.round(fraction * 100)}%</span>
                )}
              </div>
              <progress max={1} value={fraction} aria-label={copy.busy} />
            </div>
          )}
          {job.status === "error" && (
            <p className="notice error" role="alert">
              {copy[job.error]}
            </p>
          )}
        </form>
        <div className="privacy-line">
          <span>
            <LockKeyhole size={15} aria-hidden="true" /> {copy.private}
          </span>
          {missingBytes === 0 && (
            <span className="models-ready">{copy.ready}</span>
          )}
        </div>
        {file && job.status === "done" && (
          <TranscriptEditor file={file} source={job.transcript} copy={copy} />
        )}
      </main>
      <dialog
        ref={confirmation}
        className="setup"
        aria-labelledby="setup-title"
      >
        <h2 id="setup-title">{copy.setupTitle}</h2>
        <p>{copy.setupText(formatSize(missingBytes ?? 0, locale))}</p>
        <div className="actions">
          <button
            className="plain-button"
            type="button"
            onClick={() => confirmation.current?.close()}
          >
            {copy.cancel}
          </button>
          <button
            className="primary-button"
            type="button"
            onClick={() => {
              confirmation.current?.close();
              void navigator.storage?.persist?.().catch(() => {});
              run();
            }}
          >
            {copy.downloadStart} <ArrowRight size={17} />
          </button>
        </div>
      </dialog>
    </div>
  );
}
