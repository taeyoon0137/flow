/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { FlowScreenProps } from "@taeyoon0137/flow-react-navigation";

/**
 * ### ComposeScreenProps
 *
 * The composition execution that restores and saves a new draft.
 */
export type ComposeScreenProps = FlowScreenProps<"ComposeFlow", "Compose">;

/**
 * ### ComposeScreenParams
 *
 * The draft belongs to ComposeFlow and stays out of the route.
 */
export type ComposeScreenParams = undefined;

// Module augmentation
declare module "@taeyoon0137/flow-react-navigation" {
  /**
   * ### ScreenParams
   *
   * The editor opens a new entry without an entry identifier.
   */
  interface ScreenParams {
    /**
     * ### Compose
     *
     * Parameters for the route exported as Compose.
     */
    Compose: ComposeScreenParams;
  }
}
