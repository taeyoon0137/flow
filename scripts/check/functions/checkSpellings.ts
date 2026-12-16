/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { visit } from "unist-util-visit";

import { isInLanguage } from "./isInLanguage.ts";

import { DISCOURAGED_SPELLINGS, LANGUAGES } from "../constants/index.ts";

import type { ProblemReport } from "../classes/index.ts";
import type { MarkdownDocument } from "../types/index.ts";

const PARTICLES =
  "은|는|이|가|을|를|의|에|에서|에게|와|과|도|로|으로|만|까지|부터|처럼|보다|이다|이며|이고|라고|란|들|들의|들을|들이";
const ROOT_README: Readonly<Record<string, string>> = { ko: "README.md", en: "README.en.md" };

/**
 * ### checkSpellings
 *
 * The specification text and the root README of each language use the terms, not their
 * transliterations ({@link DISCOURAGED_SPELLINGS}).
 *
 * @param documents - Every markdown file of the repository, by path.
 * @param report - Receives the problems found.
 */
export function checkSpellings(documents: ReadonlyMap<string, MarkdownDocument>, report: ProblemReport): void {
  for (const language of LANGUAGES) {
    const spellings = DISCOURAGED_SPELLINGS[language].map(({ spelling, use }) => ({
      spelling,
      use,
      pattern: new RegExp(`(?<!\\p{Script=Hangul})${spelling}(?:${PARTICLES})?(?!\\p{Script=Hangul})`, "u"),
    }));
    for (const document of documents.values()) {
      if (!isInLanguage(document.path, language) && document.path !== ROOT_README[language]) continue;
      visit(document.tree, (node) => {
        if (node.type !== "text" && node.type !== "inlineCode") return;
        for (const { spelling, use, pattern } of spellings) {
          if (pattern.test(node.value))
            report.add(document.path, `line ${node.position?.start.line ?? 0}: avoid '${spelling}', use '${use}'`);
        }
      });
    }
  }
}
