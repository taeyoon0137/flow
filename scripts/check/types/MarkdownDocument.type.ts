/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { Root } from "mdast";

/**
 * ### MarkdownDocument
 *
 * A markdown file of the repository and what the checks read from it.
 */
export interface MarkdownDocument {
  /**
   * ### path
   *
   * Relative to the repository root, with `/`.
   */
  readonly path: string;

  /**
   * ### tree
   *
   * The parsed Markdown tree used by the content checks.
   */
  readonly tree: Root;

  /**
   * ### headingDepths
   *
   * The depth of every heading, in order.
   */
  readonly headingDepths: readonly number[];

  /**
   * ### codeBlockCount
   *
   * Number of code blocks to compare with the other language.
   */
  readonly codeBlockCount: number;

  /**
   * ### ruleDefinitions
   *
   * The rule IDs the file defines, in order.
   */
  readonly ruleDefinitions: readonly string[];

  /**
   * ### ruleReferences
   *
   * The rule IDs the file cites, with their lines.
   */
  readonly ruleReferences: readonly RuleReference[];
}

/**
 * ### RuleReference
 *
 * A citation to a rule and its location in a document.
 */
export interface RuleReference {
  /**
   * ### id
   *
   * The rule identifier without brackets.
   */
  readonly id: string;

  /**
   * ### line
   *
   * The source line for diagnostics, or zero if the parser has no location.
   */
  readonly line: number;
}
