# _Transcribo_

Transcribo turns audio and video, including court hearings, into editable transcripts in English and Brazilian Portuguese. It runs in the browser and labels speaker turns without an account.

## Using the app

The interface opens in Brazilian Portuguese by default. Use **English** in the header to switch languages.

1. Choose or drop a recording, then select the spoken language or leave it on automatic detection.
2. Click **Transcribe**. On first use, confirm the model download. The browser keeps the models for later visits.
3. Start reading or editing the draft while speaker detection runs. Once the labels arrive, consecutive passages with the same displayed speaker share a paragraph. Edited draft passages spanning multiple voices stay together for manual attribution. Read, copy, or download the full timestamped text. Open **Review speaker turns** to play from a timestamp or edit the text and speaker labels. Check suggested names and roles against the recording. Use **Check this passage** to compare one turn with a local second model. For a faster speaker pass, choose **Faster speaker detection** in **Options** and review the short replies. Turn on **Check with a second model** in **Options** to see alternate wording.

Automatic detection listens to up to the first 30 seconds and uses the detected language throughout the transcription. Select the spoken language directly if the recording begins with prolonged silence or a different language.

The app accepts recordings up to 512 MB and two hours, subject to device memory and the browser’s codec support. Try a current desktop browser for longer recordings. Speaker labels and overlapping speech are estimates you can review in the editor.

## How transcription works

The browser runs every transcription step on your device.

```mermaid
---
config:
  theme: neutral
  fontFamily: Arial, sans-serif
  themeVariables:
    fontFamily: Arial, sans-serif
    fontSize: 15px
  flowchart:
    nodeSpacing: 22
    rankSpacing: 28
    wrappingWidth: 260
---
flowchart TB
    accTitle: Transcribo transcription and data flow
    accDescr: Public servers supply the app, model files, and browser runtimes. On your device, the browser reads the recording, transcribes it, detects speakers, optionally checks wording, and opens the transcript for review and export.

    subgraph Servers["Public asset servers"]
        direction LR
        Pages["Cloudflare Pages<br/>App and browser runtimes"]
        Hub["Hugging Face<br/>Models and support files"]
        CDN["jsDelivr<br/>ONNX runtime when needed"]
    end

    subgraph Device["Your device"]
        direction TB
        Cache[("Browser storage<br/>App, runtimes, models and language preference")]
        subgraph Session["Open tab · processed in memory"]
            direction LR
            File["Read audio or video<br/>Web Audio API"] --> Worker["Transcription worker<br/>Whisper · timestamped words<br/>Pyannote + ERes2Net · speaker turns<br/>Parakeet · optional wording check"]
            Worker --> Review["Review transcript<br/>Replay and edit speaker turns"]
        end
        Cache -.-> Session
        Session -->|On request| Export["TXT file or clipboard"]
    end

    Servers -. Public downloads .-> Device

    classDef server fill:#f6eddc,stroke:#9b783a,color:#3b2a0f
    classDef local fill:#e5eff8,stroke:#7294b3,color:#18334d
    classDef final fill:#18334d,stroke:#18334d,color:#ffffff
    class Pages,Hub,CDN server
    class Cache,File,Worker local
    class Review,Export final
    style Servers fill:#fffbf2,stroke:#b79b64,color:#3b2a0f
    style Device fill:#f5f8fc,stroke:#7294b3,color:#18334d
    style Session fill:#ffffff,stroke:#8ca8bf,color:#18334d
```

- **In memory.** The recording, decoded audio, and transcript edits stay in the browser session. Reloading or closing the tab discards the session. The original file and any downloaded TXT remain on your device.
- **In browser storage.** The browser can reuse app files, model files, runtimes, and your language preference on later visits.
- **On servers.** Cloudflare Pages hosts the app and its bundled runtimes. Hugging Face hosts the public model files, and jsDelivr supplies a pinned ONNX runtime when required. Those hosts receive requests for public assets.

Automatic mode uses Whisper Small on phones and Whisper Large V3 Turbo on desktop. First setup downloads about 297 MB of model files for **Lightweight** or 807 MB for **High accuracy**. Choose a model in the recording form. The browser remembers your selection. The optional second pass adds about 409 MB. Browser storage is specific to the site and browser profile. After the app and models have been cached, you can use them offline. Clearing site storage also removes the cached models.

| Purpose           | Model                                                                                                                                                                                                                                          |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Transcription     | [Whisper Large V3 Turbo](https://huggingface.co/onnx-community/whisper-large-v3-turbo_timestamped) or [Whisper Small](https://huggingface.co/onnx-community/whisper-small_timestamped), both with word timestamps                              |
| Alternate wording | [Parakeet TDT 0.6B v3](https://huggingface.co/efederici/parakeet-tdt-0.6b-v3-onnx-int4)                                                                                                                                                        |
| Speaker turns     | [Pyannote Segmentation 3.0](https://huggingface.co/csukuangfj/sherpa-onnx-pyannote-segmentation-3-0) and [ERes2Net](https://huggingface.co/onemira/eres2net-base-3dspeaker-onnx) via [Sherpa-ONNX WASM](https://github.com/sumimakito/sherpaw) |

## Development

Use Node 22.12 or later and pnpm 11.1.3.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

```sh
pnpm exec playwright install chromium
pnpm check
```

The checks cover formatting, TypeScript, unit tests, the production build, and Playwright. Browser tests use generated WAV input and a deterministic worker response so they run without downloading neural model weights. To verify the models themselves, run the production preview and transcribe an English and a Portuguese recording with two distinct voices. Enable verification for the Portuguese recording and inspect the alternate wording. For repeatable real-model measurements, run the [Brazilian Portuguese hearing benchmark](benchmarks/pt-br/README.md).

## Cloudflare Pages

The GitHub Actions workflow runs checks on pull requests and pushes to `main`. After checks pass on `main`, it deploys `dist/` to a Cloudflare Pages Direct Upload project named `transcribo`.

Create the Pages project with `main` as its production branch. Configure `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` as GitHub Actions repository secrets, then run **CI and deploy** from `main` or push a new commit. The account-scoped token needs **Cloudflare Pages: Edit**. Before those secrets are configured, CI runs and the deploy step reports that setup is pending.
