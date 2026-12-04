import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { cutoutTokenCss } from "@shadowclone/design";
import { contentFileFor, linkedAssets } from "./content/links";
import { starlightPage } from "./content/page";
import { sidebarFrom } from "./content/sidebar";

const siteDirectory = path.resolve(import.meta.dir, "..");
const rootDirectory = path.resolve(siteDirectory, "..");
const docsDirectory = path.join(rootDirectory, "docs");
const contentDirectory = path.join(siteDirectory, "src", "content", "docs");
const generatedDirectory = path.join(siteDirectory, "src", "generated");
const imagesDirectory = path.join(siteDirectory, "public", "images");
const publishedPatterns = ["*.md", "guides/*.md", "architecture/*.md"];

async function publishedPages(): Promise<readonly string[]> {
  const pages: string[] = [];
  for (const pattern of publishedPatterns) {
    for await (const docPath of new Bun.Glob(pattern).scan({ cwd: docsDirectory, onlyFiles: true })) pages.push(docPath.split(path.sep).join("/"));
  }
  return pages.sort();
}

async function writePages(pages: readonly string[]): Promise<readonly string[]> {
  const published = new Set(pages);
  const assets = new Set<string>();
  await rm(contentDirectory, { recursive: true, force: true });
  for (const docPath of pages) {
    const source = await readFile(path.join(docsDirectory, docPath), "utf8");
    for (const asset of linkedAssets(source)) assets.add(asset);
    const target = path.join(contentDirectory, contentFileFor(docPath));
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, starlightPage({ source, docPath, published }));
  }
  return [...assets];
}

async function copyAssets(assets: readonly string[]): Promise<void> {
  await rm(imagesDirectory, { recursive: true, force: true });
  await mkdir(imagesDirectory, { recursive: true });
  for (const asset of assets) await copyFile(path.join(docsDirectory, "assets", asset), path.join(imagesDirectory, asset));
  await copyFile(path.join(rootDirectory, "packages", "design", "assets", "favicon.svg"), path.join(siteDirectory, "public", "favicon.svg"));
}

async function writeGenerated(pages: readonly string[]): Promise<void> {
  const index = await readFile(path.join(docsDirectory, "README.md"), "utf8");
  await mkdir(generatedDirectory, { recursive: true });
  await writeFile(path.join(generatedDirectory, "sidebar.ts"), `export const sidebar = ${JSON.stringify(sidebarFrom({ index, published: new Set(pages) }), null, 2)};\n`);
  await writeFile(path.join(generatedDirectory, "tokens.css"), cutoutTokenCss(":root"));
  await copyFile(path.join(rootDirectory, "packages", "design", "assets", "favicon.svg"), path.join(generatedDirectory, "mark.svg"));
}

const pages = await publishedPages();
await copyAssets(await writePages(pages));
await writeGenerated(pages);
console.log(`docs-site: prepared ${pages.length} pages`);
