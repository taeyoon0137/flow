/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { FailureHandler } from "@/classes/Failures";
import type { AnyFlow, HandlerResult } from "@/classes/Flow";

/**
 * ### InvocationInterface
 *
 * What `Invocation` offers the runtime, beyond the handle `invoke` returns.
 */
export interface InvocationInterface extends InvocationHandle {
  /**
   * ### caller
   *
   * The Flow that invoked.
   */
  readonly caller: AnyFlow;

  /**
   * ### handlers
   *
   * The handlers the caller registered ([COMP-2]).
   */
  readonly handlers: InvocationHandlers<unknown>;

  /**
   * ### flows
   *
   * Live executions, including Successor Flows, in creation order ([COMP-11]).
   */
  readonly flows: ReadonlySet<AnyFlow>;

  /**
   * ### live
   *
   * Whether any of its Flow instances is live ([ACT-6]).
   */
  readonly live: boolean;
}

/**
 * ### InvocationHandle
 *
 * A Flow Invocation, which is an Action of the caller ([ACT-4], [COMP-4]), returned by
 * `invoke`.
 */
export interface InvocationHandle {
  /**
   * ### release
   *
   * Releases the invoked execution and every Successor Flow it handed off to ([ACT-7], [ACT-10]).
   * Does nothing once released.
   */
  release(): void;
}

/**
 * ### InvocationHandlers
 *
 * The handlers a caller registers, per kind of outcome, when it invokes a Flow ([COMP-2]).
 *
 * @typeParam Completed - The completion type of the invoked Flow.
 */
export interface InvocationHandlers<Completed> {
  /**
   * ### onCompleted
   *
   * Runs for each completion; a Flow may complete more than once ([FLOW-12]).
   *
   * @param value - The value the completion carries.
   * @param info - What the caller learns about the completion ([COMP-9]).
   */
  onCompleted?(value: Completed, info: CompletionInfo): HandlerResult;

  /**
   * ### onFailed
   *
   * The first matching handler runs ([COMP-3]). Unmatched failures follow [COMP-7], [COMP-14]
   * and [COMP-15]. Cleanup Cancellation has a default handler when releasing on completion.
   *
   * @example
   * onFailed: [LockedOut.handle(() => this.invoke(PasswordFlow)), Failure.Cancelled.handle(() => {})]
   */
  readonly onFailed?: readonly FailureHandler[];
}

/**
 * ### CompletionInfo
 *
 * What every completion carries besides its value ([COMP-9]).
 */
export interface CompletionInfo {
  /**
   * ### handedOff
   *
   * Whether the Flow handed off to a Successor Flow together with this completion.
   */
  readonly handedOff: boolean;
}
