/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * ### @taeyoon0137/flow-react-navigation
 *
 * Flow-based design on react-navigation. Declare Flows as classes that extend `Flow`, group them
 * with `Feature.from`, connect the application's navigation container with
 * `createFlowNavigation`, and receive the execution through `FlowScreenProps`. Existing screens
 * can call `useFlow` to read their owner. Routes without an opening or inherited Flow belong to
 * `ForeignFlow`. Use `usePreventRemove` to guard departures while allowing runtime releases.
 */

export { ApplicationTerminatedError, Failure, FlowContractError, ReleasedError } from "@taeyoon0137/flow-core";

export { Feature, Flow, ForeignFlow } from "@/classes";
export { createFlowNavigation } from "@/functions";
export { useFlow, usePreventRemove } from "@/hooks";

export type { FlowNavigationProps } from "@/functions";
export type { FlowList, FlowScreenProps, RootStackParamList, ScreenList, ScreenParams } from "@/types";
