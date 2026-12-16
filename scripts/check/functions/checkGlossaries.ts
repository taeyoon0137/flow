/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { toString as nodeToString } from "mdast-util-to-string";
import { visit } from "unist-util-visit";

import type { Table } from "mdast";
import type { ProblemReport } from "../classes/index.ts";
import type { MarkdownDocument } from "../types/index.ts";
import type { GlossaryRow } from "./checkGlossaries.type.ts";

const HANGUL = /\p{Script=Hangul}/u;

/**
 * ### checkGlossaries
 *
 * The glossaries are the source of the terms. Their rows are paired by position: the tables and
 * their row counts match, every row names its term in bold, and a term written without Hangul in
 * Korean is written the same in English.
 *
 * @param documents - Every markdown file of the repository, by path.
 * @param report - Receives the problems found.
 */
export function checkGlossaries(documents: ReadonlyMap<string, MarkdownDocument>, report: ProblemReport): void {
  const ko = documents.get("docs/ko/glossary.md");
  const en = documents.get("docs/en/glossary.md");
  if (!ko || !en) {
    if (!ko) report.add("docs/ko/glossary.md", "missing");
    if (!en) report.add("docs/en/glossary.md", "missing");
    return;
  }
  const koTables = glossaryRows(ko);
  const enTables = glossaryRows(en);
  if (koTables.length !== enTables.length) {
    report.add(en.path, `table count differs from ${ko.path} (${koTables.length} vs ${enTables.length})`);
    return;
  }
  koTables.forEach((koRows, table) => {
    const enRows = enTables[table] ?? [];
    if (koRows.length !== enRows.length) {
      report.add(en.path, `table ${table + 1} has ${enRows.length} terms, ${ko.path} has ${koRows.length}`);
    }
    for (const row of koRows)
      if (row.term === null) report.add(ko.path, `line ${row.line}: glossary row without a bold term`);
    for (const row of enRows)
      if (row.term === null) report.add(en.path, `line ${row.line}: glossary row without a bold term`);
    koRows.forEach((koRow, index) => {
      const enRow = enRows[index];
      if (!enRow || koRow.term === null || enRow.term === null || HANGUL.test(koRow.term)) return;
      if (koRow.term !== enRow.term) {
        report.add(
          en.path,
          `line ${enRow.line}: term '${enRow.term}' is paired with '${koRow.term}' (line ${koRow.line} of ${ko.path})`,
        );
      }
    });
  });
}

/**
 * ### glossaryRows
 *
 * The bold term in the first cell of every body row of every table.
 *
 * @param document - The glossary to read.
 * @returns The rows of each table of `document`, in order.
 */
function glossaryRows(document: MarkdownDocument): GlossaryRow[][] {
  const tables: Table[] = [];
  visit(document.tree, "table", (table) => {
    tables.push(table);
  });
  return tables.map((table) =>
    table.children.slice(1).map((row) => {
      const strong = row.children[0]?.children.find((child) => child.type === "strong");
      return { term: strong ? nodeToString(strong) : null, line: row.position?.start.line ?? 0 };
    }),
  );
}
