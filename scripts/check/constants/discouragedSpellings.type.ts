/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * ### DiscouragedSpelling
 *
 * A glossary spelling the language check can correct without guessing the intended term.
 */
export interface DiscouragedSpelling {
  /**
   * ### spelling
   *
   * The form to flag in the specification.
   */
  readonly spelling: string;

  /**
   * ### use
   *
   * The canonical term suggested in the diagnostic.
   */
  readonly use: string;
}
