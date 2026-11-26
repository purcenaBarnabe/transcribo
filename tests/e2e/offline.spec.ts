import { expect, test } from "@playwright/test";

test("opens the installed site offline without downloading models at launch", async ({
  page,
  context,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Transcribe a recording" }),
  ).toBeVisible();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  expect(
    requests.every((url) => url.startsWith("http://127.0.0.1:4173/")),
  ).toBe(true);
  expect(
    requests.some((url) => /\.onnx|\.wasm|transcription\.worker/.test(url)),
  ).toBe(false);

  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Choose a file" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Interface em português" }).click();
  await expect(
    page.getByRole("heading", { name: "Transcreva uma gravação" }),
  ).toBeVisible();
});
