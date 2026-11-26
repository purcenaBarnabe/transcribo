import { expect, test } from "@playwright/test";

test.use({ javaScriptEnabled: false });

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
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    canonical,
  );
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
    "content",
    canonical,
  );

  const appSchema = await page
    .locator('script[type="application/ld+json"]')
    .textContent();
  expect(JSON.parse(appSchema!)).toMatchObject({
    "@type": "WebApplication",
    url: canonical,
  });

  const image = new URL("transcribo-preview.png", canonical);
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
