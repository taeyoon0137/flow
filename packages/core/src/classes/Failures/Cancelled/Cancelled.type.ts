/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { FailureInterface } from "../Failure";

/**
 * ### CancelledInterface
 *
 * Cancellation carries no value ([FLOW-8]).
 */
export interface CancelledInterface extends FailureInterface<undefined> {
  /**
   * ### code
   *
   * Names Cancellation.
   */
  readonly code: "Cancelled";
}
