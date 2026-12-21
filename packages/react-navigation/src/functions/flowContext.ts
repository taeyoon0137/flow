/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { FlowContractError } from "@taeyoon0137/flow-core";

import type { AnyFlow, ApplicationFlow } from "@taeyoon0137/flow-core";
import type { FlowContextOf } from "@/types";
import type { ExecutionStore } from "./flowContext.type";

/**
 * ### contexts
 *
 * One entry per live execution, independent of screen mounts and renders ([FLOW-15]).
 */
export const contexts = new WeakMap<AnyFlow, ExecutionStore | null>();

/**
 * ### isTerminated
 *
 * An execution can navigate before state initialization. Only termination stores null.
 *
 * @param flow - The owner of a callback or route.
 * @returns Whether the host has received its termination.
 */
export function isTerminated(flow: AnyFlow): boolean {
  return contexts.get(flow) === null;
}

/**
 * ### contextFor
 *
 * Reads the root context when a native URL arrives ([COMP-16]).
 *
 * @param execution - The current application execution.
 * @returns Its original entry context.
 * @throws FlowContractError when the root was not initialized.
 */
export function contextFor(execution: AnyFlow) {
  const value = contexts.get(execution);
  if (!value) throw new FlowContractError("The application has no active Flow context.");
  return value.entry as FlowContextOf<ApplicationFlow>;
}
