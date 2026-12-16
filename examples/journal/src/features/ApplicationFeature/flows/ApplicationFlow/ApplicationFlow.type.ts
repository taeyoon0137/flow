/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * ### JournalStatus
 *
 * A link can open immediately once the journal is ready. Only a failed load can be retried.
 */
export type JournalStatus = "loading" | "ready" | "failed";
