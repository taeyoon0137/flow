/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { FlowScreenProps } from "@taeyoon0137/flow-react-navigation";
import type { Entry } from "@/features/JournalFeature";

/**
 * ### EntryScreenProps
 *
 * Native stack props for the entry selected by ReadFlow.
 */
export type EntryScreenProps = FlowScreenProps<"ReadFlow", "Entry">;

/**
 * ### EntryScreenParams
 *
 * Only the identifier travels with a reader route. The notebook owns the text.
 */
export type EntryScreenParams = Pick<Entry, "id">;

// Module augmentation
declare module "@taeyoon0137/flow-react-navigation" {
  /**
   * ### ScreenParams
   *
   * The reader takes the ID of the entry to display.
   */
  interface ScreenParams {
    /**
     * ### Entry
     *
     * Parameters for the route exported as Entry.
     */
    Entry: EntryScreenParams;
  }
}
