import { expect, test } from "@playwright/test";

test.use({ javaScriptEnabled: false });

test("keeps the masthead in one row at narrow widths", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 390, 430, 444, 560, 768]) {
    await page.setViewportSize({ width, height: 800 });
    const layout = await page.evaluate(() => {
      const title = document.querySelector(".brand-name")!;
      const options = document.querySelector(".locale-options")!;
      const globe = document.querySelector(".locale-globe")!;
      const [titleBox, optionsBox, globeBox] = [title, options, globe].map(
        (element) => element.getBoundingClientRect(),
      );
      return {
        titleFits: title.scrollWidth <= title.clientWidth,
        sameRow:
          Math.abs(
            titleBox.top +
              titleBox.height / 2 -
              (optionsBox.top + optionsBox.height / 2),
          ) < 1,
        correctOrder:
          titleBox.right <= optionsBox.left &&
          optionsBox.right <= globeBox.left &&
          globeBox.width > 0,
        pageWidth: document.documentElement.scrollWidth,
      };
    });
    expect(layout, `Viewport width ${width}px`).toEqual({
      titleFits: true,
      sameRow: true,
      correctOrder: true,
      pageWidth: width,
    });
  }
});

test("publishes the app content, canonical URL, and share card without JavaScript", async ({
  page,
  request,
}) => {
  const canonical = "https://transcribo.purcena.com/";
  await page.goto("/");
  await expect(page).toHaveTitle(
    "Transcribo | Transcrição de áudio e vídeo no navegador",
  );
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
  await expect(
    page.getByRole("heading", { name: "Transcrição de gravações" }),
  ).toBeVisible();
  await page
    .getByText("Posso transcrever sem internet?", { exact: true })
    .click();
  await expect(
    page.getByText("Sim. Depois de baixar", { exact: false }),
  ).toBeVisible();
  await page
    .getByText("Quais arquivos posso transcrever?", { exact: true })
    .click();
  await expect(
    page.getByText(/Cada gravação pode ter até duas horas e 512 MB/),
  ).toBeVisible();
  await page
    .getByText("Posso editar e baixar a transcrição?", { exact: true })
    .click();
  await expect(
    page.getByText(
      /baixar um arquivo TXT com os horários e nomes dos locutores/,
    ),
  ).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    canonical,
  );
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
    "content",
    canonical,
  );
  // Link previews are shared outside Brazil, so the share text stays English.
  await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute(
    "content",
    "en_US",
  );
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    "content",
    "Transcribo | Audio and video transcription",
  );
  await expect(page.locator('meta[property="og:description"]')).toHaveAttribute(
    "content",
    /speaker turns, timestamps, and TXT export/,
  );
  await expect(
    page.locator('meta[property="og:description"]'),
  ).not.toHaveAttribute("content", /Transcreva|locutor|dispositivo/);

  const appSchema = await page
    .locator('script[type="application/ld+json"]')
    .textContent();
  expect(JSON.parse(appSchema!)).toMatchObject({
    "@type": "WebApplication",
    alternateName: "Transcribō",
    isAccessibleForFree: true,
    url: canonical,
  });

  const image = new URL("transcribo-preview-v3.png", canonical);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    image.href,
  );
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
    "content",
    image.href,
  );
  const response = await request.get(image.pathname);
  expect(response.ok()).toBe(true);
  expect(response.headers()["content-type"]).toContain("image/png");
  const png = await response.body();
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);

  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.ok()).toBe(true);
  expect(await sitemap.text()).toContain(`<loc>${canonical}</loc>`);
  const robots = await request.get("/robots.txt");
  expect(robots.ok()).toBe(true);
  expect(await robots.text()).toContain(`Sitemap: ${canonical}sitemap.xml`);
});
