import { expect, test } from "@playwright/test";

test("opens the installed site offline without downloading models at launch", async ({
  page,
  context,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Transcrição de gravações" }),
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
    page.getByRole("button", { name: "Escolher arquivo" }),
  ).toBeVisible();
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute(
    "href",
    "/icon.svg?v=3",
  );
  const brand = page.locator(".brand-mark");
  await expect(brand).toHaveAttribute("src", "/icon.svg?v=3");
  await expect
    .poll(() => brand.evaluate((icon: HTMLImageElement) => icon.naturalWidth))
    .toBeGreaterThan(0);
  await expect(page.locator(".creator-link img")).toHaveJSProperty(
    "naturalWidth",
    96,
  );
  await page.getByRole("button", { name: "English", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Recording transcription" }),
  ).toBeVisible();
});
