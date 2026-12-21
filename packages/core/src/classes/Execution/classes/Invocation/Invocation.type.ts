/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { AnyFlow, HandlerResult } from "@/classes/Execution";
import type { Failure, FailureHandler, FailureRegistration } from "@/classes/Failures";
import type { CompletedOf, FlowDefinition, InputOf } from "@/types";

/**
 * ### InvocationInterface
 *
 * What `Invocation` offers the runtime, beyond the handle `start` returns.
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
   * Whether any of its Flow Executions is live ([ACT-6]).
   */
  readonly live: boolean;
}

/**
 * ### InvocationHandle
 *
 * A Flow Invocation, which is an Action of the caller ([ACT-4], [COMP-4]), returned by
 * `start`.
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

/**
 * ### PreparedFlow
 *
 * A target bound to a caller. Preparing it does not create a Flow Execution ([FLOW-9]).
 *
 * @typeParam Target - The definition selected by the caller.
 */
export interface PreparedFlow<Target extends FlowDefinition> {
  /**
   * ### start
   *
   * Starts an independent invocation, including when a previous call is still live.
   *
   * @param args - Input and handlers for this invocation.
   * @returns A handle for this call and its successors, or undefined for a stale caller.
   * @throws FlowContractError for an invalid target or the ApplicationFlow.
   */
  readonly start: ((...args: InputArgs<Target>) => InvocationHandle | undefined) &
    ((...args: InvocationArgs<Target>) => InvocationHandle | undefined);
}

/**
 * ### InvocationOptions
 *
 * Defaults for a prepared call or overrides for one invocation ([COMP-2], [COMP-3]).
 * Named handlers receive payloads. Failure receives the original instance, including bubbled failures.
 *
 * @typeParam Target - Definition whose contract determines the result types.
 */
export interface InvocationOptions<Target extends FlowDefinition> {
  /**
   * ### onCompleted
   *
   * @param value - Payload of each completion.
   * @param info - Whether this completion includes a handoff.
   */
  readonly onCompleted?: (value: CompletedOf<Target>, info: CompletionInfo) => HandlerResult;

  /**
   * ### onFailed
   *
   * The first matching class wins. Spread class handlers for failures that bubble from descendants.
   */
  readonly onFailed?: NamedHandlers<DeclaredFailures<Target>> & FailureRegistration;
}

/**
 * ### NamedHandlers
 *
 * @typeParam Kinds - Declared failure constructors.
 */
type NamedHandlers<Kinds extends NonNullable<FlowDefinition["failures"]>> = {
  readonly [Name in keyof Kinds]?: (value: InstanceType<Kinds[Name]>["value"]) => HandlerResult;
} & {
  /**
   * ### Cancelled
   *
   * Handles cancellation without a payload ([FLOW-8]).
   */
  readonly Cancelled?: () => HandlerResult;
  /**
   * ### Crashed
   *
   * @param error - The error that interrupted the execution ([FLOW-20]).
   */
  readonly Crashed?: (error: unknown) => HandlerResult;
  /**
   * ### Failure
   *
   * @param failure - Original failure instance, including bubbled failures ([COMP-14]).
   */
  readonly Failure?: (failure: Failure<unknown>) => HandlerResult;
};

/**
 * ### InputArgs
 *
 * A unary overload allows start to ignore the metadata supplied to completion handlers.
 *
 * @typeParam Target - The invoked Flow definition.
 */
// biome-ignore lint/suspicious/noConfusingVoidType: void is a Flow with no input
type InputArgs<Target extends FlowDefinition> = [InputOf<Target>] extends [void] ? [] : [input: InputOf<Target>];

/**
 * ### InvocationArgs
 *
 * @typeParam Target - The invoked Flow definition.
 */
// biome-ignore lint/suspicious/noConfusingVoidType: void is a Flow with no input
export type InvocationArgs<Target extends FlowDefinition> = [InputOf<Target>] extends [void | undefined]
  ? [input?: undefined, options?: InvocationOptions<Target>]
  : [input: InputOf<Target>, options?: InvocationOptions<Target>];

/**
 * ### DeclaredFailures
 *
 * @typeParam Target - Definition with an inferred declaration map.
 */
type DeclaredFailures<Target extends FlowDefinition> = Target extends {
  readonly failures: infer Kinds extends NonNullable<FlowDefinition["failures"]>;
}
  ? Kinds
  : Record<never, never>;
