import { proseExclusions } from "./exclusions";

function matchesAny(options: { readonly patterns: readonly string[]; readonly file: string }) {
  return options.patterns.some((pattern) => new Bun.Glob(pattern).match(options.file));
}

export function isProseFile(file: string): boolean {
  if (!file.endsWith(".md")) {
    return false;
  }

  if (matchesAny({ patterns: proseExclusions.kept, file })) {
    return true;
  }

  return !matchesAny({ patterns: proseExclusions.excluded, file });
}

async function gitIgnored(options: {
  readonly rootDirectory: string;
  readonly files: readonly string[];
}): Promise<ReadonlySet<string>> {
  const child = Bun.spawn(["git", "check-ignore", "--stdin", "-z"], {
    cwd: options.rootDirectory,
    stdin: new Blob([options.files.join("\0")]),
    stdout: "pipe",
    stderr: "ignore",
  });
  const [output] = await Promise.all([new Response(child.stdout).text(), child.exited]);

  return new Set(output.split("\0").filter((file) => file.length > 0));
}

export async function listProseFiles(options: {
  readonly rootDirectory: string;
}): Promise<readonly string[]> {
  const files: string[] = [];

  for await (const file of new Bun.Glob("**/*.md").scan({
    cwd: options.rootDirectory,
    onlyFiles: true,
    dot: true,
  })) {
    if (isProseFile(file)) {
      files.push(file);
    }
  }

  const ignored = await gitIgnored({ rootDirectory: options.rootDirectory, files });

  return files.filter((file) => !ignored.has(file)).sort();
}
