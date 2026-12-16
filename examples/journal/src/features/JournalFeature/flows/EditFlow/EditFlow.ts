/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { Flow } from "@taeyoon0137/flow-react-navigation";

import * as screens from "./screens";

import { createDraftSession } from "@/features/JournalFeature/stores";

import type { Draft, Entry } from "@/features/JournalFeature";
import type { ReadFlow } from "../ReadFlow";

/**
 * ### EditFlow
 *
 * Edits a saved entry and returns to the caller after saving.
 *
 * @remarks
 * Invoke directly with the entry to edit. If the caller only has an ID or wants to
 * show the entry before editing, use ReadFlow.
 *
 * @see {@link ReadFlow}
 */
class EditFlow extends Flow<Entry> {
  /**
   * ### screens
   *
   * Screens that receive this execution through their props.
   */
  static readonly screens = screens;

  /**
   * ### session
   *
   * Keeps a single editor's revision across screen remounts ([FLOW-15]).
   */
  private readonly session = createDraftSession(this.signal, this.input);

  /**
   * ### draft
   *
   * The editor can resume and persist drafts. Only this Flow commits the finished page.
   */
  readonly draft = this.session.draft;

  /**
   * ### run
   *
   * Shows the editor for the existing page.
   *
   * @returns A promise that settles after restoration and the navigation request, or cancellation.
   */
  protected async run() {
    await this.session.restore();
    if (this.signal.aborted) return;
    this.navigation.push("Edit");
  }

  /**
   * ### save
   *
   * Saves in place. A failed write can be retried without losing the draft.
   *
   * @param draft - Revised text for the current entry.
   * @returns A promise yielding `"conflict"` for stale input or `"retry"` for a failed write.
   */
  readonly save = this.action(async (signal, draft: Draft) => {
    try {
      const saved = await this.session.save(draft);
      if (signal.aborted) return;
      if (!saved) return "conflict" as const;
    } catch {
      if (!signal.aborted) return "retry" as const;
      return;
    }
    this.complete(undefined, { release: true });
  });
}

export default EditFlow;
