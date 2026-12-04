import { expect, test } from "bun:test";
import { contentFileFor, rewriteTarget } from "./links";

const published = new Set(["README.md", "overview.md", "guides/projects.md", "architecture/README.md"]);

test("a link to a published page becomes its site address and keeps its anchor", () => {
  expect(rewriteTarget({ target: "../overview.md#what-they-know", from: "guides/projects.md", published })).toBe("/overview/#what-they-know");
  expect(rewriteTarget({ target: "guides/projects.md", from: "README.md", published })).toBe("/guides/projects/");
  expect(rewriteTarget({ target: "../README.md", from: "architecture/README.md", published })).toBe("/");
  expect(rewriteTarget({ target: "README.md", from: "architecture/01-capture.md", published })).toBe("/architecture/");
});

test("a link to a repository file outside the docs site goes to GitHub", () => {
  expect(rewriteTarget({ target: "../README.md#quick-start", from: "README.md", published })).toBe("https://github.com/theonly1me/shadowclone/blob/main/README.md#quick-start");
  expect(rewriteTarget({ target: "../design/058-control-plane.md", from: "guides/projects.md", published })).toBe("https://github.com/theonly1me/shadowclone/blob/main/docs/design/058-control-plane.md");
});

test("an image in the docs assets comes from the site images folder", () => {
  expect(rewriteTarget({ target: "../assets/agent-builds.jpg", from: "guides/agent-builds.md", published })).toBe("/images/agent-builds.jpg");
});

test("external links and anchors stay as they are", () => {
  expect(rewriteTarget({ target: "https://ntfy.sh", from: "guides/hub.md", published })).toBe("https://ntfy.sh");
  expect(rewriteTarget({ target: "#start", from: "overview.md", published })).toBe("#start");
});

test("a README becomes the index page of its folder", () => {
  expect(contentFileFor("README.md")).toBe("index.md");
  expect(contentFileFor("architecture/README.md")).toBe("architecture/index.md");
  expect(contentFileFor("guides/projects.md")).toBe("guides/projects.md");
});
