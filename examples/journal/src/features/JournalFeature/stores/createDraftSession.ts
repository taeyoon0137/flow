/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { commit, getDraft, loadEntries, newDraftKey, withoutDraft } from "./notebook";

import type { Draft, Entry } from "@/features/JournalFeature";
import type { DraftWriteResult } from "./createDraftSession.type";
import type { Notebook } from "./notebook.type";

/**
 * ### createDraftSession
 *
 * Keeps one editor's last successful draft. The write queue checks both that draft and the
 * original text immediately before each write, so another editor cannot overwrite either.
 *
 * @param original - The text the user chose to edit, omitted for a new page.
 * @returns The restore, autosave and submission operations for this editor.
 */
export function createDraftSession(original?: Entry) {
  const id = original?.id ?? newDraftKey;
  let snapshot: Draft | undefined;
  let finished = false;

  /**
   * ### restore
   *
   * Reads the draft once, before opening the editor.
   *
   * @returns A promise that settles once the initial snapshot is available.
   */
  const restore = async () => {
    await loadEntries();
    snapshot = getDraft(id);
  };

  /**
   * ### current
   *
   * Ignores bookmark changes while rejecting deleted entries, stale text and competing drafts.
   *
   * @param notebook - The last successful write.
   * @returns Whether this session can still change the draft and original entry.
   */
  const current = (notebook: Notebook) => {
    if (finished || getDraft(id) !== snapshot) return false;
    if (!original) return true;
    const entry = notebook.entries.find((item) => item.id === id);
    return entry?.title === original.title && entry.body === original.body;
  };

  /**
   * ### write
   *
   * Persists only user changes, never a draft published by another editor.
   *
   * @param draft - The text to resume, or null to discard this editor's draft.
   * @returns True on success, otherwise a conflict or retry hint.
   */
  const write = async (draft: Draft | null): Promise<DraftWriteResult> => {
    const saved = await commit((notebook) => {
      if (!current(notebook)) return undefined;
      if (snapshot === (draft ?? undefined)) return notebook;
      const drafts = draft ? { ...notebook.drafts, [id]: draft } : withoutDraft(notebook.drafts, id);
      return { ...notebook, drafts };
    }).catch(() => "retry" as const);
    if (saved === true) snapshot = draft ?? undefined;
    return saved || "conflict";
  };

  /**
   * ### save
   *
   * Writes the final entry and removes its draft in the same operation.
   *
   * @param draft - The finished page.
   * @returns The committed entry, or undefined on a conflict.
   */
  const save = async (draft: Draft) => {
    let saved: Entry | undefined;
    await commit((notebook) => {
      if (!current(notebook)) return undefined;
      const drafts = withoutDraft(notebook.drafts, id);
      if (original) {
        const entries = notebook.entries.map((entry) => {
          if (entry.id !== id) return entry;
          saved = { ...entry, title: draft.title, body: draft.body };
          return saved;
        });
        return { entries, drafts };
      }
      const savedAt = Date.now();
      const key = savedAt.toString(36);
      let entryId = key;
      let suffix = 1;
      // Simultaneous saves can share a timestamp. Only the head of the queue sees every previous ID.
      while (
        entryId === newDraftKey ||
        notebook.entries.some((item) => item.id === entryId) ||
        Object.hasOwn(drafts, entryId)
      ) {
        entryId = `${key}-${suffix++}`;
      }
      saved = { title: draft.title, body: draft.body, id: entryId, savedAt, bookmarked: false };
      return { entries: [saved, ...notebook.entries], drafts };
    });
    if (saved) finished = true;
    return saved;
  };

  /**
   * ### submit
   *
   * Reports every outcome as a value so each editor handles conflicts and failed writes alike.
   *
   * @param draft - The finished page.
   * @returns The saved entry or a conflict or retry hint for the editor.
   */
  const submit = async (draft: Draft) => {
    const result = await save(draft).catch(() => "retry" as const);
    return result ?? ("conflict" as const);
  };

  return {
    /**
     * ### close
     *
     * Rejects writes still waiting behind another editor in the storage queue.
     */
    close() {
      finished = true;
    },
    restore,
    submit,
    draft: {
      write,
      /**
       * ### value
       *
       * Reads the last draft saved or restored by this editor.
       *
       * @returns The current snapshot, if the editor has one.
       */
      get value() {
        return snapshot;
      },
    },
  };
}
