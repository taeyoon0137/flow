/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * ### ReleasedError
 *
 * Raised when Flow code outlives its execution: it emits an outcome, invokes, or navigates after
 * the execution has terminated ([FLOW-10]). The runtime ignores it when it escapes from an entry
 * point or a handler.
 */
class ReleasedError extends Error {
  /**
   * ### name
   *
   * Identifies work attempted after release.
   */
  override readonly name = "ReleasedError";
}

export default ReleasedError;
