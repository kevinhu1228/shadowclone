import { rewriteTarget, slugFor } from "./links";

export type SidebarItem = { readonly label: string; readonly slug: string } | { readonly label: string; readonly link: string };
export type SidebarGroup = { readonly label: string; readonly items: readonly SidebarItem[] };

function capitalized(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function itemsOf(options: { readonly line: string; readonly published: ReadonlySet<string> }): readonly SidebarItem[] {
  return [...options.line.matchAll(/\[([^\]]+)\]\(([^)\s]+)\)/g)].flatMap((match): readonly SidebarItem[] => {
    const [, label, target] = match;
    if (!label || !target) return [];
    const anchorAt = target.indexOf("#");
    const file = anchorAt === -1 ? target : target.slice(0, anchorAt);
    if (anchorAt === -1 && options.published.has(file)) return [{ label: capitalized(label), slug: slugFor(file) }];
    return [{ label: capitalized(label), link: rewriteTarget({ target, from: "README.md", published: options.published }) }];
  });
}

export function sidebarFrom(options: { readonly index: string; readonly published: ReadonlySet<string> }): readonly SidebarGroup[] {
  const groups: { label: string; items: SidebarItem[] }[] = [];
  for (const line of options.index.split("\n")) {
    if (line.startsWith("## ")) {
      groups.push({ label: line.slice(3).trim(), items: [] });
      continue;
    }
    const current = groups.at(-1);
    if (current && line.startsWith("- ")) current.items.push(...itemsOf({ line, published: options.published }));
  }
  return groups.filter((group) => group.items.length > 0);
}
