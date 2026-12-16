/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { Draft, Entry } from "@/features/JournalFeature";

/**
 * ### Notebook
 *
 * One storage snapshot containing committed entries and resumable drafts.
 */
export interface Notebook {
  /**
   * ### entries
   *
   * Committed pages in reverse chronological order.
   */
  readonly entries: readonly Entry[];

  /**
   * ### drafts
   *
   * Unfinished revisions keyed by entry ID. The key `new` holds a new page.
   */
  readonly drafts: Readonly<Record<string, Draft>>;
}
