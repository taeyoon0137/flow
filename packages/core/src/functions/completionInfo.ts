/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { CompletionInfo } from "@/classes/Execution/classes";

/**
 * ### completionInfo
 *
 * Stable identities distinguish handoff metadata from user options passed to a bound method ([COMP-9]).
 */
export const completionInfo = Object.freeze({
  handedOff: Object.freeze({ handedOff: true }),
  completed: Object.freeze({ handedOff: false }),
});

/**
 * ### isCompletionInfo
 *
 * @param value - Second argument received by a method used as a completion handler.
 * @returns Whether the runtime supplied the argument.
 */
export function isCompletionInfo(value: unknown): value is CompletionInfo {
  return value === completionInfo.handedOff || value === completionInfo.completed;
}
