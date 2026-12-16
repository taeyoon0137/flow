/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { toString as nodeToString } from "mdast-util-to-string";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { visit } from "unist-util-visit";

import type { Paragraph, Root } from "mdast";
import type { MarkdownDocument, RuleReference } from "../types/index.ts";

const parser = unified().use(remarkParse).use(remarkGfm);
const RULE_DEFINITION = /^\[([A-Z]+-\d+)\]$/;
const RULE_REFERENCE = /\[([A-Z]+-\d+)\]/g;

/**
 * ### parseDocument
 *
 * Parses the markdown file at `path` and reads what the checks need from its syntax tree. Text in
 * inline code and code blocks is never read as a rule reference.
 *
 * @param root - The repository root.
 * @param path - The markdown file to parse, relative to `root`, with `/`.
 * @returns The file's syntax tree and what the checks read from it.
 */
export function parseDocument(root: string, path: string): MarkdownDocument {
  const tree = parser.parse(readFileSync(join(root, path), "utf8"));
  const headingDepths: number[] = [];
  const ruleReferences: RuleReference[] = [];
  let codeBlockCount = 0;
  visit(tree, (node) => {
    if (node.type === "heading") headingDepths.push(node.depth);
    if (node.type === "code") codeBlockCount += 1;
    if (node.type === "text") {
      for (const match of node.value.matchAll(RULE_REFERENCE)) {
        ruleReferences.push({ id: match[1] as string, line: node.position?.start.line ?? 0 });
      }
    }
  });
  const ruleDefinitions = ruleParagraphs(tree).flatMap((paragraph) => ruleIdOf(paragraph) ?? []);
  return { path, tree, headingDepths, codeBlockCount, ruleDefinitions, ruleReferences };
}

/**
 * ### ruleParagraphs
 *
 * The paragraphs that may define a rule: those at the top level, and the first paragraph of each
 * item of a top-level bullet list.
 *
 * @param tree - The syntax tree of a markdown file.
 * @returns The paragraphs, in order.
 */
function ruleParagraphs(tree: Root): Paragraph[] {
  return tree.children.flatMap((node) => {
    if (node.type === "paragraph") return [node];
    if (node.type !== "list" || node.ordered) return [];
    return node.children.flatMap((item) => (item.children[0]?.type === "paragraph" ? [item.children[0]] : []));
  });
}

/**
 * ### ruleIdOf
 *
 * The rule ID a paragraph defines by starting with it in bold, such as `**[FLOW-1]**`.
 *
 * @param paragraph - A paragraph that may define a rule.
 * @returns The rule ID, or `undefined` when the paragraph defines none.
 */
function ruleIdOf(paragraph: Paragraph): string | undefined {
  const first = paragraph.children[0];
  return first?.type === "strong" ? RULE_DEFINITION.exec(nodeToString(first))?.[1] : undefined;
}
