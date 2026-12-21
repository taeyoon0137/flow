/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { createFlow } from "@taeyoon0137/flow-react-navigation";

import * as screens from "./screens";

import { loadEntries } from "@/features/JournalFeature/stores";

import type { EditFlow } from "../EditFlow";
import type { ReadFlowInput } from "./ReadFlow.type";

/**
 * ### ReadFlow
 *
 * Opens an entry by ID in an independently dismissible reader.
 *
 * @remarks
 * Start here to show the saved text before the user decides whether to edit it.
 *
 * @see {@link EditFlow} to edit an entry the caller already has.
 */
const ReadFlow = createFlow<{ input: ReadFlowInput }>()(
  { screens },
  /**
   * ### entry
   *
   * Opens the requested entry, including a missing-entry state for stale links.
   *
   * @param context - The navigation and the input of this execution.
   * @returns A promise that settles after restoration and the navigation request.
   */
  async ({ navigation, input }) => {
    await loadEntries();
    navigation.push("Entry", { id: input.id });
  },
);

export default ReadFlow;
