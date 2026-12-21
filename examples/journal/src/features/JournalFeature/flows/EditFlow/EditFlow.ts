/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { createFlow } from "@taeyoon0137/flow-react-navigation";

import * as screens from "./screens";

import { createDraftSession } from "@/features/JournalFeature/stores";

import type { Entry } from "@/features/JournalFeature";
import type { ReadFlow } from "../ReadFlow";

/**
 * ### EditFlow
 *
 * Edits a saved entry and returns to the caller after saving.
 *
 * @remarks
 * Invoke directly with the entry to edit. If the caller only has an ID or wants to
 * show the entry before editing, use ReadFlow. Each execution keeps a single editor's
 * revision across screen remounts ([FLOW-15]).
 *
 * @see {@link ReadFlow}
 */
const EditFlow = createFlow<{ input: Entry }>()(
  {
    screens,
    state: ({ input }) => createDraftSession(input),
  },
  /**
   * ### entry
   *
   * Shows the editor for the existing page after restoring its draft.
   *
   * @param context - The navigation and the draft session of this execution.
   * @returns Cleanup for pending writes once this editor is released.
   */
  async ({ navigation, state }) => {
    await state.restore();
    navigation.push("Edit");
    return state.close;
  },
);

export default EditFlow;
