/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { Flow } from "@taeyoon0137/flow-react-navigation";

import { ignoreCancellation } from "@/utils";

import * as screens from "./screens";

import { EditFlow } from "../EditFlow";

import { loadEntries, removeEntry, toggleBookmark } from "@/features/JournalFeature/stores";

import type { Entry } from "@/features/JournalFeature";
import type { ReadFlowInput } from "./ReadFlow.type";

/**
 * ### ReadFlow
 *
 * Opens an entry by ID in an independently dismissible reader.
 *
 * @remarks
 * Start here to show the saved text before the user decides whether to edit it.
 *
 * @see {@link EditFlow} to edit an entry the caller already has.
 */
class ReadFlow extends Flow<ReadFlowInput> {
  /**
   * ### screens
   *
   * Screens that receive this execution through their props.
   */
  static readonly screens = screens;

  /**
   * ### run
   *
   * Opens the requested entry, including a missing-entry state for stale links.
   *
   * @returns A promise that settles after restoration and the navigation request, or cancellation.
   */
  protected async run() {
    await loadEntries();
    if (this.signal.aborted) return;
    this.navigation.push("Entry", { id: this.input.id });
  }

  /**
   * ### edit
   *
   * Returns to this reader after saving or discarding a change.
   *
   * @param entry - The saved version from which to start editing.
   */
  readonly edit = this.action((_, entry: Entry) => {
    this.invoke(EditFlow, { input: entry, onFailed: [ignoreCancellation] });
  });

  /**
   * ### toggleBookmark
   *
   * Keeps an in-flight bookmark change attached to this reader ([ACT-6]).
   *
   * @param id - The entry displayed by the current route.
   * @returns A retry hint if the storage write fails.
   */
  readonly toggleBookmark = this.action(async (signal, id: Entry["id"]) => {
    try {
      await toggleBookmark(id);
    } catch {
      if (!signal.aborted) return "retry" as const;
    }
  });

  /**
   * ### remove
   *
   * Returns to the journal only after the user-confirmed deletion succeeds.
   *
   * @param id - ID of the entry the user confirmed. A reused route can differ from the original input.
   * @returns A promise yielding `"retry"` if removal fails. Ignored events return undefined.
   */
  readonly remove = this.action(async (signal, id: Entry["id"]) => {
    try {
      await removeEntry(id);
    } catch {
      if (!signal.aborted) return "retry" as const;
      return;
    }
    if (!signal.aborted) this.complete(undefined, { release: true });
  });
}

export default ReadFlow;
