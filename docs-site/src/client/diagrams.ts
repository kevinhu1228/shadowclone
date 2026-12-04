import { cutoutPalette } from "@shadowclone/design";

const themeVariables = {
  darkMode: false,
  background: cutoutPalette.paper,
  primaryColor: "#ffffff",
  primaryBorderColor: "#000000",
  primaryTextColor: cutoutPalette.ink,
  secondaryColor: cutoutPalette.lilac,
  tertiaryColor: cutoutPalette.paper,
  lineColor: cutoutPalette.ink,
  textColor: cutoutPalette.ink,
  fontFamily: "Archivo, system-ui, sans-serif",
  fontSize: "15px",
};

function viewBoxSize(svg: string): { readonly width: number; readonly height: number } | null {
  const [, box = ""] = svg.match(/viewBox="([^"]+)"/) ?? [];
  const [, , width = 0, height = 0] = box.trim().split(/\s+/).map(Number);
  return width > 0 && height > 0 ? { width: Math.ceil(width), height: Math.ceil(height) } : null;
}

export async function drawDiagrams(): Promise<void> {
  const figures = [...document.querySelectorAll<HTMLElement>("figure.diagram[data-diagram]")];
  if (!figures.length) return;
  const { default: mermaid } = await import("mermaid");
  mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: "base", themeVariables, htmlLabels: false, flowchart: { htmlLabels: false } });
  for (const [index, figure] of figures.entries()) {
    const drawn = await mermaid.render(`diagram-${index}`, figure.dataset.diagram ?? "").catch(() => null);
    const fallback = figure.querySelector("pre");
    if (!drawn || !fallback) continue;
    const image = document.createElement("img");
    image.alt = "Diagram";
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(drawn.svg)}`;
    const size = viewBoxSize(drawn.svg);
    if (size) {
      image.width = size.width;
      image.height = size.height;
    }
    fallback.replaceWith(image);
  }
}
