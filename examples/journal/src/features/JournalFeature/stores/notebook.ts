/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";

import { firstEntries } from "./firstEntries";

import type { Draft, Entry } from "@/features/JournalFeature";
import type { Notebook } from "./notebook.type";

/**
 * ### newDraftKey
 *
 * Reserved storage slot for a draft without a published entry ID.
 */
export const newDraftKey = "new";

const storageKey = "journal.entries.v1";
const listeners = new Set<() => void>();
let book: Notebook = { entries: [], drafts: {} };
let restoration: Promise<void> | undefined;
let writes: Promise<unknown> = Promise.resolve();

/**
 * ### loadEntries
 *
 * Shares the initial read between all journal Flows and writes. Failed reads allow a retry.
 *
 * @returns A promise that resolves after publishing the restored notebook.
 * @throws SyntaxError if the stored text is invalid JSON.
 * @throws Error if the notebook cannot be read or validated.
 */
export function loadEntries(): Promise<void> {
  restoration ??= AsyncStorage.getItem(storageKey)
    .then((raw) => {
      publish(raw === null ? { entries: firstEntries, drafts: {} } : decode(JSON.parse(raw)));
    })
    .catch((error: unknown) => {
      restoration = undefined;
      throw error;
    });
  return restoration;
}

/**
 * ### subscribe
 *
 * Registers a listener for successful changes to the notebook.
 *
 * @param listener - A subscriber that reads the latest snapshot.
 * @returns The subscription cleanup.
 */
export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * ### getEntries
 *
 * Reads the entries in the last committed notebook.
 *
 * @returns The same reference until a new list is published.
 */
export function getEntries() {
  return book.entries;
}

/**
 * ### getDraft
 *
 * Reads the current text for one editor.
 *
 * @param id - The entry ID. Omit it for a new page.
 * @returns The saved draft, if any.
 */
export function getDraft(id = newDraftKey): Draft | undefined {
  return Object.hasOwn(book.drafts, id) ? book.drafts[id] : undefined;
}

/**
 * ### commit
 *
 * Serializes writes. Updating a note and removing its draft is one storage operation.
 *
 * @param update - A change based on the last successful write.
 * @returns True after publication, or false when the change no longer applies.
 */
export function commit(update: (previous: Notebook) => Notebook | undefined) {
  const write = writes.then(async () => {
    await loadEntries();
    const next = update(book);
    if (!next) return false;
    if (next === book) return true;
    await AsyncStorage.setItem(storageKey, JSON.stringify(next));
    publish(next);
    return true;
  });
  writes = write.catch(() => {});
  return write;
}

/**
 * ### withoutDraft
 *
 * Removes a single draft while preserving the last published snapshot.
 *
 * @param drafts - All pending changes.
 * @param id - The entry being committed or discarded.
 * @returns The remaining drafts.
 */
export function withoutDraft(drafts: Notebook["drafts"], id: string) {
  const next = { ...drafts };
  delete next[id];
  return next;
}

/**
 * ### decode
 *
 * Accepts both the original entry array and the current notebook format.
 *
 * @param value - A serialized notebook.
 * @returns A checked snapshot, preserving entries from the list-only storage format.
 * @throws Error if a stored entry or draft cannot be restored safely.
 */
function decode(value: unknown): Notebook {
  const data: Partial<Notebook> | null = Array.isArray(value)
    ? { entries: value, drafts: {} }
    : (value as Partial<Notebook> | null);
  const entries = data?.entries;
  const drafts = data?.drafts;
  if (
    !Array.isArray(entries) ||
    new Set(entries.map((entry) => entry?.id)).size !== entries.length ||
    !entries.every(
      (item: Partial<Entry>) =>
        item != null &&
        typeof item.id === "string" &&
        item.id.length > 0 &&
        item.id !== newDraftKey &&
        typeof item.bookmarked === "boolean" &&
        typeof item.savedAt === "number" &&
        Number.isFinite(new Date(item.savedAt).getTime()) &&
        isDraft(item),
    ) ||
    !drafts ||
    typeof drafts !== "object" ||
    Array.isArray(drafts) ||
    !Object.values(drafts).every(isDraft)
  ) {
    throw new Error("Invalid journal data");
  }
  return { entries, drafts };
}

/**
 * ### isDraft
 *
 * Checks both text fields before passing saved data to a native input.
 *
 * @param value - A value read from storage.
 * @returns Whether a draft is safe to render and edit.
 */
function isDraft(value: unknown): value is Draft {
  if (!value || typeof value !== "object") return false;
  const draft = value as Partial<Draft>;
  return typeof draft.title === "string" && typeof draft.body === "string";
}

/**
 * ### publish
 *
 * Makes a restored or successfully written snapshot visible to all subscribers.
 *
 * @param next - The committed snapshot shared by open screens.
 */
function publish(next: Notebook) {
  book = next;
  for (const listener of listeners) listener();
}
