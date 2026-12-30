import { devices, expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

function recording(channels = 1) {
  const frames = 16_000 * 3;
  const data = Buffer.alloc(44 + frames * channels * 2);
  data.write("RIFF", 0);
  data.writeUInt32LE(data.length - 8, 4);
  data.write("WAVEfmt ", 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(channels, 22);
  data.writeUInt32LE(16_000, 24);
  data.writeUInt32LE(32_000 * channels, 28);
  data.writeUInt16LE(2 * channels, 32);
  data.writeUInt16LE(16, 34);
  data.write("data", 36);
  data.writeUInt32LE(frames * channels * 2, 40);
  if (channels === 2) {
    for (let index = 44; index < data.length; index += 4) {
      data.writeInt16LE(8192, index);
      data.writeInt16LE(24576, index + 2);
    }
  }
  return { name: "example.wav", mimeType: "audio/wav", buffer: data };
}

async function chooseRecording(page: Page) {
  await page.locator("input[type=file]").setInputFiles(recording());
}

const workerScript = /\/assets\/transcription\.worker-.*\.js$/;

test.beforeEach(async ({ context }) => {
  await context.route(/^https?:\/\/(?!127\.0\.0\.1:4173)/, (route) =>
    route.abort(),
  );
  await context.route(workerScript, (route) =>
    route.fulfill({
      contentType: "text/javascript",
      headers: { "Cross-Origin-Embedder-Policy": "require-corp" },
      body: `
        self.onmessage = ({data}) => {
          if (!data.samples.length) return self.postMessage({type: "error", message: "Empty audio"});
          self.postMessage({ type: "progress", progress: { phase: "transcribing", fraction: 0.25 } });
          if (data.language === "auto") return;
          const portuguese = data.language === "pt";
          self.postMessage({
            type: "result",
            transcript: {
              warnings: [],
              turns: [{
                speaker: 0, start: 0, end: 1.5, overlap: false,
                text: portuguese ? "A audiência começou." : "The hearing began. My name is Alex Morgan.",
                alternative: data.verify ? (portuguese ? "A audiência foi aberta." : "The hearing opened.") : undefined
              }, {
                speaker: 1, start: 1.5, end: 2.4, overlap: true,
                text: portuguese ? "Sim." : "Yes."
              }]
            }
          });
        };
      `,
    }),
  );
});

test("transcribes, reviews wording, renames a speaker, and downloads a local transcript", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Recording transcription" }),
  ).toBeVisible();
  await chooseRecording(page);
  await page.getByLabel("Spoken language").selectOption("en");
  await page.getByText("Options", { exact: true }).click();
  await page
    .getByRole("checkbox", { name: /Check with a second model/ })
    .check();
  await page.getByRole("button", { name: "Transcribe", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Download and transcribe" }).click();
  const bySpeaker = page.getByRole("button", { name: "By speaker" });
  await expect(bySpeaker).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("button", { name: "Play from 00:00" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Full text" }).click();
  const fullText = page.locator(".transcript-text");
  await expect(fullText).toHaveValue(/\[00:00\] Alex Morgan/);
  await expect(fullText).toHaveValue(/The hearing began/);
  await fullText.fill(
    (await fullText.inputValue()).replace(
      "The hearing began.",
      "Court opened.",
    ),
  );

  await expect(page.getByRole("button", { name: "Full text" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    page.getByRole("button", { name: "Play from 00:00" }),
  ).toHaveCount(0);
  await bySpeaker.click();
  await expect(
    page.getByRole("textbox", { name: "Transcript · 00:00" }),
  ).toHaveValue(/^Court opened/);
  await expect(page.getByText("Overlapping speech")).toBeVisible();
  const suggestion = page.getByRole("group", { name: "Second model" });
  await expect(suggestion.locator("del").first()).toHaveText("Court");
  await expect(suggestion.locator("ins")).toHaveText("The hearing");
  await suggestion.getByRole("button", { name: "Accept" }).press("Enter");
  await expect(suggestion).toHaveCount(0);
  await expect(
    page.getByRole("textbox", { name: "Transcript · 00:00" }),
  ).toBeFocused();
  await expect(
    page.getByRole("textbox", { name: "Transcript · 00:00" }),
  ).toHaveValue("The hearing opened.");

  await expect(page.getByLabel("Speaker 1", { exact: true })).toHaveValue(
    "Alex Morgan",
  );
  await page.getByLabel("Speaker 1", { exact: true }).fill("Court clerk");
  await expect(
    page.getByRole("button", { name: "Speaker · 00:00: Court clerk" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Full text" }).click();
  await expect(fullText).toHaveValue(/\[00:00\] Court clerk/);
  await expect(fullText).toHaveValue(/The hearing opened/);
  const finalText = (await fullText.inputValue()).replace(
    "The hearing opened.",
    "Hearing concluded.",
  );
  await fullText.fill(finalText);
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(finalText);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download text" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("example.txt");
  const output = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of output) chunks.push(chunk);
  expect(Buffer.concat(chunks).toString()).toBe(finalText);
});

test("keeps corrections through rejected files and failed replacements", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await chooseRecording(page);
  await page.getByLabel("Spoken language").selectOption("en");
  const submit = page.getByRole("button", { name: "Transcribe", exact: true });
  await submit.click();
  await page.getByRole("button", { name: "Download and transcribe" }).click();
  const editor = page.getByRole("textbox", { name: "Transcript · 00:00" });
  await editor.fill("Corrected wording");
  const speaker = page.getByRole("button", { name: /^Speaker · 00:00/ });
  await speaker.click();
  await page
    .getByRole("dialog", { name: "Speaker · 00:00" })
    .getByRole("button", { name: "Speaker 2" })
    .click();
  await expect(speaker).toHaveText("Speaker 2");
  await page.getByRole("button", { name: "Recording details" }).click();
  const picker = page.locator("input[type=file]");
  await picker.setInputFiles({
    name: "invalid.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("invalid"),
  });
  await expect(submit).toBeDisabled();
  await page.getByRole("button", { name: "Keep example.wav" }).click();
  await expect(submit).toBeEnabled();
  await picker.setInputFiles({
    name: "broken.wav",
    mimeType: "audio/wav",
    buffer: Buffer.from("invalid"),
  });
  page.once("dialog", (dialog) => dialog.dismiss());
  await submit.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  page.once("dialog", (dialog) => dialog.accept());
  await submit.click();
  await page.getByRole("button", { name: "Download and transcribe" }).click();
  await expect(page.getByRole("alert")).toContainText("couldn’t be read");
  await expect(editor).toHaveValue("Corrected wording");
  await expect(speaker).toHaveText("Speaker 2");
});

test.describe("English system locale", () => {
  test.use({ locale: "en-GB" });
  test("opens in English on first visit", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(
      page.getByRole("heading", { name: "Recording transcription" }),
    ).toBeVisible();
  });
});

test("uses a Portuguese system locale and remembers an explicit English preference", async ({
  page,
}) => {
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Transcrição de gravações" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Feito Por Purcena" }),
  ).toHaveAttribute("href", "https://purcena.com");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
  await chooseRecording(page);
  await page.getByLabel("Idioma da fala").selectOption("pt");
  await page.getByRole("button", { name: "Transcrever", exact: true }).click();
  await page.getByRole("button", { name: "Baixar e transcrever" }).click();
  await page.getByRole("button", { name: "Texto integral" }).click();
  await expect(page.locator(".transcript-text")).toHaveValue(
    /A audiência começou/,
  );
  await expect(page.locator(".transcript-text")).toHaveValue(/Locutor 1/);
  await page
    .getByRole("banner")
    .getByRole("button", { name: "English", exact: true })
    .click();
  await expect(page.locator(".transcript-text")).toHaveValue(
    /A audiência começou/,
  );
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(
    page.getByRole("heading", { name: "Recording transcription" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Made by Purcena" }),
  ).toHaveAttribute("href", "https://purcena.com");
  expect(errors).toEqual([]);
});

test("shows progress, reacquires the screen wake lock, and releases it on cancel", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "wakeLock", {
      value: {
        async request(type: string) {
          const sentinel = new EventTarget();
          const log = (event: string) => {
            const { dataset } = document.documentElement;
            dataset.wakeLockEvents = (dataset.wakeLockEvents ?? "") + event;
          };
          log(`request:${type} `);
          const lock = Object.assign(sentinel, {
            released: false,
            async release() {
              if (lock.released) return;
              lock.released = true;
              log("release ");
              sentinel.dispatchEvent(new Event("release"));
            },
          });
          document.addEventListener(
            "test-release-wake-lock",
            () => void lock.release(),
            { once: true },
          );
          return lock;
        },
      },
    });
  });
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles({
    name: "example.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("example"),
  });
  await expect(page.getByRole("alert")).toHaveText(
    "Escolha um arquivo de áudio ou vídeo.",
  );
  await chooseRecording(page);
  await page.getByRole("button", { name: "Transcrever", exact: true }).click();
  await page.getByRole("button", { name: "Baixar e transcrever" }).click();
  await expect(page.getByLabel("Idioma da fala")).toBeHidden();
  await expect(page.locator(".loading-wave")).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Transcrevendo");
  await expect(
    page.getByRole("progressbar", {
      name: "Progresso do reconhecimento de fala",
    }),
  ).toHaveAttribute("value", "0.25");
  await expect(page.getByText("25%", { exact: true })).toBeVisible();
  await expect(
    page.getByText("A tela ficará ligada enquanto esta aba estiver visível."),
  ).toBeVisible();
  await page.evaluate(() => {
    document.dispatchEvent(new Event("test-release-wake-lock"));
  });
  await expect(
    page.getByText("Mantenha a tela ligada e esta aba visível."),
  ).toBeVisible();
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange")),
  );
  await expect(
    page.getByText("A tela ficará ligada enquanto esta aba estiver visível."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute(
    "data-wake-lock-events",
    "request:screen release request:screen release ",
  );
  await expect(
    page.getByRole("button", { name: "Transcrever", exact: true }),
  ).toBeEnabled();
  await expect(
    page.getByRole("heading", { name: "Transcrição", exact: true }),
  ).toHaveCount(0);
});

test.describe("mobile transcription", () => {
  const { viewport, userAgent, isMobile, hasTouch } = devices["Pixel 7"];
  test.use({ viewport, userAgent, isMobile, hasTouch });

  test("shows the automatic model and remembers the explicit quality choice", async ({
    page,
  }) => {
    await page.goto("/");
    const model = page.getByRole("combobox", { name: "Modelo de transcrição" });
    await expect(model.locator("option:checked")).toHaveText(
      "Automático (Leve)",
    );
    await model.selectOption("large");
    await page.reload();
    await expect(model).toHaveValue("large");
    await expect(model.locator("option:checked")).toHaveText("Alta precisão");
  });

  test("mixes stereo audio, budgets inference, and announces completion", async ({
    page,
    context,
  }) => {
    await context.unroute(workerScript);
    await context.route(/\/assets\/recognition\.worker-.*\.js$/, (route) =>
      route.fulfill({
        contentType: "text/javascript",
        headers: { "Cross-Origin-Embedder-Policy": "require-corp" },
        body: `
          self.onmessage = ({data}) => {
            const { samples, inference, model } = data;
            if (model !== "small" || inference.threads !== 1 || inference.allowWebGPU ||
                samples.length !== 48000 || Math.abs(samples[16000] - 0.5) > 0.0001) {
              self.postMessage({ type: "error", message: "Unexpected audio or inference budget." });
              return;
            }
            self.postMessage({ type: "progress", progress: { phase: "transcribing" } });
            setTimeout(() => self.postMessage({
              type: "recognized", samples,
              words: [{ start: 0, end: 1, text: "Gravação de teste." }]
            }, [samples.buffer]), 500);
          };
        `,
      }),
    );
    await context.route(/\/assets\/speakers-.*\.js$/, (route) =>
      route.fulfill({
        contentType: "text/javascript",
        body: `
          export async function detectSpeakers({samples}) {
            if (samples.length !== 48000 || Math.abs(samples[16000] - 0.5) > 0.0001) {
              throw new Error("Audio transfer failed.");
            }
            return [{ start: 0, end: 1, speaker: 0 }];
          }
        `,
      }),
    );

    await page.goto("/");
    await page.locator("input[type=file]").setInputFiles(recording(2));
    await page
      .getByRole("button", { name: "Transcrever", exact: true })
      .click();
    await page.getByRole("button", { name: "Baixar e transcrever" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Transcrevendo" }),
    ).toContainText("Etapa 2 de 3");
    await expect(page.getByRole("status")).toHaveText("Transcrição concluída");
    await page.getByRole("button", { name: "Texto integral" }).click();
    await expect(page.locator(".transcript-text")).toHaveValue(
      /\[00:00\] Locutor 1\nGravação de teste\./,
    );
  });
});

test("checks only the selected clip and waits for the reviewer to apply the suggestion", async ({
  page,
  context,
}) => {
  await context.route(/\/assets\/passage\.worker-.*\.js$/, (route) =>
    route.fulfill({
      headers: { "Cross-Origin-Embedder-Policy": "require-corp" },
      contentType: "text/javascript",
      body: `
      self.onmessage = ({data}) => {
        // The first 1.5 s turn has 0.5 s of right-hand context.
        self.postMessage(data.samples.length === 32000 && data.turn.end === 1.5
          ? { matched: true, alternative: "The corrected wording." } : {error: true});
      };
    `,
    }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await chooseRecording(page);
  await page.getByLabel("Spoken language").selectOption("en");
  await page.getByRole("button", { name: "Transcribe", exact: true }).click();
  await page.getByRole("button", { name: "Download and transcribe" }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page
    .getByRole("button", { name: "Check this passage" })
    .first()
    .click();
  const editor = page.getByRole("textbox", { name: "Transcript · 00:00" });
  await expect(editor).toHaveValue(/The hearing began/);
  await page.getByRole("button", { name: "Accept" }).click();
  await expect(editor).toHaveValue("The corrected wording.");
});

test("retains an edited draft when the speaker labels arrive", async ({
  page,
  context,
}) => {
  await context.route(workerScript, (route) =>
    route.fulfill({
      contentType: "text/javascript",
      headers: { "Cross-Origin-Embedder-Policy": "require-corp" },
      body: `self.onmessage = () => {
      const turn = {speaker:null, text:"Primeira versão.", start:0, end:1, overlap:false};
      const channel = new BroadcastChannel("finish-labels");
      channel.onmessage = () => self.postMessage({type:"result",transcript:{turns:[{...turn,speaker:1,draftIndex:0}],warnings:[]}});
      self.postMessage({type:"draft",transcript:{turns:[turn],warnings:[]}});
      self.postMessage({type:"progress",progress:{phase:"speakers"}});
    };`,
    }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await chooseRecording(page);
  await page.getByRole("button", { name: "Transcribe", exact: true }).click();
  await page.getByRole("button", { name: "Download and transcribe" }).click();
  await expect(
    page.locator("#transcript-draft .speaker-spinner"),
  ).toBeVisible();
  const settings = page.getByRole("button", { name: "Recording details" });
  await expect(settings).toBeHidden();
  await expect(page.getByLabel("Spoken language")).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Cancel", exact: true }),
  ).toBeVisible();
  const field = page.getByRole("textbox", { name: "Transcript · 00:00" });
  await field.fill("Minha correção.");
  await page.evaluate(() => {
    const c = new BroadcastChannel("finish-labels");
    c.postMessage("finish");
    c.close();
  });
  await expect(page.locator("#transcript-complete")).toBeVisible();
  await expect(field).toBeFocused();
  await expect(settings).toHaveAttribute("aria-expanded", "false");
  await settings.click();
  await expect(page.getByLabel("Spoken language")).toBeVisible();
  await expect(page.locator(".speaker-spinner")).toHaveCount(0);
  await expect(field).toHaveValue("Minha correção.");
  await expect(
    page.getByRole("button", { name: "Speaker · 00:00: Speaker 2" }),
  ).toBeVisible();
});

test("reviews turns with the keyboard and names speakers in place", async ({
  page,
  context,
}) => {
  await context.route(workerScript, (route) =>
    route.fulfill({
      contentType: "text/javascript",
      headers: { "Cross-Origin-Embedder-Policy": "require-corp" },
      body: `self.onmessage = () => {
        const turn = (speaker, start, text) => ({speaker, start, end: start + 0.4, text, overlap: false});
        self.postMessage({type: "result", transcript: {warnings: [], turns: [
          turn(0, 0, "Can you hear me?"), turn(0, 0.5, "Please answer."),
          turn(1, 1, "Yes."), turn(0, 2, "Thank you.")
        ]}});
      };`,
    }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await chooseRecording(page);
  await page.getByRole("button", { name: "Transcribe", exact: true }).click();
  await page.getByRole("button", { name: "Download and transcribe" }).click();

  // The arrow keys and Escape work without leaving the text.
  const fields = page.getByRole("textbox", { name: /^Transcript · / });
  await fields.first().click();
  await page.keyboard.press("Control+End");
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowDown");
  await expect(fields.nth(1)).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(fields.first()).toBeFocused();
  await page.keyboard.press("Escape");
  const pause = page.getByRole("button", { name: "Pause", exact: true });
  await expect(pause).toBeVisible();
  await expect(fields.first()).toBeFocused();
  await pause.click();
  await expect(
    page.getByRole("button", { name: "Play", exact: true }),
  ).toBeVisible();

  // Seeking marks the turn at that time.
  const position = page.getByRole("slider", {
    name: "Position in the recording",
  });
  await position.focus();
  await page.keyboard.press("End");
  await expect(position).toHaveAttribute("aria-valuetext", "00:03 of 00:03");
  await expect(page.locator(".turn").last()).toHaveAttribute(
    "data-playback",
    "current",
  );

  // Naming applies to every turn. Choosing someone else changes only one.
  const speakers = page.getByRole("button", { name: /^Speaker · / });
  await speakers.first().click();
  await page.getByLabel("Name in every turn").fill("Clerk");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(speakers).toHaveText(["Clerk", "Clerk", "Speaker 2", "Clerk"]);
  await speakers.last().click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add speaker" })
    .click();
  await page.keyboard.type("Counsel");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(speakers).toHaveText(["Clerk", "Clerk", "Speaker 2", "Counsel"]);
  await page.getByRole("button", { name: "Full text" }).click();
  await expect(page.locator(".transcript-text")).toHaveValue(
    "[00:00] Clerk\nCan you hear me? Please answer.\n\n[00:01] Speaker 2\nYes.\n\n[00:02] Counsel\nThank you.",
  );
});
