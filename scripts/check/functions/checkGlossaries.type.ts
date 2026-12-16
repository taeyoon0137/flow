/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * ### GlossaryRow
 *
 * One row of a glossary table: its bold term, if any, and its line.
 */
export interface GlossaryRow {
  /**
   * ### term
   *
   * The emphasized term in the first cell, or null if it is missing.
   */
  readonly term: string | null;

  /**
   * ### line
   *
   * Source line of the row for diagnostics.
   */
  readonly line: number;
}
