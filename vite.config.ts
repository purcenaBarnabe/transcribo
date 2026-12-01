import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import react from "@vitejs/plugin-react";
import { defineConfig, normalizePath } from "vite";
import type { Plugin } from "vite";

const policies = readFileSync(
  new URL("./public/_headers", import.meta.url),
  "utf8",
);
const headers = Object.fromEntries(
  policies
    .split("\n/sw.js")[0]
    .split("\n")
    .filter((line) => line.startsWith("  "))
    .map((line) => {
      const [field, ...value] = line.trim().split(": ");
      return [field, value.join(": ")];
    }),
);

const transformersRequire = createRequire(
  createRequire(import.meta.url).resolve("@huggingface/transformers"),
);

// The optional WebGPU runtime exceeds Pages' 25 MiB limit for a single static file.
function externalizeAsyncify(): Plugin {
  const version = "1.31.0-dev.20260914-8d85527a0";
  const filename = "ort-wasm-simd-threaded.asyncify.wasm";
  const url = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${version}/dist/${filename}`;
  return {
    name: "externalize-large-onnx-runtime",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes(`onnxruntime-web@${version}/`)) return;
      const reference = `new URL("${filename}",import.meta.url).href`;
      if (code.includes(reference)) {
        return code.replaceAll(reference, JSON.stringify(url));
      }
    },
  };
}

function buildServiceWorker(): Plugin {
  return {
    name: "build-service-worker",
    apply: (_config, { command, isSsrBuild }) =>
      command === "build" && !isSsrBuild,
    generateBundle(_options, bundle) {
      const initialFiles = new Set(["/", "/icon.svg?v=3", "/purcena-icon.png"]);
      function addImports(file: string) {
        const path = `/${file}`;
        if (initialFiles.has(path)) return;
        initialFiles.add(path);
        const chunk = bundle[file];
        if (chunk?.type === "chunk") chunk.imports.forEach(addImports);
      }
      for (const [file, chunk] of Object.entries(bundle)) {
        if (
          (chunk.type === "chunk" && chunk.isEntry) ||
          /\.(css|woff2)$/.test(file)
        )
          addImports(file);
      }
      const source = readFileSync(
        new URL("./scripts/service-worker.js", import.meta.url),
        "utf8",
      );
      const version = createHash("sha256")
        .update(source)
        .update(readFileSync(new URL("./index.html", import.meta.url)))
        .update(readFileSync(new URL("./public/icon.svg", import.meta.url)))
        .update(
          readFileSync(new URL("./public/purcena-icon.png", import.meta.url)),
        )
        .update(Object.keys(bundle).sort().join("\n"))
        .digest("hex")
        .slice(0, 12);
      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source: source
          .replace(
            '"__TRANSCRIBO_CACHE__"',
            JSON.stringify(`transcribo-app-${version}`),
          )
          .replace('"__TRANSCRIBO_FILES__"', JSON.stringify([...initialFiles])),
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), buildServiceWorker()],
  resolve: {
    alias: ["mjs", "wasm"].map((extension) => {
      const file = `ort-wasm-simd-threaded.${extension}`;
      return {
        find: new RegExp(
          `^onnxruntime-web/${file.replace(".", "\\.")}(?=\\?|$)`,
        ),
        replacement: normalizePath(
          transformersRequire.resolve(`onnxruntime-web/${file}`),
        ),
      };
    }),
  },
  worker: { format: "es", plugins: () => [externalizeAsyncify()] },
  server: {
    headers: {
      "Cross-Origin-Opener-Policy": "same-origin",
      "Cross-Origin-Embedder-Policy": "require-corp",
    },
  },
  preview: { headers },
  envDir: false,
});
