import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "vite";

const cache = fileURLToPath(
  new URL("../node_modules/.cache/", import.meta.url),
);
await mkdir(cache, { recursive: true });
const directory = await mkdtemp(join(cache, "transcribo-prerender-"));
try {
  await build({
    build: {
      ssr: "src/prerender.tsx",
      outDir: directory,
      copyPublicDir: false,
      rolldownOptions: { output: { entryFileNames: "[name].mjs" } },
    },
  });

  const { renderPage } = await import(
    pathToFileURL(join(directory, "prerender.mjs")).href
  );
  const markup = renderPage();
  await build({
    plugins: [
      {
        name: "prerender-transcribo",
        transformIndexHtml(html) {
          return html.replace("<!--app-html-->", () => markup);
        },
      },
    ],
  });
} finally {
  await rm(directory, { recursive: true, force: true });
}
