/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { FlowDefinition } from "@taeyoon0137/flow-core";
import type { ScreenFlow } from "./FlowContext.type";
import type { Routes } from "./Routes.type";

/**
 * ### FeatureList
 *
 * Each application registers its Feature barrel once.
 */
// biome-ignore lint/suspicious/noEmptyInterface: the application registers its Feature barrel once.
export interface FeatureList {}

/**
 * ### FlowList
 *
 * Flow definitions exported by the registered Features.
 */
export type FlowList = {
  [Item in Routes<{ [K in keyof FeatureList]: Omit<FeatureList[K], "screens"> }> as Item["value"] extends FlowDefinition
    ? Item["name"]
    : never]: Item["value"];
};

/**
 * ### ExecutionOf
 *
 * Resolves a registered Flow to the context its screens receive. Standalone Features can still be
 * created before their Flow barrel is registered for named screen props.
 *
 * @typeParam Name - The exported Flow name.
 */
export type ExecutionOf<Name> = Name extends keyof FlowList
  ? FlowList[Name] extends FlowDefinition
    ? ScreenFlow<FlowList[Name]>
    : never
  : never;
