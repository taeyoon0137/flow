/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { useSyncExternalStore } from "react";

import { getDraft, subscribe } from "@/features/JournalFeature/stores";

/**
 * ### useDraft
 *
 * Watches one draft without subscribing the component to unrelated edits.
 *
 * @param id - The entry ID. Omit it for a new page.
 * @returns The last saved draft for this entry.
 */
function useDraft(id?: string) {
  return useSyncExternalStore(subscribe, () => getDraft(id));
}

export default useDraft;
