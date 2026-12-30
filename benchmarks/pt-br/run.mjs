import { chromium } from "@playwright/test";
import { resolve, join } from "node:path";
import { writeFile } from "node:fs/promises";

const directory = resolve(process.argv[2]);
const url = process.env.BENCH_URL || "http://127.0.0.1:4173";
const context = await chromium.launchPersistentContext(
  join(directory, "browser-cache"),
  {
    channel: process.env.BENCH_CHANNEL || "chromium",
    headless: true,
    locale: "en-US",
  },
);
try {
  const page = await context.newPage();
  await page.goto(url);
  await page.getByRole("button", { name: "English", exact: true }).click();
  for (const run of ["first", "repeat"]) {
    await page.reload();
    await page
      .locator('input[type="file"]')
      .setInputFiles(join(directory, "hearing.wav"));
    await page.getByLabel("Spoken language").selectOption("pt");
    await page.locator(".options summary").click();
    if (process.env.BENCH_SPEAKERS)
      await page
        .getByLabel("Number of speakers")
        .selectOption(process.env.BENCH_SPEAKERS);
    if (process.env.BENCH_FAST === "1")
      await page
        .getByLabel("Faster speaker detection", { exact: false })
        .check();
    await page.evaluate(() => {
      window.benchTiming = {};
      const observer = new MutationObserver(() => {
        for (const stage of ["draft", "complete"]) {
          if (
            document.querySelector("#transcript-" + stage) &&
            !(stage in window.benchTiming)
          )
            window.benchTiming[stage] = performance.now();
        }
        if ("complete" in window.benchTiming) observer.disconnect();
      });
      observer.observe(document.body, {
        childList: true,
        attributes: true,
        subtree: true,
      });
    });
    let start = await page.evaluate(() => performance.now());
    await page.getByRole("button", { name: "Transcribe", exact: true }).click();
    if (await page.getByRole("dialog").isVisible()) {
      start = await page.evaluate(() => performance.now());
      await page
        .getByRole("button", { name: "Download and transcribe" })
        .click();
    }
    await page.waitForFunction(
      () => document.querySelector("#transcript-complete, [role=alert]"),
      null,
      { timeout: 1200000 },
    );
    if (!(await page.locator("#transcript-complete").count()))
      throw Error(await page.locator("[role=alert]").innerText());
    const timing = await page.evaluate(() => window.benchTiming);
    await page.getByRole("button", { name: "Full text" }).click();
    const seconds = Object.fromEntries(
      Object.entries(timing).map(([phase, at]) => [phase, (at - start) / 1000]),
    );
    await writeFile(
      join(directory, run + ".txt"),
      await page.locator(".transcript-text").inputValue(),
    );
    console.log(
      JSON.stringify({ run, browser: context.browser()?.version(), seconds }),
    );
  }
} finally {
  await context.close();
}
