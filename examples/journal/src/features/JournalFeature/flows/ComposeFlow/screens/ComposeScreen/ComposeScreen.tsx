/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { Editor } from "@/features/JournalFeature/components";

import type { Draft } from "@/features/JournalFeature";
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
  const { state, complete, handoff } = composeFlow;

  /**
   * ### handleSave
   *
   * Delivers the result only after storage commits the entry.
   *
   * @param draft - The text submitted by the editor.
   * @returns A recovery hint if the draft should stay open.
   */
  const handleSave = async (draft: Draft) => {
    const result = await state.submit(draft);
    if (typeof result === "string") return result;
    complete.release(result, handoff.ReadFlow({ id: result.id }));
  };

  return <Editor initialDraft={state.draft.value} onDraftChange={state.draft.write} onSave={handleSave} />;
};

ComposeScreen.options = { title: "새 기록", presentation: "modal" } as const;

export default ComposeScreen;
