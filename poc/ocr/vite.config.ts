import { defineConfig } from "vite";
import { copyFileSync, mkdirSync, readdirSync } from "node:fs";
import path from "node:path";

function syncStatic() {
  const root = path.resolve(__dirname);
  for (const dir of ["fixtures", "models"]) {
    const src = path.join(root, dir);
    const dest = path.join(root, "public", dir);
    mkdirSync(dest, { recursive: true });
    for (const name of readdirSync(src)) {
      // Skip huge font from public (fixtures only need PNG + manifest)
      if (name.endsWith(".otf") || name.endsWith(".ttf")) continue;
      copyFileSync(path.join(src, name), path.join(dest, name));
    }
  }
}

syncStatic();

export default defineConfig({
  root: ".",
  publicDir: "public",
  server: {
    port: 5174,
    open: false,
  },
  optimizeDeps: {
    exclude: ["tesseract.js"],
  },
});
