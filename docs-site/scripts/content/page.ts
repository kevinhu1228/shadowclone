import { repositoryUrl, rewriteLinks } from "./links";

const fence = /^```/;

function escapeHtml(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("\n", "&#10;");
}

function plainText(markdown: string): string {
  return markdown
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[`*_]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function diagramBlock(code: string): string {
  const text = escapeHtml(code);
  return `<figure class="diagram" data-diagram="${text}"><pre>${text}</pre></figure>`;
}

function firstParagraph(lines: readonly string[]): string {
  const start = lines.findIndex((line) => line.trim() !== "");
  if (start === -1) return "";
  const end = lines.findIndex((line, index) => index > start && line.trim() === "");
  return plainText(lines.slice(start, end === -1 ? undefined : end).join(" "));
}

function convertBody(options: { readonly lines: readonly string[]; readonly from: string; readonly published: ReadonlySet<string> }): string {
  const output: string[] = [];
  let code: string[] | null = null;
  let mermaid = false;
  for (const line of options.lines) {
    if (code === null && fence.test(line)) {
      code = [];
      mermaid = line.trim() === "```mermaid";
      if (!mermaid) output.push(line);
      continue;
    }
    if (code !== null && fence.test(line)) {
      output.push(mermaid ? diagramBlock(code.join("\n")) : line);
      code = null;
      continue;
    }
    if (code !== null) {
      code.push(line);
      if (!mermaid) output.push(line);
      continue;
    }
    output.push(rewriteLinks({ line, from: options.from, published: options.published }));
  }
  return output.join("\n");
}

export function starlightPage(options: { readonly source: string; readonly docPath: string; readonly published: ReadonlySet<string> }): string {
  const lines = options.source.split("\n");
  const titleAt = lines.findIndex((line) => line.startsWith("# "));
  if (titleAt === -1) throw new Error(`docs/${options.docPath} has no title heading.`);
  const title = (lines[titleAt] ?? "").slice(2).trim();
  const rest = lines.slice(titleAt + 1);
  const frontmatter = [
    "---",
    `title: ${JSON.stringify(plainText(title))}`,
    `description: ${JSON.stringify(firstParagraph(rest))}`,
    `editUrl: ${JSON.stringify(`${repositoryUrl}/edit/main/docs/${options.docPath}`)}`,
    "---",
  ];
  return `${frontmatter.join("\n")}\n${convertBody({ lines: rest, from: options.docPath, published: options.published })}`;
}
