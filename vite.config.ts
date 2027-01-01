import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import webExtension from "vite-plugin-web-extension";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "fs";
import { join } from "path";
import { gzipSync } from "zlib";

const OCR_RUNTIME_FILES = [
  {
    src: join("node_modules", "tesseract.js", "dist", "worker.min.js"),
    dest: "worker.min.js",
  },
  {
    src: join(
      "node_modules",
      "tesseract.js-core",
      "tesseract-core-simd-lstm.js"
    ),
    dest: "tesseract-core-simd-lstm.js",
  },
  {
    src: join(
      "node_modules",
      "tesseract.js-core",
      "tesseract-core-simd-lstm.wasm"
    ),
    dest: "tesseract-core-simd-lstm.wasm",
  },
];

const OCR_LANG_MODELS = ["jpn", "jpn_vert"] as const;

function resolveModelSource(lang: string): { path: string; gzipped: boolean } {
  const candidates = [
    { path: join("assets", "ocr", `${lang}.traineddata.gz`), gzipped: true },
    { path: join("assets", "ocr", `${lang}.traineddata`), gzipped: false },
    {
      path: join("poc", "ocr", "models", `${lang}.traineddata.gz`),
      gzipped: true,
    },
    {
      path: join("poc", "ocr", "models", `${lang}.traineddata`),
      gzipped: false,
    },
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate.path)) {
      return candidate;
    }
  }
  throw new Error(
    `Missing OCR model for "${lang}". Run poc/ocr/download_assets.ps1 or place ${lang}.traineddata(.gz) in assets/ocr/.`
  );
}

function copyOcrAssets(outDir: string) {
  const destDir = join(outDir, "ocr");
  mkdirSync(destDir, { recursive: true });

  for (const file of OCR_RUNTIME_FILES) {
    if (!existsSync(file.src)) {
      throw new Error(`Missing Tesseract runtime asset: ${file.src}`);
    }
    const destPath = join(destDir, file.dest);
    if (!existsSync(destPath)) {
      copyFileSync(file.src, destPath);
    }
  }

  for (const lang of OCR_LANG_MODELS) {
    const destPath = join(destDir, `${lang}.traineddata.gz`);
    if (existsSync(destPath)) continue;

    const source = resolveModelSource(lang);
    if (source.gzipped) {
      copyFileSync(source.path, destPath);
    } else {
      const compressed = gzipSync(readFileSync(source.path), { level: 9 });
      writeFileSync(destPath, compressed);
    }
  }
}

export default defineConfig({
  base: "",
  plugins: [
    webExtension({
      manifest: "manifest.json",
      // The offscreen document is not referenced by any manifest field (it is
      // created at runtime via chrome.offscreen), so register its HTML page as an
      // extra build input. It is built as a module entry (like the popup), so the
      // OCR Web Worker and Tesseract WASM resolve against the extension origin.
      additionalInputs: ["offscreen/offscreen.html"],
      htmlViteConfig: {
        plugins: [react()],
      },
    }),
    {
      name: "copy-icons",
      writeBundle() {
        try {
          const sourceDir = "icons";
          const destDir = join("dist", "icons");
          mkdirSync(destDir, { recursive: true });
          copyFileSync(join(sourceDir, "icon.svg"), join(destDir, "icon.svg"));
          console.log("✅ Icons copied to dist/");
        } catch (err) {
          console.error("❌ Failed to copy icons:", err);
        }
      },
    },
    {
      name: "copy-ocr-assets",
      writeBundle() {
        copyOcrAssets("dist");
        console.log("✅ Local OCR assets prepared in dist/ocr/");
      },
    },
  ],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: true,
  },
  worker: {
    format: "es",
  },
});
