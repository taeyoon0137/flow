/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { FlowScreenProps } from "@taeyoon0137/flow-react-navigation";

/**
 * ### JournalScreenProps
 *
 * The journal execution that opens entries and starts drafts.
 */
export type JournalScreenProps = FlowScreenProps<"JournalFlow", "Journal">;

/**
 * ### JournalScreenParams
 *
 * The journal reads the local collection without route input.
 */
export type JournalScreenParams = undefined;

// Module augmentation
declare module "@taeyoon0137/flow-react-navigation" {
  /**
   * ### ScreenParams
   *
   * Search and bookmark filters are local to this screen.
   */
  interface ScreenParams {
    /**
     * ### Journal
     *
     * Parameters for the route exported as Journal.
     */
    Journal: JournalScreenParams;
  }
}
