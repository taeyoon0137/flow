/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { AnyFlow } from "@/classes/Flow";
import type { InvocationHandlers, InvocationInterface } from "./Invocation.type";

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
   * Live while any of its Flow instances is live ([ACT-6]).
   *
   * @returns `false` once released, or once every Flow instance of it has terminated.
   */
  get live(): boolean {
    return !this.released && this.flows.size > 0;
  }

  /**
   * ### release
   *
   * Releases every Flow instance of the Flow Invocation ([ACT-7], [ACT-10]); the caller is judged afterwards.
   */
  readonly release = (): void => {
    if (this.released) return;
    this.released = true;
    this.onRelease(this);
  };
}

export default Invocation;
