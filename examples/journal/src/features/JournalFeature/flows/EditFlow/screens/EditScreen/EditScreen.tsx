/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { Editor } from "@/features/JournalFeature/components";

import type { Draft } from "@/features/JournalFeature";
import type { EditScreenProps } from "./EditScreen.type";

/**
 * ### EditScreen
 *
 * Uses the revision snapshot captured by EditFlow so live changes cannot replace text being edited.
 *
 * @param props - The revision and save action for the entry.
 * @returns The shared editor initialized from the current entry.
 */
const EditScreen = ({ flow: editFlow }: EditScreenProps) => {
  /**
   * ### handleSave
   *
   * Delivers the result only after storage commits the entry.
   *
   * @param draft - The text submitted by the editor.
   * @returns A recovery hint if the draft should stay open.
   */
  const handleSave = async (draft: Draft) => {
    const result = await editFlow.state.submit(draft);
    if (typeof result === "string") return result;
    editFlow.complete.release();
  };

  return (
    <Editor
      entry={editFlow.input}
      initialDraft={editFlow.state.draft.value}
      onDraftChange={editFlow.state.draft.write}
      onSave={handleSave}
    />
  );
};

EditScreen.options = { title: "기록 수정", presentation: "modal" } as const;

export default EditScreen;
