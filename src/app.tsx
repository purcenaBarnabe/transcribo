import {
  CheckCircle2,
  ChevronDown,
  CodeXml,
  FileAudio2,
  Globe,
  LockKeyhole,
  Paperclip,
  UsersRound,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent, DragEvent } from "react";
import { TranscriptEditor } from "./components/transcript-editor";
import { translations } from "./copy";
import type { Copy, Locale } from "./copy";
import { missingModelBytes } from "./transcription/assets";
import { maxFileBytes } from "./transcription/types";
import type { Language, Progress, WhisperVariant } from "./transcription/types";
import { useScreenWakeLock } from "./transcription/use-screen-wake-lock";
import {
  isMobileDevice,
  useTranscription,
} from "./transcription/use-transcription";

const supportedExtensions =
  /\.(aac|aif[fc]?|flac|m4[av]|mkv|mov|mp[34]|og[ag]|opus|wav|webm)$/i;
type ModelChoice = "auto" | WhisperVariant;

function initialLocale(): Locale {
  try {
    const saved = localStorage.getItem("transcribo-language");
    if (saved === "en" || saved === "pt") return saved;
  } catch {
    // Browser preferences remain available when storage is disabled.
  }
  for (const tag of navigator.languages.length
    ? navigator.languages
    : [navigator.language]) {
    const base = tag.toLowerCase().split("-")[0];
    if (base === "en" || base === "pt") return base;
  }
  return "en";
}

function initialModelChoice(): ModelChoice {
  try {
    const saved = localStorage.getItem("transcribo-model");
    return saved === "large" || saved === "small" ? saved : "auto";
  } catch {
    return "auto";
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
  if (bytes < 1_000_000)
    return new Intl.NumberFormat(locale, {
      style: "unit",
      unit: "kilobyte",
      maximumFractionDigits: 1,
    }).format(bytes / 1000);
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
  const [modelChoice, setModelChoice] = useState<ModelChoice>("auto");
  const [fastSpeakers, setFastSpeakers] = useState(false);
  const [verify, setVerify] = useState(false);
  const [speakerCount, setSpeakerCount] = useState<number>();
  const [modelCache, setModelCache] = useState<{
    model: WhisperVariant;
    bytes: number;
  } | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const confirmation = useRef<HTMLDialogElement>(null);
  const dirtyResult = useRef<number | null>(null);
  const { job, result, activeResult, start, reset } = useTranscription();
  const resultId = result?.id ?? null;
  const [expandedResult, setExpandedResult] = useState<number>();
  const settingsOpen = !result || expandedResult === result.id;
  const copy = translations[locale];
  const busy = job.status === "decoding" || job.status === "running";
  const screenAwake = useScreenWakeLock(busy);
  const missingBytes = modelCache?.bytes ?? null;
  const automaticModelLabel =
    modelChoice === "auto" && modelCache
      ? `${copy.automatic} (${modelCache.model === "large" ? copy.accurateModel : copy.mobileModel})`
      : copy.automatic;

  useEffect(() => {
    setLocale(initialLocale());
    setModelChoice(initialModelChoice());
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

  function changeModelChoice(next: ModelChoice) {
    setModelCache(null);
    setModelChoice(next);
    try {
      localStorage.setItem("transcribo-model", next);
    } catch {
      // The choice remains available for this page if storage is restricted.
    }
  }

  useEffect(() => {
    if (busy) return;
    let version = 0;
    async function refresh() {
      const request = ++version;
      const automatic = modelChoice === "auto";
      let model = automatic
        ? isMobileDevice()
          ? "small"
          : "large"
        : modelChoice;
      let bytes = await missingModelBytes(model, verify);
      // A previously downloaded model can still be used in automatic mode offline.
      if (automatic && !navigator.onLine && bytes > 0) {
        const cached = model === "small" ? "large" : "small";
        if ((await missingModelBytes(cached, verify)) === 0) {
          model = cached;
          bytes = 0;
        }
      }
      if (request === version) setModelCache({ model, bytes });
    }
    void refresh();
    window.addEventListener("online", refresh);
    window.addEventListener("offline", refresh);
    return () => {
      version++;
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", refresh);
    };
  }, [verify, modelChoice, busy]);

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
    if (!file || !modelCache) return;
    setFileError(undefined);
    void start(file, {
      language,
      model: modelCache.model,
      verify,
      fastSpeakers,
      speakerCount,
    });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!file || fileError || busy || missingBytes === null) return;
    if (
      result &&
      dirtyResult.current === result.id &&
      !window.confirm(copy.replaceEdits)
    )
      return;
    if (missingBytes > 0) {
      confirmation.current?.showModal();
    } else {
      run();
    }
  }

  const progress = job.status === "running" ? job.progress : undefined;
  const stepCount = verify ? 4 : 3;
  const step = !progress
    ? 1
    : progress.phase === "verifying" || progress.model === "parakeet"
      ? 4
      : progress.phase === "speakers" || progress.model === "diarization"
        ? 3
        : 2;

  const markEdited = useCallback(() => {
    dirtyResult.current = resultId;
  }, [resultId]);

  return (
    <div className="shell">
      <a className="skip-link" href="#content">
        {copy.skip}
      </a>
      <header className="masthead">
        <div className="frame masthead-content">
          <div className="wordmark">
            <img
              className="brand-mark"
              src="/icon.svg?v=3"
              width={42}
              height={42}
              alt=""
            />
            <span className="brand-name">Transcribō</span>
          </div>
          <div
            className="locale-control"
            role="group"
            aria-label={copy.interfaceLanguage}
          >
            <div className="locale-options">
              <button
                type="button"
                lang="pt-BR"
                aria-label="Português (Brasil)"
                aria-pressed={locale === "pt"}
                onClick={() => changeLocale("pt")}
              >
                <span className="locale-full">Português</span>
                <span className="locale-short" aria-hidden="true">
                  PT-BR
                </span>
              </button>
              <button
                type="button"
                lang="en"
                aria-label="English"
                aria-pressed={locale === "en"}
                onClick={() => changeLocale("en")}
              >
                <span className="locale-full">English</span>
                <span className="locale-short" aria-hidden="true">
                  EN
                </span>
              </button>
            </div>
            <Globe className="locale-globe" size={17} aria-hidden="true" />
          </div>
        </div>
      </header>
      <main className="frame" id="content" tabIndex={-1}>
        <div className="intro">
          <h1>{copy.title}</h1>
          <p>{copy.description}</p>
        </div>
        <div className={result ? "workspace has-transcript" : "workspace"}>
          <div className="workspace-main">
            <section className="recording">
              {busy ? (
                <div className="progress">
                  <div className="loading-wave" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                    <i />
                    <i />
                  </div>
                  <div className="progress-content">
                    <div className="progress-heading" role="status">
                      <strong>
                        {progress ? modelStatus(progress, copy) : copy.decode}
                      </strong>
                      <span>{copy.progressStep(step, stepCount)}</span>
                    </div>
                    {progress?.fraction !== undefined && (
                      <div className="progress-meter">
                        <progress
                          max={1}
                          value={progress.fraction}
                          aria-label={
                            progress.phase === "transcribing"
                              ? copy.transcriptionProgress
                              : copy.downloadProgress
                          }
                        />
                        <span>
                          {progress.fraction === 1
                            ? 100
                            : Math.min(99, Math.round(progress.fraction * 100))}
                          %
                        </span>
                      </div>
                    )}
                    <p className="progress-hint">
                      {screenAwake ? copy.screenAwake : copy.keepScreenAwake}
                    </p>
                  </div>
                  <button
                    className="plain-button"
                    type="button"
                    onClick={() => {
                      setExpandedResult(result?.id);
                      reset();
                    }}
                  >
                    {copy.cancel}
                  </button>
                </div>
              ) : (
                <h2
                  className={
                    result ? "recording-disclosure" : "section-heading"
                  }
                  id="recording-title"
                >
                  {result ? (
                    <button
                      type="button"
                      className="section-heading settings-toggle"
                      aria-expanded={settingsOpen}
                      aria-controls="recording-settings"
                      onClick={() =>
                        setExpandedResult(settingsOpen ? undefined : result.id)
                      }
                    >
                      <FileAudio2 size={20} aria-hidden="true" />
                      {copy.recordingDetails}
                      <ChevronDown
                        className="settings-chevron"
                        size={18}
                        aria-hidden="true"
                      />
                    </button>
                  ) : (
                    <>
                      <FileAudio2 size={20} aria-hidden="true" />
                      {copy.recordingDetails}
                    </>
                  )}
                </h2>
              )}
              <form
                id="recording-settings"
                aria-labelledby="recording-title"
                onSubmit={submit}
                hidden={busy || !settingsOpen}
              >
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
                        {copy[fileError]}{" "}
                        {file && (
                          <button
                            className="plain-button"
                            type="button"
                            onClick={() => setFileError(undefined)}
                          >
                            {copy.keepFile(file.name)}
                          </button>
                        )}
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
                  <div>
                    <label>
                      <span className="field-label">{copy.model}</span>
                      <span className="select-wrap">
                        <select
                          value={modelChoice}
                          disabled={busy}
                          aria-describedby="model-hint"
                          onChange={(event) =>
                            changeModelChoice(event.target.value as ModelChoice)
                          }
                        >
                          <option value="auto">{automaticModelLabel}</option>
                          <option value="small">{copy.mobileModel}</option>
                          <option value="large">{copy.accurateModel}</option>
                        </select>
                        <ChevronDown size={16} aria-hidden="true" />
                      </span>
                    </label>
                    <p id="model-hint" className="field-hint">
                      {copy.modelHint}
                    </p>
                  </div>
                  <details className="options">
                    <summary>{copy.options}</summary>
                    <div className="option-controls">
                      <label className="option-check verification-option">
                        <input
                          type="checkbox"
                          checked={verify}
                          disabled={busy}
                          onChange={(event) => {
                            setModelCache(null);
                            setVerify(event.target.checked);
                          }}
                        />
                        <span>
                          <strong>{copy.verify}</strong>
                          <small className="field-hint">
                            {copy.verifyHint}
                          </small>
                        </span>
                      </label>
                      <label className="option-check">
                        <input
                          type="checkbox"
                          checked={fastSpeakers}
                          disabled={busy}
                          onChange={(event) =>
                            setFastSpeakers(event.target.checked)
                          }
                        />
                        <span>
                          <span className="speaker-option-label">
                            {copy.fastSpeakers}
                          </span>
                          <small className="field-hint">
                            {copy.fastSpeakersHint}
                          </small>
                        </span>
                      </label>
                      <label className="speaker-count">
                        <span className="speaker-option-label">
                          {copy.speakers}
                        </span>
                        <span className="select-wrap speaker-picker">
                          <UsersRound
                            className="speaker-picker-icon"
                            size={16}
                            aria-hidden="true"
                          />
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
                            <option value="">{copy.automatic}</option>
                            {Array.from(
                              { length: 12 },
                              (_, index) => index + 1,
                            ).map((count) => (
                              <option key={count} value={count}>
                                {copy.speakerCount(count)}
                              </option>
                            ))}
                          </select>
                          <ChevronDown size={16} aria-hidden="true" />
                        </span>
                      </label>
                    </div>
                  </details>
                </div>
                <div className="recording-actions">
                  {missingBytes === 0 && (
                    <span className="models-ready">
                      <CheckCircle2 size={16} aria-hidden="true" />
                      {copy.ready}
                    </span>
                  )}
                  <button
                    className="primary-button"
                    type="submit"
                    disabled={!file || !!fileError || missingBytes === null}
                  >
                    {copy.transcribe}
                  </button>
                </div>
              </form>
              {job.status === "error" && (
                <p className="notice error" role="alert">
                  {copy[job.error]}
                </p>
              )}
            </section>
            {result && (
              <div inert={busy && !activeResult}>
                <TranscriptEditor
                  key={result.id}
                  onEdit={markEdited}
                  file={result.file}
                  draft={result.draft}
                  pending={result.draft && busy && activeResult}
                  source={result.transcript}
                  copy={copy}
                />
              </div>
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
          <a
            className="creator-link"
            href="https://purcena.com"
            target="_blank"
            rel="noreferrer"
          >
            {copy.creator}
            <img src="/purcena-icon.png" width={24} height={24} alt="" />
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
