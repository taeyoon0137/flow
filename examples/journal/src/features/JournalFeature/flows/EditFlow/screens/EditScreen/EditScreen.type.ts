/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { FlowScreenProps } from "@taeyoon0137/flow-react-navigation";

/**
 * ### EditScreenProps
 *
 * The editing execution that owns the revision and its draft.
 */
export type EditScreenProps = FlowScreenProps<"EditFlow", "Edit">;

/**
 * ### EditScreenParams
 *
 * EditFlow captures the entry snapshot when invoked.
 */
export type EditScreenParams = undefined;

// Module augmentation
declare module "@taeyoon0137/flow-react-navigation" {
  /**
   * ### ScreenParams
   *
   * The revision uses the snapshot already held by the execution.
   */
  interface ScreenParams {
    /**
     * ### Edit
     *
     * Parameters for the route exported as Edit.
     */
    Edit: EditScreenParams;
  }
}
