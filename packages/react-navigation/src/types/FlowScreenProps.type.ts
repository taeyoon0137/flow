/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { Route } from "@react-navigation/native";
import type { ExecutionOf, FlowList } from "./FlowList.type";
import type { ScreenList } from "./ScreenList.type";
import type { RouteParams } from "./ScreenParams.type";

/**
 * ### FlowScreenProps
 *
 * The execution and route of a screen. Use the Flow and screen export names.
 *
 * @typeParam Owner - A Flow registered by a Feature.
 * @typeParam Name - A route owned by that Flow.
 * @example
 * type EntryScreenProps = FlowScreenProps<"ReadFlow", "Entry">;
 */
export type FlowScreenProps<Owner extends keyof FlowList, Name extends keyof ScreenList[Owner] & string> = {
  /**
   * ### flow
   *
   * The live execution that owns this route ([ACT-1]).
   */
  readonly flow: ExecutionOf<Owner>;

  /**
   * ### route
   *
   * React Navigation supplies the current route, including its key, name and typed params.
   */
  readonly route: Route<Name, RouteParams<Name>>;
};
