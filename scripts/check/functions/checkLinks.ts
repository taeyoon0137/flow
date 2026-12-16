/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { relative, sep } from "node:path";

import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkValidateLinks from "remark-validate-links";
import { unified } from "unified";
import { engine } from "unified-engine";

import type { Plugin } from "unified";
import type { VFile } from "vfile";
import type { ProblemReport } from "../classes/index.ts";

/**
 * ### checkLinks
 *
 * The relative links and heading anchors of every markdown file point at something that exists,
 * as remark-validate-links judges them.
 *
 * @param root - The repository root.
 * @param paths - The markdown files to check, relative to `root`.
 * @param report - Receives the problems found.
 * @returns Settles once every file is checked; rejects when remark-validate-links cannot run.
 */
export async function checkLinks(root: string, paths: readonly string[], report: ProblemReport): Promise<void> {
  const files = await new Promise<VFile[]>((resolve, reject) => {
    engine(
      {
        processor: unified().use(remarkParse).use(remarkGfm),
        // Given through `plugins`, the plugin receives the engine's file set; only then does it
        // check headings in other files. Its second parameter is missing from unified's `Plugin`.
        plugins: [remarkValidateLinks as unknown as Plugin],
        files: [...paths],
        cwd: root,
        extensions: ["md"],
        out: false,
        output: false,
        silent: true,
        reporter: () => "",
      },
      (error, _code, context) => (error ? reject(error) : resolve(context?.files ?? [])),
    );
  });
  for (const file of files) {
    const path = relative(root, file.path).split(sep).join("/");
    for (const message of file.messages) report.add(path, `line ${message.line ?? 0}: ${message.reason}`);
  }
}
