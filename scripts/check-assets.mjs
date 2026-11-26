import { readdir, stat } from "node:fs/promises";
import { join } from "node:path";

const limit = 25 * 1024 ** 2;
const files = await readdir("dist", { recursive: true, withFileTypes: true });
for (const file of files) {
  if (!file.isFile()) continue;
  const path = join(file.parentPath, file.name);
  if ((await stat(path)).size > limit) {
    console.error(`${path} exceeds Cloudflare Pages' 25 MiB asset limit.`);
    process.exitCode = 1;
  }
}
