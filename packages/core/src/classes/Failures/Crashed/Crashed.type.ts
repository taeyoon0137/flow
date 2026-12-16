/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { FailureInterface } from "../Failure";

/**
 * ### CrashedInterface
 *
 * A Crash carries the error that was thrown ([FLOW-20]).
 */
export interface CrashedInterface extends FailureInterface<unknown> {
  /**
   * ### code
   *
   * Names a Crash.
   */
  readonly code: "Crashed";
}
