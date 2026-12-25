// Static build: copy the site into dist/ and report its real weight.
import { cpSync, mkdirSync, rmSync, statSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const files = ["index.html", "style.css", "app.js", "favicon.svg", "og.png"];

rmSync(join(root, "dist"), { recursive: true, force: true });
mkdirSync(join(root, "dist"), { recursive: true });

let total = 0;
for (const f of files) {
  const src = join(root, f);
  try {
    cpSync(src, join(root, "dist", f));
    const n = statSync(src).size;
    total += n;
    console.log(`${f.padEnd(14)} ${String(n).padStart(8)} B`);
  } catch {
    console.log(`${f.padEnd(14)} (missing, skipped)`);
  }
}
try {
  cpSync(join(root, "voice"), join(root, "dist", "voice"), { recursive: true });
  for (const f of readdirSync(join(root, "voice"))) {
    total += statSync(join(root, "voice", f)).size;
  }
} catch {
  console.log("voice/         (missing, skipped)");
}
console.log(`dist total     ${String(total).padStart(8)} B`);
