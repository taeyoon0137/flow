/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { Failure } from "@/classes/Failures";

/**
 * ### ApplicationTerminatedError
 *
 * Thrown, outside the runtime's call stack, when the application ends and no
 * `onApplicationTerminated` handles it ([FLOW-19]).
 */
class ApplicationTerminatedError extends Error {
  /**
   * ### name
   *
   * Identifies the unhandled root failure in error reports.
   */
  override readonly name = "ApplicationTerminatedError";

  /**
   * ### failure
   *
   * The failure the ApplicationFlow did not handle ([COMP-15]).
   */
  readonly failure: Failure<unknown>;

  /**
   * ### constructor
   *
   * Preserves the unhandled root failure for the application host ([FLOW-19]).
   *
   * @param failure - The failure the ApplicationFlow Execution emitted and nothing handled. The
   *   error message names its `code`.
   */
  constructor(failure: Failure<unknown>) {
    super(`The ApplicationFlow emitted the unhandled failure "${failure.code}"; the application ends.`);
    this.failure = failure;
  }
}

export default ApplicationTerminatedError;
