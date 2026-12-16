/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { formatDate } from "./formatDate";

import type { Entry } from "@/features/JournalFeature";

const time = new Intl.DateTimeFormat("ko-KR", { hour: "numeric", minute: "2-digit" });

/**
 * ### formatEntryMetadata
 *
 * Shows the time when the date already serves as the entry's title.
 *
 * @param entry - The saved entry shown in the library or reader.
 * @param hasDraft - Whether an unfinished revision is available.
 * @returns The timestamp and any bookmark or draft labels.
 */
export function formatEntryMetadata(entry: Entry, hasDraft: boolean) {
  const date = formatDate(entry.savedAt);
  const labels = [entry.title === date ? time.format(entry.savedAt) : date];
  if (entry.bookmarked) labels.push("책갈피");
  if (hasDraft) labels.push("수정 중");
  return labels.join(" · ");
}
