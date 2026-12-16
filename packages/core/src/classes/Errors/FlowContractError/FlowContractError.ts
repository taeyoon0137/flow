/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * ### FlowContractError
 *
 * A Flow broke its contract or a rule of the specification: a programming error.
 */
class FlowContractError extends Error {
  /**
   * ### name
   *
   * Identifies an invalid use of the Flow contract.
   */
  override readonly name = "FlowContractError";
}

export default FlowContractError;
