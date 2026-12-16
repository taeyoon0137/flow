/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { Editor } from "@/features/JournalFeature/components";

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
  return (
    <Editor
      entry={editFlow.input}
      initialDraft={editFlow.draft.value}
      onDraftChange={editFlow.draft.write}
      onSave={editFlow.save}
    />
  );
};

EditScreen.options = { title: "기록 수정", presentation: "modal" } as const;

export default EditScreen;
