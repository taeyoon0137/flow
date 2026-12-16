/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { Editor } from "@/features/JournalFeature/components";

import type { ComposeScreenProps } from "./ComposeScreen.type";

/**
 * ### ComposeScreen
 *
 * Connects the new-entry editor to its owning ComposeFlow.
 *
 * @param props - The composition execution that restores the draft and saves the entry.
 * @returns A draft form bound to the current composition.
 */
const ComposeScreen = ({ flow: composeFlow }: ComposeScreenProps) => {
  return (
    <Editor initialDraft={composeFlow.draft.value} onDraftChange={composeFlow.draft.write} onSave={composeFlow.save} />
  );
};

ComposeScreen.options = { title: "새 기록", presentation: "modal" } as const;

export default ComposeScreen;
