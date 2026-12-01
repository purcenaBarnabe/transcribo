// Link unfurlers never run the app, so the share card is rendered here.
// It mirrors the masthead and transcript workspace at 1200×630.
import { readFile, writeFile } from "node:fs/promises";

import { chromium } from "@playwright/test";

const WIDTH = 1200;
const HEIGHT = 630;

const read = (path) => readFile(path);
const dataUrl = async (path, type) =>
  `data:${type};base64,${(await read(path)).toString("base64")}`;

const [sans, icon] = await Promise.all([
  dataUrl(
    "node_modules/@fontsource-variable/source-sans-3/files/source-sans-3-latin-wght-normal.woff2",
    "font/woff2",
  ),
  dataUrl("public/icon.svg", "image/svg+xml"),
]);

const html = `<!doctype html>
<html>
  <head>
    <style>
      @font-face {
        font-family: "Source Sans 3";
        font-style: normal;
        font-weight: 200 900;
        src: url("${sans}") format("woff2");
      }
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body {
        width: ${WIDTH}px;
        height: ${HEIGHT}px;
        overflow: hidden;
        background: #f2f4f7;
        color: #202a35;
        font-family: "Source Sans 3", Arial, sans-serif;
      }
      .card {
        position: relative;
        display: flex;
        flex-direction: column;
        width: ${WIDTH}px;
        height: ${HEIGHT}px;
      }
      .masthead {
        display: flex;
        align-items: center;
        justify-content: space-between;
        min-height: 96px;
        padding: 0 64px;
        background: #18334d;
        border-bottom: 3px solid #e0b45a;
        color: #fff;
      }
      .wordmark { display: flex; align-items: center; gap: 16px; }
      .wordmark img { width: 52px; height: 52px; }
      .brand {
        font-family: Georgia, "Times New Roman", serif;
        font-style: italic;
        font-weight: 700;
        font-size: 38px;
        letter-spacing: -0.025em;
      }
      .origin {
        font-size: 15px;
        font-weight: 600;
        letter-spacing: 0.14em;
        text-transform: uppercase;
        color: #a8bccf;
      }
      .body {
        display: grid;
        grid-template-columns: 1fr 470px;
        gap: 48px;
        align-items: start;
        padding: 50px 64px 0;
      }
      h1 {
        font-size: 62px;
        line-height: 1.06;
        font-weight: 700;
        letter-spacing: -0.02em;
        color: #18334d;
      }
      .lede {
        margin-top: 22px;
        font-size: 24px;
        line-height: 1.5;
        color: #4e5c6a;
      }
      .points {
        margin-top: 34px;
        display: flex;
        flex-direction: column;
        gap: 15px;
        font-size: 20px;
        color: #215781;
        font-weight: 600;
      }
      .points span::before {
        content: "";
        display: inline-block;
        width: 7px;
        height: 7px;
        margin-right: 11px;
        margin-bottom: 2px;
        border-radius: 50%;
        background: #e0b45a;
      }
      .panel {
        background: #fff;
        border: 1px solid #c3cdd7;
        border-radius: 3px;
        overflow: hidden;
        box-shadow: 0 18px 30px #18334d14;
      }
      .panel-head {
        padding: 15px 22px;
        background: #e7edf4;
        border-bottom: 1px solid #c3cdd7;
        font-size: 16px;
        font-weight: 700;
        color: #215781;
      }
      .turns { padding: 8px 22px 20px; }
      .turn { padding-top: 16px; }
      .turn-meta {
        display: flex;
        align-items: baseline;
        gap: 10px;
        font-family: ui-monospace, "SF Mono", Menlo, monospace;
        font-size: 14px;
        color: #4e5c6a;
      }
      .turn-meta strong {
        font-family: "Source Sans 3", Arial, sans-serif;
        font-size: 15px;
        font-weight: 700;
        color: #18334d;
      }
      .turn p {
        margin-top: 5px;
        font-size: 18px;
        line-height: 1.42;
        color: #202a35;
      }
      .footer {
        position: absolute;
        inset: auto 0 0;
        display: flex;
        align-items: center;
        justify-content: space-between;
        min-height: 52px;
        padding: 0 64px;
        background: #e7edf4;
        border-top: 1px solid #c3cdd7;
        font-size: 16px;
        color: #4e5c6a;
      }
      .footer b { color: #18334d; }
    </style>
  </head>
  <body>
    <div class="card">
      <header class="masthead">
        <div class="wordmark">
          <img src="${icon}" alt="" />
          <span class="brand">Transcribō</span>
        </div>
        <span class="origin">On-device transcription</span>
      </header>
      <div class="body">
        <div>
          <h1>Audio and video<br />transcription</h1>
          <p class="lede">In the browser, with speaker separation.</p>
          <div class="points">
            <span>Review the turns and export them as TXT</span>
            <span>Files never leave your device</span>
          </div>
        </div>
        <div class="panel">
          <div class="panel-head">Transcription example</div>
          <div class="turns">
            <div class="turn">
              <div class="turn-meta"><span>00:00</span><strong>Speaker 1</strong></div>
              <p>Can we start?</p>
            </div>
            <div class="turn">
              <div class="turn-meta"><span>00:04</span><strong>Speaker 2</strong></div>
              <p>Yes, let’s review the recording.</p>
            </div>
            <div class="turn">
              <div class="turn-meta"><span>00:09</span><strong>Speaker 1</strong></div>
              <p>I’ll read it back from the beginning.</p>
            </div>
          </div>
        </div>
      </div>
      <footer class="footer">
        <span>Made by <b>Purcena</b></span>
        <span>transcribo.purcena.com</span>
      </footer>
    </div>
  </body>
</html>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: WIDTH, height: HEIGHT },
    deviceScaleFactor: 1,
  });
  await page.setContent(html, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);

  // Flat UI colors compress far better as PNG than as JPEG.
  const png = await page.screenshot({ type: "png" });
  await writeFile("public/transcribo-preview-v3.png", png);
  console.log(
    `Created ${WIDTH}×${HEIGHT} share card (${Math.round(png.length / 1024)} KB).`,
  );
} finally {
  await browser.close();
}
