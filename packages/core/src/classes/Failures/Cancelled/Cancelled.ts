/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { Failure } from "../Failure";

import type { CancelledInterface } from "./Cancelled.type";

/**
 * ### Cancelled
 *
 * Cancellation: the Flow stopped before achieving its purpose ([FLOW-8]). Every Flow may emit it
 * without listing it in its contract, and a Flow Execution that terminates without any outcome
 * counts as having emitted it ([FLOW-14]). Reach it as `Failure.Cancelled`.
 *
 * @example
 * onFailed: { Cancelled: Failure.Cancelled.ignore }, // stay on the current screen
 */
class Cancelled extends Failure implements CancelledInterface {
  /**
   * ### ignore
   *
   * Handles only cancellation when leaving the caller in place is intentional ([COMP-14]).
   */
  static readonly ignore = () => {};

  /**
   * ### code
   *
   * Names Cancellation in logs and error messages.
   */
  readonly code = "Cancelled";
}

// `Failure` declares the static member and this module defines it. `Failure` cannot import
// `Cancelled` for its own initializer: the two modules would import each other, and the
// subclass needs its base class to exist first.
Object.defineProperty(Failure, "Cancelled", { value: Cancelled, enumerable: true });

export default Cancelled;
