/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { createFlow } from "@taeyoon0137/flow-react-navigation";

import * as screens from "./screens";

import { ReadFlow } from "../ReadFlow";

import { createDraftSession } from "@/features/JournalFeature/stores";

import type { Entry } from "@/features/JournalFeature";
import type { JournalFlow } from "../JournalFlow";

/**
 * ### ComposeFlow
 *
 * Opens the editor for a new entry and hands off to the reader after saving.
 *
 * @remarks
 * Invoke directly to start writing. Use JournalFlow to let the user browse the list first.
 * Each execution keeps a single editor's revision across screen remounts ([FLOW-15]), and the
 * reader may take over after a successful save ([COMP-8]).
 *
 * @see {@link JournalFlow}
 */
const ComposeFlow = createFlow<{ completed: Entry }>()(
  {
    screens,
    successors: { ReadFlow },
    state: () => createDraftSession(),
  },
  /**
   * ### entry
   *
   * Opens a new editor after restoring the draft. Back navigation cancels the invocation until submission.
   *
   * @param context - The navigation and the draft session of this execution.
   * @returns Cleanup for pending writes once this editor is released.
   */
  async ({ navigation, state }) => {
    await state.restore();
    navigation.push("Compose");
    return state.close;
  },
);

export default ComposeFlow;
