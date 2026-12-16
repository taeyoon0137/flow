/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type * as flows from "./flows";

/**
 * ### ApplicationFlows
 *
 * Derives the application entry points from the same exports passed to Feature.from.
 */
type ApplicationFlows = typeof flows;

// Module augmentation
declare module "@taeyoon0137/flow-react-navigation" {
  /**
   * ### FlowList
   *
   * Registers this Feature's Flow names for screen props.
   */
  interface FlowList extends ApplicationFlows {}
}
