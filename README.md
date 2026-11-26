# Transcribo

Transcribo turns audio and video, including court hearings, into editable transcripts in English and Brazilian Portuguese. It runs in the browser and labels speaker turns without an account.

## Using the app

1. Choose or drop a recording, then select the spoken language or leave it on automatic detection.
2. Click **Transcribe**. On first use, confirm the model download. The browser keeps the models for later visits.
3. Play from a timestamp, correct the wording or speaker labels, and copy or export the transcript as a text file. Turn on **Check with a second model** in **Options** to see alternate wording.

The app accepts recordings up to 512 MB and two hours, subject to device memory and the browser’s codec support. Try a current desktop browser for longer recordings. Speaker labels and overlapping speech are estimates you can review in the editor.

## Privacy and models

The browser decodes the recording, runs inference, and prepares the export locally. The site downloads public model assets from Hugging Face and may fetch a pinned ONNX runtime binary from jsDelivr. Recordings and transcripts are processed in memory. Exports are saved when you choose to download them.

First setup downloads about 805 MB of model weights. The optional second pass adds about 409 MB. Browser storage is specific to the site and browser profile. After the app and models have been cached, you can use them offline. Clearing site storage also removes the cached models.

| Purpose           | Model                                                                                                                                                                                                                                          |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Transcription     | [Whisper Large V3 Turbo with word timestamps](https://huggingface.co/onnx-community/whisper-large-v3-turbo_timestamped)                                                                                                                        |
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

The checks cover formatting, TypeScript, unit tests, the production build, and Playwright. Browser tests use generated WAV input and a deterministic worker response so they run without downloading neural model weights. To verify the models themselves, run the production preview and transcribe an English and a Portuguese recording with two distinct voices. Enable verification for the Portuguese recording and inspect the alternate wording. Use synthetic or public recordings for shared test fixtures.

## Cloudflare Pages

The GitHub Actions workflow runs checks on pull requests and pushes to `main`. After checks pass on `main`, it deploys `dist/` to a Cloudflare Pages Direct Upload project named `transcribo`.

Create the Pages project with `main` as its production branch. Configure `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` as GitHub Actions repository secrets, then run **CI and deploy** from `main` or push a new commit. The account-scoped token needs **Cloudflare Pages: Edit**. Before those secrets are configured, CI runs and the deploy step reports that setup is pending.
