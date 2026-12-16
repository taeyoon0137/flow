/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { FlowClass } from "@taeyoon0137/flow-core";

/**
 * ### FlowList
 *
 * Each Feature augments this interface with the type of its Flow barrel. Reading class
 * exports directly keeps screen props independent of the navigator they help to define.
 *
 * @example
 * type JournalFlows = typeof import("./flows");
 *
 * // Module augmentation
 * declare module "@taeyoon0137/flow-react-navigation" {
 *   interface FlowList extends JournalFlows {}
 * }
 */
// biome-ignore lint/suspicious/noEmptyInterface: Features add their Flow barrels by declaration merging.
export interface FlowList {}

/**
 * ### ExecutionOf
 *
 * Resolves a registered class to its execution. Standalone Features can still be
 * constructed before their Flow barrel is registered for named screen props.
 *
 * @typeParam Name - The exported Flow name.
 */
export type ExecutionOf<Name> = Name extends keyof FlowList
  ? FlowList[Name] extends FlowClass<infer Execution>
    ? Execution
    : never
  : unknown;
