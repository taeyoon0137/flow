/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * ### @taeyoon0137/flow-core
 *
 * The execution semantics of Flow-based design, independent of any router. Applications use it
 * through a router binding, which extends `Flow` with the router's means of navigation, creates
 * the `FlowRuntime`, and implements `ViewHost`. This file is the public API: only the names
 * listed here are exported.
 */

export {
  ApplicationTerminatedError,
  Failure,
  Feature,
  Flow,
  FlowContractError,
  FlowRuntime,
  ReleasedError,
} from "@/classes";

export type { AnyFlow, ApplicationFlowClass, FlowClass, FlowInterface, FlowRuntimeOptions, ViewHost } from "@/classes";
