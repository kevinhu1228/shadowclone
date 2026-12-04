import { expect, test } from "bun:test";
import { contentSecurityPolicy, inlineScriptHashes } from "./headers";
import { starlightPage } from "./page";
import { sidebarFrom } from "./sidebar";

const published = new Set(["README.md", "overview.md", "guides/projects.md"]);

test("a page takes its title and description from the heading and the first paragraph", () => {
  const page = starlightPage({ source: "# What is `shadowclone`\n\nA [control plane](overview.md) for\ncoding agents.\n\nMore.\n", docPath: "guides/projects.md", published });
  expect(page).toStartWith('---\ntitle: "What is shadowclone"\ndescription: "A control plane for coding agents."\neditUrl: "https://github.com/theonly1me/shadowclone/edit/main/docs/guides/projects.md"\n---\n');
  expect(page).not.toContain("# What is");
});

test("links in prose change and links in code stay as they are", () => {
  const page = starlightPage({ source: "# Title\n\nSee [the overview](../overview.md).\n\n```md\n[the overview](../overview.md)\n```\n", docPath: "guides/projects.md", published });
  expect(page).toContain("See [the overview](/overview/).");
  expect(page).toContain("```md\n[the overview](../overview.md)\n```");
});

test("a Mermaid block becomes one figure line that the page script can draw", () => {
  const page = starlightPage({ source: '# Title\n\n```mermaid\ngraph TD\n\n  A["one"] --> B\n```\n', docPath: "overview.md", published });
  expect(page).toContain('<figure class="diagram" data-diagram="graph TD&#10;&#10;  A[&quot;one&quot;] --&gt; B"><pre>graph TD&#10;&#10;  A[&quot;one&quot;] --&gt; B</pre></figure>');
  expect(page).not.toContain("```mermaid");
});

test("the sidebar follows the index headings and skips a section with no links", () => {
  const index = "# Documentation\n\n## Start here\n\n- [What is shadowclone](overview.md): the story.\n- [Quick start](../README.md#quick-start): setup.\n\n## Privacy\n\n- [Privacy](../PRIVACY.md), [data handling](guides/projects.md), and more.\n\n## Open work\n\n- Test setup on real installations.\n";
  expect(sidebarFrom({ index, published })).toEqual([
    {
      label: "Start here",
      items: [
        { label: "What is shadowclone", slug: "overview" },
        { label: "Quick start", link: "https://github.com/theonly1me/shadowclone/blob/main/README.md#quick-start" },
      ],
    },
    {
      label: "Privacy",
      items: [
        { label: "Privacy", link: "https://github.com/theonly1me/shadowclone/blob/main/PRIVACY.md" },
        { label: "Data handling", slug: "guides/projects" },
      ],
    },
  ]);
});

test("the policy allows each inline script by its hash and no other inline script", () => {
  const hashes = inlineScriptHashes('<script>alert(1)</script><script type="module" src="/a.js"></script><script> </script>');
  expect(hashes).toEqual(["'sha256-bhHHL3z2vDgxUt0W3dWQOrprscmda2Y5pLsLg4GF+pI='"]);
  const policy = contentSecurityPolicy(hashes);
  expect(policy).toContain("script-src 'self' 'wasm-unsafe-eval' 'sha256-bhHHL3z2vDgxUt0W3dWQOrprscmda2Y5pLsLg4GF+pI='");
  expect(policy).not.toContain("script-src 'self' 'unsafe-inline'");
});
