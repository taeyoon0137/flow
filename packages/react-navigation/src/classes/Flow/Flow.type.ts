/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { NavigationContainerRef, StackActionHelpers } from "@react-navigation/native";
import type { FlowInterface as CoreFlowInterface } from "@taeyoon0137/flow-core";
import type { RootStackParamList } from "@/types";

/**
 * ### FlowInterface
 *
 * What a Flow instance offers: its contract, the means to emit outcomes, and navigation bound to
 * the execution.
 *
 * @typeParam Input - The input the Flow takes.
 * @typeParam Completed - The value its completions carry.
 */
export interface FlowInterface<Input, Completed> extends CoreFlowInterface<Input, Completed> {
  /**
   * ### navigation
   *
   * The application's navigation; every screen it opens belongs to this execution.
   */
  readonly navigation: FlowNavigation;
}

/**
 * ### FlowNavigation
 *
 * The container's navigation uses the same root routes as React Navigation's hooks.
 * Every route it opens belongs to the Flow Execution it was read from.
 */
export type FlowNavigation = NavigationContainerRef<RootStackParamList> &
  Pick<StackActionHelpers<RootStackParamList>, "push" | "replace">;
