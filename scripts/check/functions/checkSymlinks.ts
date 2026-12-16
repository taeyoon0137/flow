/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { lstatSync, readlinkSync } from "node:fs";
import { join } from "node:path";

import type { ProblemReport } from "../classes/index.ts";

const SYMLINKS: readonly (readonly [path: string, target: string])[] = [
  ["CLAUDE.md", "AGENTS.md"],
  [".claude/skills", "../.agents/skills"],
];

/**
 * ### checkSymlinks
 *
 * `CLAUDE.md` and `.claude/skills` must stay symbolic links to their originals.
 *
 * @param root - The repository root.
 * @param report - Receives the problems found.
 */
export function checkSymlinks(root: string, report: ProblemReport): void {
  for (const [path, target] of SYMLINKS) {
    const full = join(root, path);
    let linked = false;
    try {
      linked = lstatSync(full).isSymbolicLink() && readlinkSync(full) === target;
    } catch {
      linked = false;
    }
    if (!linked) report.add(path, `must be a symlink to ${target}`);
  }
}
