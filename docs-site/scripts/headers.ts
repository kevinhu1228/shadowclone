import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { headersFile, inlineScriptHashes } from "./content/headers";

const outputDirectory = path.resolve(import.meta.dir, "..", "dist");
const hashes: string[] = [];
let pages = 0;
for await (const page of new Bun.Glob("**/*.html").scan({ cwd: outputDirectory, onlyFiles: true })) {
  pages += 1;
  hashes.push(...inlineScriptHashes(await readFile(path.join(outputDirectory, page), "utf8")));
}
await writeFile(path.join(outputDirectory, "_headers"), headersFile(hashes));
console.log(`docs-site: wrote headers for ${pages} pages and ${new Set(hashes).size} inline scripts`);
