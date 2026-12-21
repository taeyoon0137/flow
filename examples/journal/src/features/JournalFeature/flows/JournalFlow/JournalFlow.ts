/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { createFlow } from "@taeyoon0137/flow-react-navigation";

import * as screens from "./screens";

import { loadEntries } from "@/features/JournalFeature/stores";

import type { ComposeFlow } from "../ComposeFlow";
import type { ReadFlow } from "../ReadFlow";

/**
 * ### JournalFlow
 *
 * Loads the journal, opens its list and signals when the entries are ready.
 *
 * @remarks
 * Start here to let the user browse entries or choose to write a new one.
 *
 * @see {@link ComposeFlow} to open the editor directly.
 * @see {@link ReadFlow} to open an entry by ID.
 */
const JournalFlow = createFlow(
  { screens },
  /**
   * ### entry
   *
   * Restores the notebook, opens the library and signals readiness to the caller ([FLOW-12]).
   *
   * @param context - The navigation and completion of this execution.
   * @returns A promise that settles after startup.
   */
  async ({ navigation, complete }) => {
    await loadEntries();
    navigation.reset({ index: 0, routes: [{ name: "Journal" }] });
    complete();
  },
);

export default JournalFlow;
