/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { Entry } from "@/features/JournalFeature";

/**
 * ### ReadFlowInput
 *
 * Selects the initial page when a caller invokes the reader ([FLOW-2]).
 */
export type ReadFlowInput = Pick<Entry, "id">;
