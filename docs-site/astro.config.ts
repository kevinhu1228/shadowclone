import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import { sidebar } from "./src/generated/sidebar";

export default defineConfig({
  site: "https://docs.shadowclone.co",
  integrations: [
    starlight({
      title: "shadowclone",
      description: "A control plane for coding agents. It controls what your agents know, what they work on, and where they run.",
      logo: { src: "./src/generated/mark.svg" },
      favicon: "/favicon.svg",
      social: [{ icon: "github", label: "GitHub", href: "https://github.com/theonly1me/shadowclone" }],
      sidebar,
      customCss: ["@shadowclone/design/css/fonts.css", "./src/generated/tokens.css", "./src/styles/theme.css"],
      components: {
        ThemeProvider: "./src/components/ThemeProvider.astro",
        ThemeSelect: "./src/components/ThemeSelect.astro",
        MarkdownContent: "./src/components/MarkdownContent.astro",
      },
      head: [
        { tag: "meta", attrs: { property: "og:image", content: "https://shadowclone.co/images/shadowclone-banner.jpg" } },
        { tag: "meta", attrs: { property: "og:image:width", content: "1600" } },
        { tag: "meta", attrs: { property: "og:image:height", content: "805" } },
      ],
    }),
  ],
});
