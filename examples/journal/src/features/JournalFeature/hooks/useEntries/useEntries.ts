/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { useSyncExternalStore } from "react";

import { getEntries, subscribe } from "@/features/JournalFeature/stores";

/**
 * ### useEntries
 *
 * Subscribes the current screen to changes in committed entries.
 *
 * @returns All committed entries, newest first.
 */
function useEntries() {
  return useSyncExternalStore(subscribe, getEntries);
}

export default useEntries;
