/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { FlowScreenProps } from "@taeyoon0137/flow-react-navigation";

/**
 * ### RecoveryScreenProps
 *
 * The application execution that can retry opening the journal.
 */
export type RecoveryScreenProps = FlowScreenProps<"ApplicationFlow", "Recovery">;

/**
 * ### RecoveryScreenParams
 *
 * ApplicationFlow keeps the pending link while the user retries.
 */
export type RecoveryScreenParams = undefined;

// Module augmentation
declare module "@taeyoon0137/flow-react-navigation" {
  /**
   * ### ScreenParams
   *
   * The retry action uses the existing application execution.
   */
  interface ScreenParams {
    /**
     * ### Recovery
     *
     * Parameters for the route exported as Recovery.
     */
    Recovery: RecoveryScreenParams;
  }
}
