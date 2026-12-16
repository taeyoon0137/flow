/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * ### pnpm check
 *
 * The consistency check of the specification. Run it from the repository root; it exits with 1
 * when any problem is found.
 *
 * Every markdown file is parsed into a syntax tree (remark with GFM). Links and heading anchors
 * are checked by remark-validate-links; rule IDs, the ko/en correspondence, the glossary pairing,
 * and discouraged spellings are checked here.
 */

import { ProblemReport } from "./classes/index.ts";
import {
  checkGlossaries,
  checkLinks,
  checkRuleIds,
  checkSpellings,
  checkSymlinks,
  checkTranslationPairs,
  collectMarkdown,
  isInLanguage,
  parseDocument,
} from "./functions/index.ts";

const root = process.cwd();
const paths = collectMarkdown(root);
const documents = new Map(paths.map((path) => [path, parseDocument(root, path)] as const));
const report = new ProblemReport();

checkSymlinks(root, report);
checkTranslationPairs(root, documents, report);
checkRuleIds(documents, report);
checkGlossaries(documents, report);
checkSpellings(documents, report);
await checkLinks(root, paths, report);

const rules = [...documents.values()]
  .filter((document) => isInLanguage(document.path, "ko"))
  .reduce((sum, document) => sum + document.ruleDefinitions.length, 0);
process.exit(report.print(`${documents.size} markdown files, ${rules} rules`));
