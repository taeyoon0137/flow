/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { Flow } from "@taeyoon0137/flow-react-navigation";

import * as screens from "./screens";

import { ReadFlow } from "../ReadFlow";

import { createDraftSession } from "@/features/JournalFeature/stores";

import type { Draft, Entry } from "@/features/JournalFeature";
import type { JournalFlow } from "../JournalFlow";

/**
 * ### ComposeFlow
 *
 * Opens the editor for a new entry and hands off to the reader after saving.
 *
 * @remarks
 * Invoke directly to start writing. Use JournalFlow to let the user browse the list first.
 *
 * @see {@link JournalFlow}
 */
class ComposeFlow extends Flow<void, Entry> {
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
  private readonly session = createDraftSession(this.signal);

  /**
   * ### draft
   *
   * The editor can resume and persist drafts. Only this Flow commits the finished page.
   */
  readonly draft = this.session.draft;

  /**
   * ### successors
   *
   * The reader may take over after a successful save ([COMP-8]).
   */
  readonly successors = [ReadFlow];

  /**
   * ### run
   *
   * Opens a new editor. Back navigation cancels the invocation until submission.
   *
   * @returns A promise that settles after restoration and the navigation request, or cancellation.
   */
  protected async run() {
    await this.session.restore();
    if (this.signal.aborted) return;
    this.navigation.push("Compose");
  }

  /**
   * ### save
   *
   * Hands off only after the draft session commits a new entry.
   *
   * @param draft - The finished text to store before opening the reader.
   * @returns A promise yielding `"conflict"` for a competing edit or `"retry"` for a failed write.
   */
  readonly save = this.action(async (signal, draft: Draft) => {
    let entry: Entry | undefined;
    try {
      entry = await this.session.save(draft);
    } catch {
      if (!signal.aborted) return "retry" as const;
      return;
    }
    if (signal.aborted) return;
    if (!entry) return "conflict" as const;
    this.complete(entry, { release: true, handoff: { to: ReadFlow, input: { id: entry.id } } });
  });
}

export default ComposeFlow;
