/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { isInLanguage } from "./isInLanguage.ts";

import { LANGUAGES } from "../constants/index.ts";

import type { ProblemReport } from "../classes/index.ts";
import type { MarkdownDocument } from "../types/index.ts";

/**
 * ### checkRuleIds
 *
 * Each language defines every rule ID once, and every cited rule ID is defined. Files outside
 * `docs/<language>` may cite the rules of either language; `AGENTS.md` and the agent skills
 * mention rule IDs only as format examples and are skipped.
 *
 * @param documents - Every markdown file of the repository, by path.
 * @param report - Receives the problems found.
 */
export function checkRuleIds(documents: ReadonlyMap<string, MarkdownDocument>, report: ProblemReport): void {
  const definedAnywhere = new Set<string>();
  for (const language of LANGUAGES) {
    const inLanguage = [...documents.values()].filter((document) => isInLanguage(document.path, language));
    const definedIn = new Map<string, string>();
    for (const document of inLanguage) {
      for (const id of document.ruleDefinitions) {
        const previous = definedIn.get(id);
        if (previous) report.add(document.path, `rule [${id}] already defined in ${previous}`);
        definedIn.set(id, document.path);
      }
    }
    for (const document of inLanguage) reportUndefined(document, definedIn, report);
    for (const id of definedIn.keys()) definedAnywhere.add(id);
  }
  for (const document of documents.values()) {
    if (LANGUAGES.some((language) => isInLanguage(document.path, language))) continue;
    if (document.path === "AGENTS.md" || document.path.split("/").includes(".agents")) continue;
    reportUndefined(document, definedAnywhere, report);
  }
}

/**
 * ### reportUndefined
 *
 * Reports every rule ID `document` cites that is not defined.
 *
 * @param document - The file whose citations are checked.
 * @param defined - The rule IDs the citations may name.
 * @param report - Receives the problems found.
 */
function reportUndefined(
  document: MarkdownDocument,
  defined: Pick<ReadonlySet<string>, "has">,
  report: ProblemReport,
): void {
  for (const { id, line } of document.ruleReferences) {
    if (!defined.has(id)) report.add(document.path, `line ${line}: reference to undefined rule [${id}]`);
  }
}
