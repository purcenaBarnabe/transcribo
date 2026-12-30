import { expect, test } from "@playwright/test";

// Chromium supplies a synthetic microphone that beeps once per second.
test.use({
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});

test.beforeEach(async ({ context, page }) => {
  await context.route(/^https?:\/\/(?!127\.0\.0\.1:4173)/, (route) =>
    route.abort(),
  );
  await context.route(/\/assets\/transcription\.worker-.*\.js$/, (route) =>
    route.fulfill({
      contentType: "text/javascript",
      headers: { "Cross-Origin-Embedder-Policy": "require-corp" },
      body: `self.onmessage = ({data}) => {
        const seconds = data.samples.length / 16000;
        const heard = data.samples.some((sample) => Math.abs(sample) > 0.01);
        self.postMessage({type: "result", transcript: {warnings: [], turns: [
          {speaker: 0, start: 0, end: seconds, overlap: false, text: heard ? "Beep." : "Silence."}
        ]}});
      };`,
    }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "English", exact: true }).click();
});

test("records with the microphone, saves the audio, and transcribes it", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Record audio" }).click();
  const finish = page.getByRole("button", { name: "Finish" });
  await expect(finish).toBeFocused();
  await expect(
    page.getByRole("button", { name: "Transcribe", exact: true }),
  ).toBeDisabled();
  await expect(page.getByRole("timer")).toHaveText(/^00:0[2-9]$/);
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Paused");
  await page.getByRole("button", { name: "Resume" }).click();
  await finish.click();

  await expect(page.getByText(/^recording-\d{4}-.*\.webm$/)).toBeVisible();
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: "Record audio" }).click();
  await expect(finish).toHaveCount(0);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Save recording" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^recording-.*\.webm$/);

  await page.getByRole("button", { name: "Transcribe", exact: true }).click();
  await page.getByRole("button", { name: "Download and transcribe" }).click();
  await expect(
    page.getByRole("textbox", { name: "Transcript · 00:00" }),
  ).toHaveValue("Beep.");
  // Browser recordings do not state their length. The player finds it.
  await expect(
    page.getByRole("slider", { name: "Position in the recording" }),
  ).toHaveAttribute("aria-valuetext", /^00:00 of 00:0[2-9]$/);
  await expect(page.locator("video")).toHaveCount(0);
});

test("discards a recording and explains a blocked microphone", async ({
  page,
}) => {
  const record = page.getByRole("button", { name: "Record audio" });
  await record.click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Discard" }).click();
  await expect(page.getByRole("button", { name: "Choose file" })).toBeVisible();

  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException("Denied", "NotAllowedError"));
  });
  await record.click();
  await expect(page.getByRole("alert")).toContainText(
    "The browser blocked the microphone.",
  );
  await expect(record).toBeEnabled();
});
