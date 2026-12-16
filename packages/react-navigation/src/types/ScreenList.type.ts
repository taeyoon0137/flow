/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { FlowList } from "./FlowList.type";
import type { RouteParams, ScreenParams } from "./ScreenParams.type";

/**
 * ### ScreenList
 *
 * A Flow's routes must appear in both its screen barrel and ScreenParams ([ACT-1]).
 */
export type ScreenList = {
  [Owner in keyof FlowList]: {
    [Name in keyof ScreensOf<FlowList[Owner]> & keyof ScreenParams]: RouteParams<Name>;
  };
};

/**
 * ### ScreensOf
 *
 * Reads a Flow's screen barrel. A Flow that opens no screens contributes no routes.
 *
 * @typeParam Owner - The Flow class.
 */
export type ScreensOf<Owner> = Owner extends { readonly screens: infer Screens } ? Screens : Record<never, never>;
