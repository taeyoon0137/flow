/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { FlowContractError } from "@/classes/Errors";
import { Failure, isFailureHandler } from "@/classes/Failures";

import type { AnyFlow } from "@/classes/Execution";
import type { FailureHandler } from "@/classes/Failures";
import type { FlowDefinition } from "@/types";
import type { InvocationHandlers, InvocationInterface, InvocationOptions } from "./Invocation.type";

/**
 * ### Invocation
 *
 * One Flow Invocation, an Action of its caller ([ACT-4], [COMP-4]): the caller, the handlers it
 * registered, and the live executions that belong to it, including Successor Flows ([COMP-11]).
 */
class Invocation implements InvocationInterface {
  /**
   * ### caller
   *
   * The execution that receives the outcomes of this invocation ([COMP-4]).
   */
  readonly caller: AnyFlow;

  /**
   * ### handlers
   *
   * The callbacks registered specifically for this invocation ([COMP-2]).
   */
  readonly handlers: InvocationHandlers<unknown>;

  /**
   * ### flows
   *
   * All executions still held by this invocation, including successors ([ACT-6]).
   */
  readonly flows = new Set<AnyFlow>();

  /**
   * ### releasedOnCompletion
   *
   * A final Cancellation handler for calls the caller releases with its own Completion ([ACT-9]).
   */
  releasedOnCompletion = false;

  /**
   * ### released
   *
   * Prevents a second release while cancellation handlers are running.
   */
  private released = false;

  /**
   * ### onRelease
   *
   * Lets the caller release its execution tree and settle after all handlers have run.
   *
   * @param invocation - The invocation being released.
   */
  private readonly onRelease: (invocation: Invocation) => void;

  /**
   * ### constructor
   *
   * Keeps the caller and its outcome handlers together across Handoffs ([COMP-4]).
   *
   * @param caller - The Flow Execution that invoked.
   * @param handlers - The handlers it registered.
   * @param handlers.onCompleted - Receives the completions; omitted, they have no receiver.
   * @param handlers.onFailed - Ordered handlers run before the default rules for unhandled failures.
   * @param onRelease - Releases the executions held by this invocation.
   */
  constructor(caller: AnyFlow, handlers: InvocationHandlers<unknown>, onRelease: (invocation: Invocation) => void) {
    this.caller = caller;
    this.handlers = handlers;
    this.onRelease = onRelease;
  }

  /**
   * ### live
   *
   * Live while any of its Flow Executions is live ([ACT-6]).
   *
   * @returns `false` once released, or once every Flow Execution of it has terminated.
   */
  get live(): boolean {
    return !this.released && this.flows.size > 0;
  }

  /**
   * ### release
   *
   * Releases every Flow Execution of the Flow Invocation ([ACT-7], [ACT-10]); the caller is judged afterwards.
   */
  readonly release = (): void => {
    if (this.released) return;
    this.released = true;
    this.onRelease(this);
  };
}

/**
 * ### resolveFailures
 *
 * Resolve names against the actual definition, never against a minified class name ([COMP-3]).
 *
 * @typeParam Target - Definition whose failures are handled.
 * @param target - Invocation target.
 * @param handlers - Payload callbacks or explicit class handlers for propagated failures.
 * @returns An ordered snapshot for this invocation.
 * @throws FlowContractError if a callback has no corresponding failure.
 */
export function resolveFailures<Target extends FlowDefinition>(
  target: Target,
  handlers: InvocationOptions<Target>["onFailed"],
): readonly FailureHandler[] {
  if (!handlers) return [];
  if (typeof handlers !== "object" || Array.isArray(handlers)) {
    throw new FlowContractError("Provide onFailed as an object.");
  }
  const kinds: NonNullable<FlowDefinition["failures"]> = {
    ...target.failures,
    Failure,
    Cancelled: Failure.Cancelled,
    Crashed: Failure.Crashed,
  };
  return Object.entries<unknown>(handlers).flatMap(([name, callback]): FailureHandler[] => {
    if (callback === undefined) return [];
    if (isFailureHandler(callback)) return [callback];
    const type = Object.hasOwn(kinds, name) ? kinds[name] : undefined;
    if (!type || typeof callback !== "function") throw new FlowContractError(`Invalid failure handler "${name}".`);
    return [{ type, handle: (failure) => callback(type === Failure ? failure : failure.value) }];
  });
}

export default Invocation;
