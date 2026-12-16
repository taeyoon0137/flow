/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";

const SKIPPED_DIRECTORIES = new Set([".git", "node_modules"]);

/**
 * ### collectMarkdown
 *
 * The markdown files of the repository, relative to `root` and sorted. Symbolic links are skipped:
 * `CLAUDE.md` and `.claude/skills` only point at files collected elsewhere.
 *
 * @param root - The repository root; the returned paths are relative to it.
 * @param directory - The directory to search, `root` itself by default.
 * @returns The paths of the markdown files under `directory`, with `/`.
 */
export function collectMarkdown(root: string, directory = root): string[] {
  const paths: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRECTORIES.has(entry.name)) paths.push(...collectMarkdown(root, path));
    } else if (entry.name.endsWith(".md")) {
      paths.push(relative(root, path).split(sep).join("/"));
    }
  }
  return paths.sort();
}
