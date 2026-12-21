/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { NavigationContainerRef, StackActionHelpers } from "@react-navigation/native";
import type { RootStackParamList } from "./RootStackParamList.type";

/**
 * ### FlowNavigation
 *
 * Navigation actions bound to one execution ([ACT-1]). Defer route lookup until use
 * because the root registry also depends on the inferred Flow definitions.
 */
export interface FlowNavigation extends NavigationContainerRef<RootStackParamList> {
  /**
   * ### push
   *
   * Opens another instance of the given route.
   */
  readonly push: StackActionHelpers<RootStackParamList>["push"];

  /**
   * ### replace
   *
   * Replaces the active route in this stack.
   */
  readonly replace: StackActionHelpers<RootStackParamList>["replace"];
}
