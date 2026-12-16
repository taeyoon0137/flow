/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { commit, withoutDraft } from "./notebook";

/**
 * ### removeEntry
 *
 * Deletes the saved text and any unfinished revision together.
 *
 * @param id - The entry the user confirmed for deletion.
 * @returns A promise that resolves once the entry and its draft have been removed from storage.
 */
export function removeEntry(id: string) {
  return commit((current) => ({
    entries: current.entries.filter((item) => item.id !== id),
    drafts: withoutDraft(current.drafts, id),
  }));
}

/**
 * ### toggleBookmark
 *
 * Inverts the bookmark in the latest committed snapshot.
 *
 * @param id - Stable entry identifier.
 * @returns A promise that resolves after the updated bookmark has been stored.
 */
export function toggleBookmark(id: string) {
  return commit((current) => ({
    ...current,
    entries: current.entries.map((entry) => (entry.id === id ? { ...entry, bookmarked: !entry.bookmarked } : entry)),
  }));
}
