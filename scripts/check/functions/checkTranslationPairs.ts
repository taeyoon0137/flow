/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { readdirSync } from "node:fs";
import { join } from "node:path";

import { LANGUAGES } from "../constants/index.ts";

import type { ProblemReport } from "../classes/index.ts";
import type { Language, MarkdownDocument } from "../types/index.ts";

const PAIRED_ROOT_FILES: readonly (readonly [original: string, translation: string])[] = [
  ["README.md", "README.en.md"],
];

/**
 * ### checkTranslationPairs
 *
 * Every file of `docs/ko` has a file of the same name in `docs/en`, and the root READMEs come in
 * pairs. Each pair has the same heading depths, code block count, and rule IDs, in the same order.
 *
 * @param root - The repository root.
 * @param documents - Every markdown file of the repository, by path.
 * @param report - Receives the problems found.
 */
export function checkTranslationPairs(
  root: string,
  documents: ReadonlyMap<string, MarkdownDocument>,
  report: ProblemReport,
): void {
  const [original, ...translations] = LANGUAGES;
  for (const language of translations) {
    const originals = markdownNames(root, original);
    const translated = markdownNames(root, language);
    for (const name of originals)
      if (!translated.has(name)) report.add(`docs/${language}/${name}`, `missing (exists in docs/${original})`);
    for (const name of translated)
      if (!originals.has(name)) report.add(`docs/${original}/${name}`, `missing (exists in docs/${language})`);
    for (const name of [...originals].filter((name) => translated.has(name)).sort()) {
      comparePair(documents.get(`docs/${original}/${name}`), documents.get(`docs/${language}/${name}`), report);
    }
  }
  for (const [originalPath, translationPath] of PAIRED_ROOT_FILES) {
    const pair = [documents.get(originalPath), documents.get(translationPath)] as const;
    if (pair[0] && pair[1]) comparePair(pair[0], pair[1], report);
    else report.add(translationPath, `${originalPath} and ${translationPath} must both exist`);
  }
}

/**
 * ### markdownNames
 *
 * The names of the markdown files directly in `docs/<language>`.
 *
 * @param root - The repository root.
 * @param language - The language whose specification text is listed.
 * @returns The file names, such as `02-flow.md`.
 */
function markdownNames(root: string, language: Language): Set<string> {
  return new Set(readdirSync(join(root, "docs", language)).filter((name) => name.endsWith(".md")));
}

/**
 * ### comparePair
 *
 * Reports where a translation differs in structure from its original. Nothing is compared when
 * either file is missing.
 *
 * @param a - The original.
 * @param b - The translation; the problems are reported on it.
 * @param report - Receives the problems found.
 */
function comparePair(a: MarkdownDocument | undefined, b: MarkdownDocument | undefined, report: ProblemReport): void {
  if (!a || !b) return;
  if (!sameSequence(a.headingDepths, b.headingDepths)) {
    report.add(b.path, `heading structure differs from ${a.path} ([${a.headingDepths}] vs [${b.headingDepths}])`);
  }
  if (a.codeBlockCount !== b.codeBlockCount) {
    report.add(b.path, `code block count differs from ${a.path} (${a.codeBlockCount} vs ${b.codeBlockCount})`);
  }
  if (!sameSequence(a.ruleDefinitions, b.ruleDefinitions)) {
    const missing = a.ruleDefinitions.filter((id) => !b.ruleDefinitions.includes(id));
    const extra = b.ruleDefinitions.filter((id) => !a.ruleDefinitions.includes(id));
    const detail =
      missing.length || extra.length ? `missing [${missing}], extra [${extra}]` : "same IDs, different order";
    report.add(b.path, `rule IDs differ from ${a.path}: ${detail}`);
  }
}

/**
 * ### sameSequence
 *
 * Whether two lists hold the same values in the same order.
 *
 * @param a - One list.
 * @param b - The other list.
 * @returns `true` when `a` and `b` are equal element by element.
 */
function sameSequence(a: readonly unknown[], b: readonly unknown[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}
