import {
  CheckCircle2,
  ChevronDown,
  CodeXml,
  FileAudio2,
  FileText,
  Globe,
  LockKeyhole,
  Paperclip,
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
  try {
    const saved = localStorage.getItem("transcribo-language");
    return saved === "en" ? "en" : "pt";
  } catch {
    return "pt";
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
  const [locale, setLocale] = useState<Locale>("pt");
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
    setLocale(initialLocale());
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale === "pt" ? "pt-BR" : "en";
  }, [locale]);

  function changeLocale(next: Locale) {
    setLocale(next);
    try {
      localStorage.setItem("transcribo-language", next);
    } catch {
      // Locale remains available for this page if browser storage is restricted.
    }
  }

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
      <a className="skip-link" href="#content">
        {copy.skip}
      </a>
      <header className="masthead">
        <div className="frame masthead-content">
          <div className="wordmark">
            <span className="brand-mark">
              <FileText size={25} aria-hidden="true" />
            </span>
            <span className="brand-name">Transcribō</span>
          </div>
          <div
            className="locale-control"
            role="group"
            aria-label={copy.interfaceLanguage}
          >
            <Globe size={17} aria-hidden="true" />
            <div className="locale-options">
              <button
                type="button"
                lang="pt-BR"
                aria-label="Português (Brasil)"
                aria-pressed={locale === "pt"}
                onClick={() => changeLocale("pt")}
              >
                Português
              </button>
              <button
                type="button"
                lang="en"
                aria-pressed={locale === "en"}
                onClick={() => changeLocale("en")}
              >
                English
              </button>
            </div>
          </div>
        </div>
      </header>
      <main className="frame" id="content" tabIndex={-1}>
        <div className="intro">
          <h1>{copy.title}</h1>
          <p>{copy.description}</p>
        </div>
        <div className="workspace">
          <div className="workspace-main">
            <form
              className="recording"
              onSubmit={submit}
              aria-labelledby="recording-title"
            >
              <h2 className="section-heading" id="recording-title">
                <FileAudio2 size={20} aria-hidden="true" />
                {copy.recordingDetails}
              </h2>
              <div className="recording-fields">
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
                  className="file-field"
                  role="group"
                  aria-labelledby="file-label"
                  aria-describedby="file-formats"
                >
                  <span id="file-label" className="field-label">
                    {copy.file}
                  </span>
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
                        <FileAudio2
                          className="file-icon"
                          size={23}
                          aria-hidden="true"
                        />
                        <div className="file-details">
                          <strong title={file.name}>{file.name}</strong>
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
                        <button
                          className="plain-button"
                          type="button"
                          onClick={() => picker.current?.click()}
                        >
                          <Paperclip size={17} aria-hidden="true" />
                          {copy.choose}
                        </button>
                        <span className="file-hint">{copy.drop}</span>
                      </>
                    )}
                  </div>
                  <p className="field-hint" id="file-formats">
                    {copy.supported}
                  </p>
                  {fileError && (
                    <p className="notice error" role="alert">
                      {copy[fileError]}
                    </p>
                  )}
                </div>
                <label className="language-control">
                  <span className="field-label">{copy.language}</span>
                  <span className="select-wrap">
                    <select
                      value={language}
                      disabled={busy}
                      onChange={(event) =>
                        setLanguage(event.target.value as Language)
                      }
                    >
                      <option value="auto">{copy.auto}</option>
                      <option value="pt">{copy.portuguese}</option>
                      <option value="en">{copy.english}</option>
                    </select>
                    <ChevronDown size={16} aria-hidden="true" />
                  </span>
                </label>
                <details className="options">
                  <summary>{copy.options}</summary>
                  <div className="option-controls">
                    <label className="speaker-count">
                      <span className="field-label">{copy.speakers}</span>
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
                        {Array.from(
                          { length: 12 },
                          (_, index) => index + 1,
                        ).map((count) => (
                          <option key={count} value={count}>
                            {count}
                          </option>
                        ))}
                      </select>
                    </label>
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
                        <small className="field-hint">{copy.verifyHint}</small>
                      </span>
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
              </div>
              <div className="recording-actions">
                {missingBytes === 0 && (
                  <span className="models-ready">
                    <CheckCircle2 size={16} aria-hidden="true" />
                    {copy.ready}
                  </span>
                )}
                {busy ? (
                  <button
                    className="plain-button"
                    type="button"
                    onClick={reset}
                  >
                    {copy.cancel}
                  </button>
                ) : (
                  <button
                    className="primary-button"
                    type="submit"
                    disabled={!file || missingBytes === null}
                  >
                    {copy.transcribe}
                  </button>
                )}
              </div>
            </form>
            {file && job.status === "done" && (
              <TranscriptEditor
                file={file}
                source={job.transcript}
                copy={copy}
              />
            )}
          </div>
          <aside className="guidance" aria-labelledby="guidance-title">
            <h2 id="guidance-title">{copy.guide}</h2>
            <ol>
              {copy.guideSteps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <div className="privacy-note">
              <LockKeyhole size={19} aria-hidden="true" />
              <div>
                <h3>{copy.privacy}</h3>
                <p>{copy.private}</p>
              </div>
            </div>
            <div className="common-questions">
              <h3>{copy.faq}</h3>
              {copy.questions.map(({ question, answer }) => (
                <details key={question}>
                  <summary>{question}</summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </aside>
        </div>
      </main>
      <footer className="site-footer">
        <div className="frame footer-content">
          <a href="https://purcena.com" target="_blank" rel="noreferrer">
            {copy.creator} <span aria-hidden="true">🛰</span>
          </a>
          <a
            className="source-link"
            href="https://github.com/purcenaBarnabe/transcribo"
            target="_blank"
            rel="noreferrer"
          >
            <CodeXml size={18} aria-hidden="true" /> {copy.source}
          </a>
        </div>
      </footer>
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
            {copy.downloadStart}
          </button>
        </div>
      </dialog>
    </div>
  );
}
