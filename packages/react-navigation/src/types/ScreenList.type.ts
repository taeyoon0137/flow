/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { FlowList } from "./FlowList.type";
import type { FlowRouteParams } from "./ScreenParams.type";

/**
 * ### ScreenList
 *
 * A Flow owns the routes in its screen barrel ([ACT-1]).
 */
export type ScreenList = {
  [Owner in keyof FlowList]: {
    [Name in keyof ScreensOf<FlowList[Owner]>]: FlowRouteParams<Name>;
  };
};

/**
 * ### ScreensOf
 *
 * Reads a Flow's screen barrel. A Flow that opens no screens contributes no routes.
 *
 * @typeParam Owner - The Flow definition.
 */
export type ScreensOf<Owner> = Owner extends { readonly screens: infer Screens } ? Screens : Record<never, never>;
