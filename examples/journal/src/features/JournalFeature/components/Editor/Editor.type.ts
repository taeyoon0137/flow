/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { Draft, Entry } from "@/features/JournalFeature";
import type { DraftWriteResult } from "@/features/JournalFeature/stores";

/**
 * ### EditorProps
 *
 * The editor accepts a plain save callback for both creation and revision.
 */
export interface EditorProps {
  /**
   * ### entry
   *
   * The saved version being revised. Omit it to start a new page.
   */
  readonly entry?: Entry;

  /**
   * ### initialDraft
   *
   * The unfinished text to restore when this editor mounts.
   */
  readonly initialDraft?: Draft;

  /**
   * ### onDraftChange
   *
   * Persists or discards unfinished text.
   *
   * @param draft - The local changes or null to discard them.
   * @returns True on success or a recovery hint on failure.
   */
  readonly onDraftChange: (draft: Draft | null) => Promise<DraftWriteResult>;

  /**
   * ### onSave
   *
   * Submits a page after the editor has applied its title fallback.
   *
   * @param draft - Trimmed text ready to save.
   * @returns A conflict or retry hint when the editor must stay open. Ignored events return undefined.
   */
  readonly onSave: (draft: Draft) => Promise<"conflict" | "retry" | undefined> | undefined;
}
