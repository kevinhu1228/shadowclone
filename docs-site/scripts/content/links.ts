import path from "node:path";

export const repositoryUrl = "https://github.com/theonly1me/shadowclone";

const externalTarget = /^(?:[a-z][a-z0-9+.-]*:|#|\/)/i;

export function slugFor(docPath: string): string {
  const withoutExtension = docPath.replace(/\.md$/, "");
  if (withoutExtension === "README") return "";
  return withoutExtension.replace(/\/README$/, "");
}

export function pageAddress(docPath: string): string {
  const slug = slugFor(docPath);
  return slug ? `/${slug}/` : "/";
}

export function contentFileFor(docPath: string): string {
  return docPath.replace(/(^|\/)README\.md$/, "$1index.md");
}

export function rewriteTarget(options: { readonly target: string; readonly from: string; readonly published: ReadonlySet<string> }): string {
  if (externalTarget.test(options.target)) return options.target;
  const anchorAt = options.target.indexOf("#");
  const file = anchorAt === -1 ? options.target : options.target.slice(0, anchorAt);
  const hash = anchorAt === -1 ? "" : options.target.slice(anchorAt);
  const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(options.from), file));
  if (options.published.has(resolved)) return `${pageAddress(resolved)}${hash}`;
  if (resolved.startsWith("assets/")) return `/images/${path.posix.basename(resolved)}`;
  const repositoryPath = path.posix.normalize(path.posix.join("docs", resolved)).replace(/\/$/, "");
  return `${repositoryUrl}/blob/main/${repositoryPath}${hash}`;
}

export function rewriteLinks(options: { readonly line: string; readonly from: string; readonly published: ReadonlySet<string> }): string {
  return options.line.replace(/(\]\()([^)\s]+)(\))/g, (_match, open: string, target: string, close: string) => {
    return `${open}${rewriteTarget({ target, from: options.from, published: options.published })}${close}`;
  });
}

export function linkedAssets(markdown: string): readonly string[] {
  return [...markdown.matchAll(/\]\((?:\.\.\/)*assets\/([^)\s#]+)\)/g)].flatMap((match) => (match[1] ? [match[1]] : []));
}
