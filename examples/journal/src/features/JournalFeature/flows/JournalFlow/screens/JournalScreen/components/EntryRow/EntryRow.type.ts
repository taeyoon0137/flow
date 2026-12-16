/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { Entry } from "@/features/JournalFeature";

/**
 * ### EntryRowProps
 *
 * The saved entry and its selection callback, independent of navigation.
 */
export interface EntryRowProps {
  /**
   * ### entry
   *
   * The saved page whose text and status appear in the row.
   */
  readonly entry: Entry;

  /**
   * ### onRead
   *
   * Opens the entry selected in this row.
   *
   * @param id - The stable identifier of the saved entry.
   */
  readonly onRead: (id: string) => void;
}
